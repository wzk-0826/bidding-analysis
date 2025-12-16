import * as XLSX from 'xlsx';
import { readFileSync } from 'fs';

// 规范化字符串
function normalizeString(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[\n\r\s]+/g, '').trim();
}

// 检查是否是单元工程名称（新规则：项目编码为空）
function isUnitWorkName(name, code) {
  if (!name || name.length === 0) return false;
  const codeEmpty = code === null || code === undefined || String(code).trim() === '';
  return codeEmpty;
}

// 规范化单元工程名称
function normalizeUnitWorkName(name) {
  if (name.includes('[请输入分部名称') || name.includes('请输入分部名称')) {
    return '脚手架费用';
  }
  return name;
}

// 检查是否是计价对象
function isPricingItem(code) {
  if (code === null || code === undefined) return false;
  const codeStr = String(code).trim();
  return /^\d/.test(codeStr) || /^[A-Z]\d/.test(codeStr) || /^[a-z]\d/i.test(codeStr) || /^H\d/.test(codeStr);
}

// 测试解析
const filePath = '/home/ubuntu/upload/测试1.xlsx';
const buffer = readFileSync(filePath);
const workbook = XLSX.read(buffer, { type: 'buffer' });

console.log('=== 测试新的单元工程名称识别规则 ===\n');

// 测试地下室安装工程 - 分部分项
const sheetName1 = '1_8_表1-2  分部分项工程量清单及计价表（号清单）';
const ws1 = workbook.Sheets[sheetName1];
const data1 = XLSX.utils.sheet_to_json(ws1, { header: 1, defval: null });

console.log(`工作表: ${sheetName1}`);
console.log('识别到的单元工程名称:');

let unitWorkCount = 0;
let itemCount = 0;

for (let i = 0; i < data1.length; i++) {
  const row = data1[i];
  if (!row) continue;
  
  const code = row[1];  // B列
  const name = String(row[2] || '').trim();  // C列
  
  if (!name || name.includes('项目名称') || name === '合计') continue;
  
  if (isUnitWorkName(name, code)) {
    const normalizedName = normalizeUnitWorkName(name);
    unitWorkCount++;
    console.log(`  ${unitWorkCount}. ${normalizedName}`);
  } else if (isPricingItem(code)) {
    itemCount++;
  }
}

console.log(`\n共识别到 ${unitWorkCount} 个单元工程名称，${itemCount} 个计价对象`);

// 测试技术措施工作表
console.log('\n\n--- 测试技术措施工作表 ---');
const sheetName2 = '1_8_表1-3-C  技术措施项目清单及计价表';
const ws2 = workbook.Sheets[sheetName2];
const data2 = XLSX.utils.sheet_to_json(ws2, { header: 1, defval: null });

console.log(`工作表: ${sheetName2}`);
console.log('识别到的单元工程名称:');

unitWorkCount = 0;
itemCount = 0;

for (let i = 0; i < data2.length; i++) {
  const row = data2[i];
  if (!row) continue;
  
  const code = row[1];  // B列
  const name = String(row[2] || '').trim();  // C列
  
  if (!name || name.includes('项目名称') || name === '合计') continue;
  
  if (isUnitWorkName(name, code)) {
    const normalizedName = normalizeUnitWorkName(name);
    unitWorkCount++;
    console.log(`  ${unitWorkCount}. "${name}" -> "${normalizedName}"`);
  } else if (isPricingItem(code)) {
    itemCount++;
  }
}

console.log(`\n共识别到 ${unitWorkCount} 个单元工程名称，${itemCount} 个计价对象`);

console.log('\n=== 测试完成 ===');
