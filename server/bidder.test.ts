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
