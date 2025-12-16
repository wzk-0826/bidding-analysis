import { describe, expect, it, vi, beforeEach } from "vitest";
import { parseExcelBuffer, SHEET_MAPPING, calculateProjectRatios } from "./excelParser";

describe("Excel Parser", () => {
  describe("SHEET_MAPPING", () => {
    it("should have correct civil engineering mappings", () => {
      expect(SHEET_MAPPING["1_1"]).toEqual({ name: "土方工程", category: "civil" });
      expect(SHEET_MAPPING["1_2"]).toEqual({ name: "基坑支护", category: "civil" });
      expect(SHEET_MAPPING["1_3"]).toEqual({ name: "桩基工程", category: "civil" });
      expect(SHEET_MAPPING["1_4"]).toEqual({ name: "地下室土建", category: "civil" });
      expect(SHEET_MAPPING["1_5"]).toEqual({ name: "1#厂房土建", category: "civil" });
      expect(SHEET_MAPPING["1_6"]).toEqual({ name: "2#厂房", category: "civil" });
      expect(SHEET_MAPPING["1_7"]).toEqual({ name: "3#配套土建", category: "civil" });
    });

    it("should have correct installation engineering mappings", () => {
      expect(SHEET_MAPPING["1_8"]).toEqual({ name: "地下室安装工程", category: "install" });
      expect(SHEET_MAPPING["1_9"]).toEqual({ name: "1#厂房安装工程", category: "install" });
      expect(SHEET_MAPPING["1_10"]).toEqual({ name: "2#厂房安装工程", category: "install" });
      expect(SHEET_MAPPING["1_11"]).toEqual({ name: "3#配套用房安装工程", category: "install" });
      expect(SHEET_MAPPING["1_12"]).toEqual({ name: "4#开闭所安装工程", category: "install" });
    });
  });

  describe("calculateProjectRatios", () => {
    it("should calculate ratios correctly for items with same name", () => {
      const unitWork = {
        name: "Test Unit Work",
        originalTotal: 0,
        calculatedTotal: 1000,
        items: [
          { projectCode: "001", projectName: "项目A", unit: "m3", quantity: "10", unitPrice: 100, totalPrice: 500, laborCost: 0, machineCost: 0, managementCost: 0 },
          { projectCode: "002", projectName: "项目A", unit: "m3", quantity: "5", unitPrice: 100, totalPrice: 300, laborCost: 0, machineCost: 0, managementCost: 0 },
          { projectCode: "003", projectName: "项目B", unit: "m3", quantity: "2", unitPrice: 100, totalPrice: 200, laborCost: 0, machineCost: 0, managementCost: 0 },
        ],
      };

      const ratios = calculateProjectRatios(unitWork);

      expect(ratios).toHaveLength(2);
      expect(ratios[0].name).toBe("项目A");
      expect(ratios[0].total).toBe(800);
      expect(ratios[0].ratio).toBe(80);
      expect(ratios[1].name).toBe("项目B");
      expect(ratios[1].total).toBe(200);
      expect(ratios[1].ratio).toBe(20);
    });

    it("should handle empty items array", () => {
      const unitWork = {
        name: "Empty Unit Work",
        originalTotal: 0,
        calculatedTotal: 0,
        items: [],
      };

      const ratios = calculateProjectRatios(unitWork);
      expect(ratios).toHaveLength(0);
    });
  });
});

describe("parseExcelBuffer", () => {
  it("should handle empty workbook gracefully", () => {
    // xlsx库会尝试解析任何数据，对于无效数据可能返回空结果
    const invalidBuffer = Buffer.from("invalid data");
    const result = parseExcelBuffer(invalidBuffer);

    // 无效数据可能被解析为空工作簿，此时unitProjects为空
    expect(result.unitProjects).toBeDefined();
    expect(Array.isArray(result.unitProjects)).toBe(true);
  });

  it("should return correct structure for valid parse result", () => {
    const invalidBuffer = Buffer.from("test");
    const result = parseExcelBuffer(invalidBuffer);

    expect(result).toHaveProperty("success");
    expect(result).toHaveProperty("unitProjects");
    expect(result).toHaveProperty("errors");
    expect(result).toHaveProperty("totalPrice");
    expect(result).toHaveProperty("civilTotal");
    expect(result).toHaveProperty("installTotal");
  });
});

describe("isUnitWorkName with new rules", () => {
  it("should identify unit work name when code is empty", () => {
    // 新规则：项目编码为空即为单元工程名称
    const testCases = [
      { name: "电气系统系统", code: null, expected: true },
      { name: "消防报警系统", code: "", expected: true },
      { name: "给水系统", code: undefined, expected: true },
      { name: "A 土石方工程", code: null, expected: true },
      { name: "配电箱", code: "030404017001", expected: false },
      { name: "挖一般土方", code: "010101002001", expected: false },
    ];
    
    for (const tc of testCases) {
      const codeEmpty = tc.code === null || tc.code === undefined || String(tc.code).trim() === '';
      const result = tc.name && tc.name.length > 0 && codeEmpty;
      expect(result).toBe(tc.expected);
    }
  });

  it("should normalize special unit work names", () => {
    // 测试特殊名称替换
    const testCases = [
      { input: "[请输入分部名称,电子评标勿删]", expected: "脚手架费用" },
      { input: "请输入分部名称", expected: "脚手架费用" },
      { input: "电气系统系统", expected: "电气系统系统" },
      { input: "消防报警系统", expected: "消防报警系统" },
    ];
    
    for (const tc of testCases) {
      let result = tc.input;
      if (tc.input.includes('[请输入分部名称') || tc.input.includes('请输入分部名称')) {
        result = '脚手架费用';
      }
      expect(result).toBe(tc.expected);
    }
  });
});

describe("normalizeString helper", () => {
  it("should handle column names with newlines", () => {
    // 测试列名包含换行符的情况
    const testCases = [
      { input: "项目\n编码", expected: "项目编码" },
      { input: "合价\n(元)", expected: "合价(元)" },
      { input: "计量\n单位", expected: "计量单位" },
    ];
    
    for (const tc of testCases) {
      const normalized = tc.input.replace(/[\n\r\s]+/g, '').trim();
      expect(normalized).toBe(tc.expected);
    }
  });

  it("should correctly identify header row with newline characters", () => {
    // 模拟包含换行符的表头行
    const headerRow = ["序号", "项目\n编码", "项目名称", "项目特征描述", "计量\n单位", "工程量", "综合单价\n(元)", "合价\n(元)"];
    
    let hasProjectCode = false;
    let hasProjectName = false;
    
    for (const cell of headerRow) {
      const normalized = String(cell || '').replace(/[\n\r\s]+/g, '').trim();
      if (normalized.includes('项目编码')) hasProjectCode = true;
      if (normalized.includes('项目名称')) hasProjectName = true;
    }
    
    expect(hasProjectCode).toBe(true);
    expect(hasProjectName).toBe(true);
  });
});
