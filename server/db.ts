import { eq, and, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, users, 
  bidders, InsertBidder, Bidder,
  unitProjects, InsertUnitProject, UnitProject,
  unitWorks, InsertUnitWork, UnitWork,
  pricingItems, InsertPricingItem, PricingItem,
  validationErrors, InsertValidationError, ValidationError
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ==================== 投标单位相关操作 ====================

export async function createBidder(data: InsertBidder): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(bidders).values(data);
  return Number(result[0].insertId);
}

export async function updateBidder(id: number, data: Partial<InsertBidder>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.update(bidders).set(data).where(eq(bidders.id, id));
}

export async function getBidderById(id: number): Promise<Bidder | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(bidders).where(eq(bidders.id, id)).limit(1);
  return result[0];
}

export async function getBiddersByUserId(userId: number): Promise<Bidder[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(bidders).where(eq(bidders.userId, userId)).orderBy(desc(bidders.createdAt));
}

export async function deleteBidder(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // 删除相关数据
  await db.delete(validationErrors).where(eq(validationErrors.bidderId, id));
  await db.delete(pricingItems).where(eq(pricingItems.bidderId, id));
  await db.delete(unitWorks).where(eq(unitWorks.bidderId, id));
  await db.delete(unitProjects).where(eq(unitProjects.bidderId, id));
  await db.delete(bidders).where(eq(bidders.id, id));
}

// ==================== 单位工程相关操作 ====================

export async function createUnitProject(data: InsertUnitProject): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(unitProjects).values(data);
  return Number(result[0].insertId);
}

export async function getUnitProjectsByBidderId(bidderId: number): Promise<UnitProject[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(unitProjects).where(eq(unitProjects.bidderId, bidderId));
}

// ==================== 单元工程相关操作 ====================

export async function createUnitWork(data: InsertUnitWork): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(unitWorks).values(data);
  return Number(result[0].insertId);
}

export async function getUnitWorksByBidderId(bidderId: number): Promise<UnitWork[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(unitWorks).where(eq(unitWorks.bidderId, bidderId));
}

export async function getUnitWorksByProjectId(projectId: number): Promise<UnitWork[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(unitWorks).where(eq(unitWorks.unitProjectId, projectId));
}

// ==================== 计价对象相关操作 ====================

export async function createPricingItems(items: InsertPricingItem[]): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  if (items.length === 0) return;
  
  // 批量插入，每次最多1000条
  const batchSize = 1000;
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    await db.insert(pricingItems).values(batch);
  }
}

export async function getPricingItemsByUnitWorkId(unitWorkId: number): Promise<PricingItem[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(pricingItems).where(eq(pricingItems.unitWorkId, unitWorkId));
}

export async function getPricingItemsByBidderId(bidderId: number): Promise<PricingItem[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(pricingItems).where(eq(pricingItems.bidderId, bidderId));
}

// ==================== 验证错误相关操作 ====================

export async function createValidationErrors(errors: InsertValidationError[]): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  if (errors.length === 0) return;
  
  await db.insert(validationErrors).values(errors);
}

export async function getValidationErrorsByBidderId(bidderId: number): Promise<ValidationError[]> {
  const db = await getDb();
  if (!db) return [];
  
  return db.select().from(validationErrors).where(eq(validationErrors.bidderId, bidderId));
}

// ==================== 统计查询 ====================

export async function getAllBiddersWithStats(userId: number) {
  const db = await getDb();
  if (!db) return [];
  
  const bidderList = await getBiddersByUserId(userId);
  
  const result = await Promise.all(bidderList.map(async (bidder) => {
    const projects = await getUnitProjectsByBidderId(bidder.id);
    const works = await getUnitWorksByBidderId(bidder.id);
    const errors = await getValidationErrorsByBidderId(bidder.id);
    
    return {
      ...bidder,
      projectCount: projects.length,
      workCount: works.length,
      errorCount: errors.length,
    };
  }));
  
  return result;
}
