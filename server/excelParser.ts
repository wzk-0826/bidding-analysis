import * as XLSX from 'xlsx';

// 工作表与单位工程的映射关系
export const SHEET_MAPPING: Record<string, { name: string; category: 'civil' | 'install' }> = {
  "1_1": { name: "土方工程", category: "civil" },
  "1_2": { name: "基坑支护", category: "civil" },
  "1_3": { name: "桩基工程", category: "civil" },
  "1_4": { name: "地下室土建", category: "civil" },
  "1_5": { name: "1#厂房土建", category: "civil" },
  "1_6": { name: "2#厂房", category: "civil" },
  "1_7": { name: "3#配套土建", category: "civil" },
  "1_8": { name: "地下室安装工程", category: "install" },
  "1_9": { name: "1#厂房安装工程", category: "install" },
  "1_10": { name: "2#厂房安装工程", category: "install" },
  "1_11": { name: "3#配套用房安装工程", category: "install" },
  "1_12": { name: "4#开闭所安装工程", category: "install" },
  // 添加4#开闭所土建
  "1_13": { name: "4#开闭所土建", category: "civil" },
};

// 工作表类型
export type SheetType = 'division' | 'measure';

// 解析结果类型
export interface ParsedUnitProject {
  sheetCode: string;
  name: string;
  category: 'civil' | 'install';
  sheetType: SheetType;
  totalPrice: number;
  unitWorks: ParsedUnitWork[];
}

export interface ParsedUnitWork {
  name: string;
  originalTotal: number;
  calculatedTotal: number;
  items: ParsedPricingItem[];
}

export interface ParsedPricingItem {
  projectCode: string;
  projectName: string;
  unit: string;
  quantity: string;
  unitPrice: number;
  totalPrice: number;
  laborCost: number;
  machineCost: number;
  managementCost: number;
}

export interface ValidationError {
  sheetName: string;
  rowNumber?: number;
  errorType: string;
  errorMessage: string;
  fieldName?: string;
  fieldValue?: string;
}

export interface ParseResult {
  success: boolean;
  unitProjects: ParsedUnitProject[];
  errors: ValidationError[];
  totalPrice: number;
  civilTotal: number;
  installTotal: number;
}

// 解析数值，处理各种格式
function parseNumber(value: any): number {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return value;
  
  const str = String(value).replace(/,/g, '').replace(/\s/g, '').trim();
  const num = parseFloat(str);
  return isNaN(num) ? 0 : num;
}

// 规范化字符串，移除换行符、空格等
function normalizeString(value: any): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[\n\r\s]+/g, '').trim();
}

// 检查是否是单元工程名称
// 新规则：项目编码为空的项目名称都作为单元工程名称（不限于大写字母开头）
function isUnitWorkName(name: string, code: any): boolean {
  if (!name || name.length === 0) return false;
  
  const codeEmpty = code === null || code === undefined || String(code).trim() === '';
  
  // 项目编码为空即为单元工程名称
  return codeEmpty;
}

// 规范化单元工程名称，处理特殊名称替换
function normalizeUnitWorkName(name: string): string {
  // 将"[请输入分部名称,电子评标勿删]"替换为"脚手架费用"
  if (name.includes('[请输入分部名称') || name.includes('请输入分部名称')) {
    return '脚手架费用';
  }
  return name;
}

// 检查是否是计价对象（编码以数字开头或特定格式）
function isPricingItem(code: any): boolean {
  if (code === null || code === undefined) return false;
  const codeStr = String(code).trim();
  // 支持多种编码格式：纯数字开头、字母+数字、数字+字母等
  return /^\d/.test(codeStr) || /^[A-Z]\d/.test(codeStr) || /^[a-z]\d/i.test(codeStr) || /^H\d/.test(codeStr);
}

// 获取工作表代码
function getSheetCode(sheetName: string): string | null {
  const match = sheetName.match(/^(\d+_\d+)/);
  return match ? match[1] : null;
}

// 获取工作表类型
function getSheetType(sheetName: string): SheetType {
  if (sheetName.includes('表1-3') || sheetName.includes('技术措施')) {
    return 'measure';
  }
  return 'division';
}

// 查找表头行 - 修复版本，支持换行符
function findHeaderRow(data: any[][]): number {
  for (let i = 0; i < Math.min(20, data.length); i++) {
    const row = data[i];
    if (!row) continue;
    
    // 将整行内容规范化后检查
    let hasProjectCode = false;
    let hasProjectName = false;
    
    for (const cell of row) {
      const normalized = normalizeString(cell);
      if (normalized.includes('项目编码') || normalized === '项目编码') {
        hasProjectCode = true;
      }
      if (normalized.includes('项目名称') || normalized === '项目名称') {
        hasProjectName = true;
      }
    }
    
    if (hasProjectCode && hasProjectName) {
      return i;
    }
  }
  return -1;
}

