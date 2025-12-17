import * as XLSX from 'xlsx';

// 工作表与单位工程的映射关系 - 原有映射保留用于兼容旧格式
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
  "1_13": { name: "4#开闭所土建", category: "civil" },
};

// 智能识别关键词 - 用于从工作表名称或内容中识别工程分类
const CIVIL_KEYWORDS = ['土建', '土方', '基坑', '桩基', '砌筑', '装饰', '屋面', '混凝土', '钢筋', '模板', '脚手架'];
const INSTALL_KEYWORDS = ['安装', '电气', '给排水', '暖通', '消防', '弱电', '通风', '空调', '配电', '照明'];
const DIVISION_KEYWORDS = ['分部分项', '清单与计价', '工程清单'];
const MEASURE_KEYWORDS = ['措施', '技术措施'];

// 单位工程名称关键词 - 用于从工作表名称或内容中提取单位工程名称
const PROJECT_NAME_PATTERNS = [
  /【(.+?)】/,           // 【土方工程】
  /\[(.+?)\]/,           // [土方工程]
  /（(.+?)）/,           // （土方工程）
  /\((.+?)\)/,           // (土方工程)
  /-(.+?)(?:工程)?$/,    // -土方工程
];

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
// 规则：项目编码为空的项目名称都作为单元工程名称
function isUnitWorkName(name: string, code: any): boolean {
  if (!name || name.length === 0) return false;
  
  const codeEmpty = code === null || code === undefined || String(code).trim() === '';
  
  return codeEmpty;
}

