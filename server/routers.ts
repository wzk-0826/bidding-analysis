import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { nanoid } from "nanoid";
import { storagePut, storageGet } from "./storage";
import { parseExcelBuffer, calculateProjectRatios, SHEET_MAPPING } from "./excelParser";
import * as db from "./db";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // 投标单位管理
  bidder: router({
    // 获取所有投标单位
    list: protectedProcedure.query(async ({ ctx }) => {
      return db.getAllBiddersWithStats(ctx.user.id);
    }),

    // 获取单个投标单位详情
    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const bidder = await db.getBidderById(input.id);
        if (!bidder) return null;
        
        const projects = await db.getUnitProjectsByBidderId(input.id);
        const works = await db.getUnitWorksByBidderId(input.id);
        const errors = await db.getValidationErrorsByBidderId(input.id);
        
        return { ...bidder, projects, works, errors };
      }),

    // 上传并解析Excel文件
    upload: protectedProcedure
      .input(z.object({
        fileName: z.string(),
        bidderName: z.string(),
        fileBase64: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        // 创建投标单位记录
        const bidderId = await db.createBidder({
          userId: ctx.user.id,
          name: input.bidderName,
          fileName: input.fileName,
          status: "parsing",
        });

        try {
          // 解码Base64文件
          const buffer = Buffer.from(input.fileBase64, 'base64');
          
          // 上传到S3
          const fileKey = `bidding/${ctx.user.id}/${bidderId}-${nanoid(8)}.xlsx`;
          const { url } = await storagePut(fileKey, buffer, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
          
          // 解析Excel
          const parseResult = parseExcelBuffer(buffer);
          
          // 保存解析结果到数据库
          for (const project of parseResult.unitProjects) {
            const projectId = await db.createUnitProject({
              bidderId,
              sheetCode: project.sheetCode,
              name: project.name,
              category: project.category,
              sheetType: project.sheetType,
              totalPrice: Math.round(project.totalPrice * 100),
            });
            
            for (const work of project.unitWorks) {
              const workId = await db.createUnitWork({
                unitProjectId: projectId,
                bidderId,
                name: work.name,
                originalTotal: Math.round(work.originalTotal * 100),
                calculatedTotal: Math.round(work.calculatedTotal * 100),
              });
              
              const items = work.items.map(item => ({
                unitWorkId: workId,
                bidderId,
                projectCode: item.projectCode,
                projectName: item.projectName,
                unit: item.unit,
                quantity: item.quantity,
                unitPrice: Math.round(item.unitPrice * 100),
                totalPrice: Math.round(item.totalPrice * 100),
                laborCost: Math.round(item.laborCost * 100),
                machineCost: Math.round(item.machineCost * 100),
                managementCost: Math.round(item.managementCost * 100),
              }));
              
              await db.createPricingItems(items);
            }
          }
          
          // 保存验证错误
          if (parseResult.errors.length > 0) {
            await db.createValidationErrors(parseResult.errors.map(e => ({
              bidderId,
              sheetName: e.sheetName,
              rowNumber: e.rowNumber,
              errorType: e.errorType,
              errorMessage: e.errorMessage,
              fieldName: e.fieldName,
              fieldValue: e.fieldValue,
            })));
          }
          
          // 更新投标单位状态
          await db.updateBidder(bidderId, {
            fileUrl: url,
            fileKey,
            status: parseResult.success ? "completed" : "error",
            totalPrice: Math.round(parseResult.totalPrice * 100),
            civilTotal: Math.round(parseResult.civilTotal * 100),
            installTotal: Math.round(parseResult.installTotal * 100),
            errorMessage: parseResult.success ? null : parseResult.errors[0]?.errorMessage,
          });
          
          return {
            success: true,
            bidderId,
            totalPrice: parseResult.totalPrice,
            civilTotal: parseResult.civilTotal,
            installTotal: parseResult.installTotal,
            projectCount: parseResult.unitProjects.length,
            errorCount: parseResult.errors.length,
          };
        } catch (error) {
          await db.updateBidder(bidderId, {
            status: "error",
            errorMessage: error instanceof Error ? error.message : "解析失败",
          });
          throw error;
        }
      }),

    // 删除投标单位
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await db.deleteBidder(input.id);
        return { success: true };
      }),
  }),

  // 数据分析
  analysis: router({
    // 获取单位工程数据
    getUnitProjects: protectedProcedure
      .input(z.object({ bidderId: z.number() }))
      .query(async ({ input }) => {
        return db.getUnitProjectsByBidderId(input.bidderId);
      }),

    // 获取单元工程数据
    getUnitWorks: protectedProcedure
      .input(z.object({ bidderId: z.number(), projectId: z.number().optional() }))
      .query(async ({ input }) => {
        if (input.projectId) {
          return db.getUnitWorksByProjectId(input.projectId);
        }
        return db.getUnitWorksByBidderId(input.bidderId);
      }),

    // 获取计价对象数据
    getPricingItems: protectedProcedure
      .input(z.object({ unitWorkId: z.number() }))
      .query(async ({ input }) => {
        return db.getPricingItemsByUnitWorkId(input.unitWorkId);
      }),

    // 获取项目占比分析（用于饼图）
    getProjectRatios: protectedProcedure
      .input(z.object({ unitWorkId: z.number() }))
      .query(async ({ input }) => {
        const items = await db.getPricingItemsByUnitWorkId(input.unitWorkId);
        
        // 按项目名称分组计算
        const itemsByName: Record<string, number> = {};
        let total = 0;
        
        for (const item of items) {
          const name = item.projectName;
          if (!itemsByName[name]) {
            itemsByName[name] = 0;
          }
          itemsByName[name] += item.totalPrice ?? 0;
          total += item.totalPrice ?? 0;
        }
        
        return Object.entries(itemsByName)
          .map(([name, value]) => ({
            name,
            value: value / 100,
            ratio: total > 0 ? (value / total) * 100 : 0,
          }))
          .sort((a, b) => b.value - a.value);
      }),

    // 多投标单位对比分析
    compare: protectedProcedure
      .input(z.object({ bidderIds: z.array(z.number()) }))
      .query(async ({ input }) => {
        const result: any[] = [];
        
        for (const bidderId of input.bidderIds) {
          const bidder = await db.getBidderById(bidderId);
          if (!bidder) continue;
          
          const projects = await db.getUnitProjectsByBidderId(bidderId);
          const works = await db.getUnitWorksByBidderId(bidderId);
          
          result.push({
            bidderId,
            bidderName: bidder.name,
            totalPrice: bidder.totalPrice,
            civilTotal: bidder.civilTotal,
            installTotal: bidder.installTotal,
            projects: projects.map(p => ({
              ...p,
              works: works.filter(w => w.unitProjectId === p.id),
            })),
          });
        }
        
        return result;
      }),

    // 获取对比表格数据
    getComparisonTable: protectedProcedure
      .input(z.object({
        bidderIds: z.array(z.number()),
        category: z.enum(['civil', 'install', 'all']).optional(),
        sheetCode: z.string().optional(),
      }))
      .query(async ({ input }) => {
        const bidders = await Promise.all(
          input.bidderIds.map(id => db.getBidderById(id))
        );
        
        // 获取所有单位工程和单元工程
        const allProjects = await Promise.all(
          input.bidderIds.map(id => db.getUnitProjectsByBidderId(id))
        );
        const allWorks = await Promise.all(
          input.bidderIds.map(id => db.getUnitWorksByBidderId(id))
        );
        
        // 构建对比数据结构
        const comparisonData: any = {
          bidders: bidders.filter(Boolean).map(b => ({
            id: b!.id,
            name: b!.name,
            totalPrice: b!.totalPrice,
            civilTotal: b!.civilTotal,
            installTotal: b!.installTotal,
          })),
          projects: [] as any[],
        };
        
        // 按单位工程分组
        const projectMap = new Map<string, any>();
        
        for (let i = 0; i < input.bidderIds.length; i++) {
          const bidderId = input.bidderIds[i];
          const projects = allProjects[i];
          const works = allWorks[i];
          
          for (const project of projects) {
            if (input.category && input.category !== 'all' && project.category !== input.category) continue;
            if (input.sheetCode && project.sheetCode !== input.sheetCode) continue;
            
            const key = `${project.sheetCode}-${project.sheetType}`;
            if (!projectMap.has(key)) {
              projectMap.set(key, {
                sheetCode: project.sheetCode,
                name: project.name,
                category: project.category,
                sheetType: project.sheetType,
                bidderPrices: {},
                works: new Map<string, any>(),
              });
            }
            
            const projectData = projectMap.get(key)!;
            projectData.bidderPrices[bidderId] = project.totalPrice;
            
            // 添加单元工程数据
            const projectWorks = works.filter(w => w.unitProjectId === project.id);
            for (const work of projectWorks) {
              if (!projectData.works.has(work.name)) {
                projectData.works.set(work.name, {
                  name: work.name,
                  bidderPrices: {},
                });
              }
              projectData.works.get(work.name)!.bidderPrices[bidderId] = work.calculatedTotal;
            }
          }
        }
        
        // 转换为数组
        comparisonData.projects = Array.from(projectMap.values()).map(p => ({
          ...p,
          works: Array.from(p.works.values()),
        }));
        
        return comparisonData;
      }),

    // 获取异常报价预警
    getAbnormalPrices: protectedProcedure
      .input(z.object({
        bidderIds: z.array(z.number()),
        threshold: z.number().default(30), // 偏差阈值百分比
      }))
      .query(async ({ input }) => {
        const allWorks = await Promise.all(
          input.bidderIds.map(id => db.getUnitWorksByBidderId(id))
        );
        const bidders = await Promise.all(
          input.bidderIds.map(id => db.getBidderById(id))
        );
        
        // 按单元工程名称分组计算平均值
        const workPrices: Record<string, { prices: number[]; bidderIds: number[] }> = {};
        
        for (let i = 0; i < input.bidderIds.length; i++) {
          const bidderId = input.bidderIds[i];
          const works = allWorks[i];
          
          for (const work of works) {
            if (!workPrices[work.name]) {
              workPrices[work.name] = { prices: [], bidderIds: [] };
            }
            workPrices[work.name].prices.push(work.calculatedTotal ?? 0);
            workPrices[work.name].bidderIds.push(bidderId);
          }
        }
        
        // 检测异常
        const abnormals: any[] = [];
        
        for (const [workName, data] of Object.entries(workPrices)) {
          if (data.prices.length < 2) continue;
          
          const avg = data.prices.reduce((a, b) => a + b, 0) / data.prices.length;
          if (avg === 0) continue;
          
          for (let i = 0; i < data.prices.length; i++) {
            const price = data.prices[i];
            const deviation = ((price - avg) / avg) * 100;
            const priceValue = price ?? 0;
            
            if (Math.abs(deviation) > input.threshold) {
              const bidder = bidders.find(b => b?.id === data.bidderIds[i]);
              abnormals.push({
                workName,
                bidderId: data.bidderIds[i],
                bidderName: bidder?.name || '未知',
                price: price / 100,
                avgPrice: avg / 100,
                deviation: deviation.toFixed(2),
                isHigh: deviation > 0,
              });
            }
          }
        }
        
        return abnormals.sort((a, b) => Math.abs(parseFloat(b.deviation)) - Math.abs(parseFloat(a.deviation)));
      }),
  }),

  // 获取工程分类映射
  config: router({
    getSheetMapping: publicProcedure.query(() => {
      return SHEET_MAPPING;
    }),
  }),
});

export type AppRouter = typeof appRouter;