// 查找列索引 - 修复版本，支持换行符
function findColumnIndexes(headerRow: any[]): { 
  codeCol: number; 
  nameCol: number; 
  unitCol: number; 
  quantityCol: number; 
  unitPriceCol: number; 
  totalCol: number; 
  laborCol: number; 
  machineCol: number; 
  mgmtCol: number 
} {
  let codeCol = -1, nameCol = -1, unitCol = -1, quantityCol = -1;
  let unitPriceCol = -1, totalCol = -1, laborCol = -1, machineCol = -1, mgmtCol = -1;
  
  for (let j = 0; j < headerRow.length; j++) {
    const cell = normalizeString(headerRow[j]);
    
    // 项目编码 - 可能包含换行符
    if (cell.includes('项目编码') || cell === '项目编码') {
      codeCol = j;
    }
    // 项目名称
    else if (cell.includes('项目名称') && !cell.includes('特征') && !cell.includes('描述')) {
      nameCol = j;
    }
    // 计量单位
    else if (cell.includes('计量单位') || cell === '计量单位' || cell === '单位') {
      unitCol = j;
    }
    // 工程量
    else if (cell.includes('工程量') || cell === '工程量') {
      quantityCol = j;
    }
    // 综合单价
    else if (cell.includes('综合单价')) {
      unitPriceCol = j;
    }
    // 合价 - 可能包含(元)
    else if (cell.includes('合价') && !cell.includes('人工') && !cell.includes('机械') && !cell.includes('管理')) {
      totalCol = j;
    }
    // 人工费
    else if (cell.includes('人工费')) {
      laborCol = j;
    }
    // 机械费
    else if (cell.includes('机械费')) {
      machineCol = j;
    }
    // 管理费
    else if (cell.includes('管理费')) {
      mgmtCol = j;
    }
  }
  
  return { codeCol, nameCol, unitCol, quantityCol, unitPriceCol, totalCol, laborCol, machineCol, mgmtCol };
}

// 解析单个工作表
function parseSheet(sheetName: string, data: any[][], errors: ValidationError[]): ParsedUnitProject | null {
  const sheetCode = getSheetCode(sheetName);
  if (!sheetCode || !SHEET_MAPPING[sheetCode]) {
    // 不是目标工作表，跳过
    return null;
  }
  
  const mapping = SHEET_MAPPING[sheetCode];
  const sheetType = getSheetType(sheetName);
  
  // 查找表头行
  const headerRowIndex = findHeaderRow(data);
  if (headerRowIndex === -1) {
    errors.push({
      sheetName,
      errorType: 'HEADER_NOT_FOUND',
      errorMessage: `无法在工作表"${sheetName}"中找到表头行（项目编码、项目名称）`,
    });
    return null;
  }
  
  // 查找列索引
  const cols = findColumnIndexes(data[headerRowIndex]);
  
  // 如果在表头行没找到所有列，尝试检查下一行（可能是多行表头）
  if (cols.laborCol === -1 || cols.machineCol === -1 || cols.mgmtCol === -1) {
    const nextRow = data[headerRowIndex + 1];
    if (nextRow) {
      for (let j = 0; j < nextRow.length; j++) {
        const cell = normalizeString(nextRow[j]);
        if (cell.includes('人工费') && cols.laborCol === -1) cols.laborCol = j;
        else if (cell.includes('机械费') && cols.machineCol === -1) cols.machineCol = j;
        else if (cell.includes('管理费') && cols.mgmtCol === -1) cols.mgmtCol = j;
      }
    }
  }
  
  if (cols.codeCol === -1 || cols.nameCol === -1) {
    errors.push({
      sheetName,
      errorType: 'COLUMN_NOT_FOUND',
      errorMessage: `工作表"${sheetName}"缺少必要的列（项目编码或项目名称）`,
    });
    return null;
  }
  
  // 确定数据起始行（跳过多行表头）
  let dataStartRow = headerRowIndex + 1;
  // 检查下一行是否还是表头（如"人工费"、"机械费"等子表头）
  const nextRow = data[headerRowIndex + 1];
  if (nextRow) {
    const nextRowStr = nextRow.map(c => normalizeString(c)).join('');
    if (nextRowStr.includes('人工费') || nextRowStr.includes('机械费') || nextRowStr.includes('管理费')) {
      dataStartRow = headerRowIndex + 2;
    }
  }
  
  // 解析数据行
  const unitWorks: ParsedUnitWork[] = [];
  let currentUnitWork: ParsedUnitWork | null = null;
  
  for (let i = dataStartRow; i < data.length; i++) {
    const row = data[i];
    if (!row) continue;
    
    const code = row[cols.codeCol];
    const name = String(row[cols.nameCol] || '').trim();
    const totalPrice = parseNumber(row[cols.totalCol]);
    
    if (!name) continue;
    
    // 跳过表头重复行和合计行
    if (name.includes('项目名称') || name === '合计') continue;
    
    // 检查是否是单元工程名称（项目编码为空）
    if (isUnitWorkName(name, code)) {
      // 保存上一个单元工程
      if (currentUnitWork) {
        unitWorks.push(currentUnitWork);
      }
      
      // 规范化单元工程名称（处理特殊名称替换）
      const normalizedName = normalizeUnitWorkName(name);
      
      currentUnitWork = {
        name: normalizedName,
        originalTotal: totalPrice,
        calculatedTotal: 0,
        items: [],
      };
    } else if (currentUnitWork && isPricingItem(code)) {
      // 这是一个计价对象
      const item: ParsedPricingItem = {
        projectCode: String(code).trim(),
        projectName: name,
        unit: String(row[cols.unitCol] || '').trim(),
        quantity: String(row[cols.quantityCol] || '').trim(),
        unitPrice: parseNumber(row[cols.unitPriceCol]),
        totalPrice,
        laborCost: parseNumber(row[cols.laborCol]),
        machineCost: parseNumber(row[cols.machineCol]),
        managementCost: parseNumber(row[cols.mgmtCol]),
      };
      
      currentUnitWork.items.push(item);
      currentUnitWork.calculatedTotal += totalPrice;
      
      // 数据验证
      if (totalPrice < 0) {
        errors.push({
          sheetName,
          rowNumber: i + 1,
          errorType: 'NEGATIVE_PRICE',
          errorMessage: `合价为负数`,
          fieldName: '合价',
          fieldValue: String(totalPrice),
        });
      }
    } else if (isPricingItem(code) && !currentUnitWork) {
      // 没有单元工程名称的计价对象，创建一个默认的
      currentUnitWork = {
        name: '未分类项目',
        originalTotal: 0,
        calculatedTotal: 0,
        items: [],
      };
      
      const item: ParsedPricingItem = {
        projectCode: String(code).trim(),
        projectName: name,
        unit: String(row[cols.unitCol] || '').trim(),
        quantity: String(row[cols.quantityCol] || '').trim(),
        unitPrice: parseNumber(row[cols.unitPriceCol]),
        totalPrice,
        laborCost: parseNumber(row[cols.laborCol]),
        machineCost: parseNumber(row[cols.machineCol]),
        managementCost: parseNumber(row[cols.mgmtCol]),
      };
      
      currentUnitWork.items.push(item);
      currentUnitWork.calculatedTotal += totalPrice;
    }
  }
  
  // 保存最后一个单元工程
  if (currentUnitWork) {
    unitWorks.push(currentUnitWork);
  }
  
  // 计算总价
  const totalPrice = unitWorks.reduce((sum, uw) => sum + uw.calculatedTotal, 0);
  
  return {
    sheetCode,
    name: mapping.name,
    category: mapping.category,
    sheetType,
    totalPrice,
    unitWorks,
  };
}

