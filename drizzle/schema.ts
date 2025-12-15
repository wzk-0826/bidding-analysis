import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, bigint } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * 投标单位表 - 存储每个投标单位的基本信息
 */
export const bidders = mysqlTable("bidders", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  fileUrl: text("fileUrl"),
  fileKey: varchar("fileKey", { length: 512 }),
  fileName: varchar("fileName", { length: 255 }),
  totalPrice: bigint("totalPrice", { mode: "number" }).default(0),
  civilTotal: bigint("civilTotal", { mode: "number" }).default(0),
  installTotal: bigint("installTotal", { mode: "number" }).default(0),
  status: mysqlEnum("status", ["pending", "parsing", "completed", "error"]).default("pending").notNull(),
  errorMessage: text("errorMessage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Bidder = typeof bidders.$inferSelect;
export type InsertBidder = typeof bidders.$inferInsert;

/**
 * 单位工程表 - 存储每个单位工程的信息（土建/安装下的各个工程）
 */
export const unitProjects = mysqlTable("unitProjects", {
  id: int("id").autoincrement().primaryKey(),
  bidderId: int("bidderId").notNull(),
  sheetCode: varchar("sheetCode", { length: 32 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  category: mysqlEnum("category", ["civil", "install"]).notNull(),
  sheetType: mysqlEnum("sheetType", ["division", "measure"]).notNull(),
  totalPrice: bigint("totalPrice", { mode: "number" }).default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type UnitProject = typeof unitProjects.$inferSelect;
export type InsertUnitProject = typeof unitProjects.$inferInsert;

/**
 * 单元工程表 - 存储每个单元工程（如"B 地基处理与边坡支护工程"）
 */
export const unitWorks = mysqlTable("unitWorks", {
  id: int("id").autoincrement().primaryKey(),
  unitProjectId: int("unitProjectId").notNull(),
  bidderId: int("bidderId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  originalTotal: bigint("originalTotal", { mode: "number" }).default(0),
  calculatedTotal: bigint("calculatedTotal", { mode: "number" }).default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type UnitWork = typeof unitWorks.$inferSelect;
export type InsertUnitWork = typeof unitWorks.$inferInsert;

/**
 * 计价对象表 - 存储每个具体的计价项目
 */
export const pricingItems = mysqlTable("pricingItems", {
  id: int("id").autoincrement().primaryKey(),
  unitWorkId: int("unitWorkId").notNull(),
  bidderId: int("bidderId").notNull(),
  projectCode: varchar("projectCode", { length: 64 }).notNull(),
  projectName: varchar("projectName", { length: 512 }).notNull(),
  unit: varchar("unit", { length: 32 }),
  quantity: varchar("quantity", { length: 64 }),
  unitPrice: bigint("unitPrice", { mode: "number" }).default(0),
  totalPrice: bigint("totalPrice", { mode: "number" }).default(0),
  laborCost: bigint("laborCost", { mode: "number" }).default(0),
  machineCost: bigint("machineCost", { mode: "number" }).default(0),
  managementCost: bigint("managementCost", { mode: "number" }).default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PricingItem = typeof pricingItems.$inferSelect;
export type InsertPricingItem = typeof pricingItems.$inferInsert;

/**
 * 数据验证错误表 - 存储解析过程中发现的错误
 */
export const validationErrors = mysqlTable("validationErrors", {
  id: int("id").autoincrement().primaryKey(),
  bidderId: int("bidderId").notNull(),
  sheetName: varchar("sheetName", { length: 255 }),
  rowNumber: int("rowNumber"),
  errorType: varchar("errorType", { length: 64 }).notNull(),
  errorMessage: text("errorMessage").notNull(),
  fieldName: varchar("fieldName", { length: 64 }),
  fieldValue: text("fieldValue"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ValidationError = typeof validationErrors.$inferSelect;
export type InsertValidationError = typeof validationErrors.$inferInsert;