// 规范化单元工程名称，处理特殊名称替换
function normalizeUnitWorkName(name: string): string {
  // 将"[请输入分部名称,电子评标勿删]"或类似内容替换为"脚手架费用"
  if (name.includes('[请输入分部名称') || name.includes('请输入分部名称') || name.includes('[请输入分部名称]')) {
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

// 智能识别工程分类
function detectCategory(sheetName: string, sheetContent: string): 'civil' | 'install' {
  const combined = (sheetName + ' ' + sheetContent).toLowerCase();
  
  // 安装工程关键词优先级更高（因为"地下室安装"包含"地下室"）
  for (const kw of INSTALL_KEYWORDS) {
    if (combined.includes(kw.toLowerCase())) {
      return 'install';
    }
  }
  
  for (const kw of CIVIL_KEYWORDS) {
    if (combined.includes(kw.toLowerCase())) {
      return 'civil';
    }
  }
  
  // 默认为土建
  return 'civil';
}

// 智能识别工作表类型
function detectSheetType(sheetName: string): SheetType {
  const normalized = sheetName.toLowerCase();
  
  for (const kw of MEASURE_KEYWORDS) {
    if (normalized.includes(kw.toLowerCase())) {
      return 'measure';
    }
  }
  
  // 默认为分部分项
  return 'division';
}

// 从工作表名称中提取单位工程名称
function extractProjectName(sheetName: string): string | null {
  for (const pattern of PROJECT_NAME_PATTERNS) {
    const match = sheetName.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return null;
}

// 从工作表内容中提取单位工程名称
function extractProjectNameFromContent(data: any[][]): string | null {
  // 查找"单位工程及专业工程名称"或"单位（专业）工程名称"
  for (let i = 0; i < Math.min(10, data.length); i++) {
    const row = data[i];
    if (!row) continue;
    
    for (const cell of row) {
      if (cell === null || cell === undefined) continue;
      const cellStr = String(cell);
      
      // 匹配多种格式（按优先级排序）
      // 优先匹配"单位工程及专业工程名称"，避免误匹配"工程名称"（项目名称）
      const patterns = [
        /单位工程及专业工程名称[:：]?\s*(.+)/,
        /单位（专业）工程名称[:：]?\s*(.+)/,
        /单位\(专业\)工程名称[:：]?\s*(.+)/,
      ];
      
      for (const pattern of patterns) {
        const match = cellStr.match(pattern);
        if (match && match[1]) {
          // 进一步提取实际名称（可能包含前缀如"土建工程-"）
          let name = match[1].trim();
          // 移除可能的后缀（如"标段："）
          name = name.split(/标段|第\s*\d+\s*页/)[0].trim();
          // 提取最后一个部分（如"安装工程-地下室安装工程"取"地下室安装工程"）
          const parts = name.split(/[-–—]/);
          if (parts.length > 1) {
            name = parts[parts.length - 1].trim();
          }
          // 过滤掉明显是项目名称而不是单位工程名称的内容
          // 项目名称通常很长，包含地块编号、项目全称等
          const isProjectName = name.length > 30 || 
                                name.includes('地块') || 
                                name.includes('号地') ||
                                name.includes('项目');
          
          if (name.length > 0 && name.length < 50 && !isProjectName) {
            return name;
          }
        }
      }
    }
  }
  return null;
}

// 生成唯一的工作表代码
function generateSheetCode(sheetName: string, index: number): string {
  // 首先尝试匹配原有格式
  const match = sheetName.match(/^(\d+_\d+)/);
  if (match) {
    return match[1];
  }
  
  // 否则生成新的代码
  return `auto_${index}`;
}

// 检查工作表是否是有效的报价表
function isValidPricingSheet(sheetName: string, data: any[][]): boolean {
  const normalized = sheetName.toLowerCase();
  
  // 跳过明显不是报价表的工作表
  const skipPatterns = ['sheet', '汇总', '封面', '目录', '说明', '备注', '附件'];
  for (const pattern of skipPatterns) {
    if (normalized === pattern || normalized.startsWith(pattern)) {
      // 但如果是"Sheet3"这种默认名称，需要进一步检查内容
      if (normalized.startsWith('sheet') && data.length > 5) {
        // 检查是否包含报价表结构
        const hasHeader = findHeaderRow(data) !== -1;
        if (hasHeader) {
          return true;
        }
      }
      return false;
    }
  }
  
  // 检查是否包含分部分项或技术措施关键词
  for (const kw of [...DIVISION_KEYWORDS, ...MEASURE_KEYWORDS]) {
    if (normalized.includes(kw.toLowerCase())) {
      return true;
    }
  }
  
  // 检查内容是否包含表头
  return findHeaderRow(data) !== -1;
}

// 查找表头行 - 增强版本，支持多种格式
function findHeaderRow(data: any[][]): number {
  for (let i = 0; i < Math.min(20, data.length); i++) {
    const row = data[i];
    if (!row) continue;
    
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

// 查找列索引 - 增强版本，支持多种表头格式
function findColumnIndexes(headerRow: any[], nextRow?: any[]): { 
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
  
  // 首先在主表头行查找
  for (let j = 0; j < headerRow.length; j++) {
    const cell = normalizeString(headerRow[j]);
    
    if (cell.includes('项目编码') || cell === '项目编码') {
      codeCol = j;
    }
    else if ((cell.includes('项目名称') || cell === '项目名称') && !cell.includes('特征') && !cell.includes('描述')) {
      nameCol = j;
    }
    else if (cell.includes('计量单位') || cell === '计量单位' || cell === '单位') {
      unitCol = j;
    }
    else if (cell.includes('工程量') || cell === '工程量') {
      quantityCol = j;
    }
    else if (cell.includes('综合单价')) {
      unitPriceCol = j;
    }
    else if (cell.includes('合价') && !cell.includes('人工') && !cell.includes('机械') && !cell.includes('管理')) {
      totalCol = j;
    }
    else if (cell.includes('人工费')) {
      laborCol = j;
    }
    else if (cell.includes('机械费')) {
      machineCol = j;
    }
    else if (cell.includes('管理费')) {
      mgmtCol = j;
    }
  }
  
  // 如果某些列没找到，尝试在下一行（多行表头）查找
  if (nextRow && (laborCol === -1 || machineCol === -1 || unitPriceCol === -1 || totalCol === -1)) {
    for (let j = 0; j < nextRow.length; j++) {
      const cell = normalizeString(nextRow[j]);
      if (cell.includes('人工费') && laborCol === -1) laborCol = j;
      else if (cell.includes('机械费') && machineCol === -1) machineCol = j;
      else if (cell.includes('管理费') && mgmtCol === -1) mgmtCol = j;
      else if (cell.includes('综合单价') && unitPriceCol === -1) unitPriceCol = j;
      else if (cell.includes('合价') && totalCol === -1) totalCol = j;
    }
  }
  
  return { codeCol, nameCol, unitCol, quantityCol, unitPriceCol, totalCol, laborCol, machineCol, mgmtCol };
}

// 解析单个工作表 - 增强版本，支持智能识别
function parseSheet(sheetName: string, data: any[][], errors: ValidationError[], sheetIndex: number): ParsedUnitProject | null {
  // 检查是否是有效的报价表
  if (!isValidPricingSheet(sheetName, data)) {
    return null;
  }
  
  // 查找表头行
  const headerRowIndex = findHeaderRow(data);
  if (headerRowIndex === -1) {
    // 不是报价表，静默跳过
    return null;
  }
  
  // 生成工作表代码
  const sheetCode = generateSheetCode(sheetName, sheetIndex);
  
  // 智能识别工程分类和类型
  const sheetType = detectSheetType(sheetName);
  
  // 尝试从内容中提取单位工程名称
  let projectName = extractProjectNameFromContent(data);
  if (!projectName) {
    projectName = extractProjectName(sheetName);
  }
  if (!projectName) {
    // 使用工作表名称的一部分
    projectName = sheetName.replace(/表\d+\.\d+\.\d+-\d+\s*/, '').replace(/【|】|\[|\]/g, '').trim();
    if (projectName.length > 30) {
      projectName = projectName.substring(0, 30);
    }
  }
  
  // 智能识别工程分类（从工作表名称和内容）
  const contentSample = data.slice(0, 10).flat().filter(c => c).join(' ');
  const category = detectCategory(sheetName, contentSample);
  
  // 查找列索引
  const nextRow = data[headerRowIndex + 1];
  const cols = findColumnIndexes(data[headerRowIndex], nextRow);
  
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
  if (nextRow) {
    const nextRowStr = nextRow.map(c => normalizeString(c)).join('');
    if (nextRowStr.includes('人工费') || nextRowStr.includes('机械费') || nextRowStr.includes('管理费') || nextRowStr.includes('暂估价')) {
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
    if (name.includes('项目名称') || name === '合计' || name === '小计') continue;
    
    // 检查是否是单元工程名称（项目编码为空）
    if (isUnitWorkName(name, code)) {
      // 保存上一个单元工程
      if (currentUnitWork) {
        unitWorks.push(currentUnitWork);
      }
      
      // 规范化单元工程名称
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
  
  // 如果没有解析到任何数据，跳过
  if (unitWorks.length === 0) {
    return null;
  }
  
  // 计算总价
  const totalPrice = unitWorks.reduce((sum, uw) => sum + uw.calculatedTotal, 0);
  
  return {
    sheetCode,
    name: projectName,
    category,
    sheetType,
    totalPrice,
    unitWorks,
  };
}

// 合并相同名称的单位工程（来自不同工作表但名称相同的）
function mergeProjects(projects: ParsedUnitProject[]): ParsedUnitProject[] {
  const merged: Map<string, ParsedUnitProject> = new Map();
  
  for (const project of projects) {
    // 使用名称+分类+类型作为唯一键
    const key = `${project.name}_${project.category}_${project.sheetType}`;
    
    if (merged.has(key)) {
      const existing = merged.get(key)!;
      // 合并单元工程
      existing.unitWorks.push(...project.unitWorks);
      existing.totalPrice += project.totalPrice;
    } else {
      merged.set(key, { ...project });
    }
  }
  
  return Array.from(merged.values());
}

// 主解析函数
export function parseExcelBuffer(buffer: Buffer): ParseResult {
  const errors: ValidationError[] = [];
  const unitProjects: ParsedUnitProject[] = [];
  
  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    
    for (let i = 0; i < workbook.SheetNames.length; i++) {
      const sheetName = workbook.SheetNames[i];
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: null }) as any[][];
      
      const project = parseSheet(sheetName, data, errors, i);
      if (project) {
        unitProjects.push(project);
      }
    }
    
    // 合并相同名称的单位工程
    const mergedProjects = mergeProjects(unitProjects);
    
    // 计算总价
    let civilTotal = 0;
    let installTotal = 0;
    
    for (const project of mergedProjects) {
      if (project.category === 'civil') {
        civilTotal += project.totalPrice;
      } else {
        installTotal += project.totalPrice;
      }
    }
    
    const totalPrice = civilTotal + installTotal;
    
    return {
      success: errors.filter(e => e.errorType !== 'NEGATIVE_PRICE').length === 0,
      unitProjects: mergedProjects,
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