// 主解析函数
export function parseExcelBuffer(buffer: Buffer): ParseResult {
  const errors: ValidationError[] = [];
  const unitProjects: ParsedUnitProject[] = [];
  
  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    
    for (const sheetName of workbook.SheetNames) {
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: null }) as any[][];
      
      const project = parseSheet(sheetName, data, errors);
      if (project) {
        unitProjects.push(project);
      }
    }
    
    // 计算总价
    let civilTotal = 0;
    let installTotal = 0;
    
    for (const project of unitProjects) {
      if (project.category === 'civil') {
        civilTotal += project.totalPrice;
      } else {
        installTotal += project.totalPrice;
      }
    }
    
    const totalPrice = civilTotal + installTotal;
    
    return {
      success: errors.filter(e => e.errorType !== 'NEGATIVE_PRICE').length === 0,
      unitProjects,
      errors,
      totalPrice,
      civilTotal,
      installTotal,
    };
  } catch (error) {
    errors.push({
      sheetName: '',
      errorType: 'PARSE_ERROR',
      errorMessage: `Excel文件解析失败: ${error instanceof Error ? error.message : '未知错误'}`,
    });
    
    return {
      success: false,
      unitProjects: [],
      errors,
      totalPrice: 0,
      civilTotal: 0,
      installTotal: 0,
    };
  }
}

// 计算项目占比
export function calculateProjectRatios(unitWork: ParsedUnitWork): { name: string; total: number; ratio: number }[] {
  const itemsByName: Record<string, number> = {};
  
  for (const item of unitWork.items) {
    const name = item.projectName;
    if (!itemsByName[name]) {
      itemsByName[name] = 0;
    }
    itemsByName[name] += item.totalPrice;
  }
  
  const total = unitWork.calculatedTotal || 1;
  
  return Object.entries(itemsByName)
    .map(([name, value]) => ({
      name,
      total: value,
      ratio: (value / total) * 100,
    }))
    .sort((a, b) => b.total - a.total);
}
