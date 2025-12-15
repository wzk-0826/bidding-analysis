import * as XLSX from 'xlsx';
import { readFileSync } from 'fs';

// 规范化字符串，移除换行符、空格等
function normalizeString(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[\n\r\s]+/g, '').trim();
}

// 查找表头行
function findHeaderRow(data) {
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

// 测试解析
const filePath = '/home/ubuntu/upload/测试1.xlsx';
const buffer = readFileSync(filePath);
const workbook = XLSX.read(buffer, { type: 'buffer' });

console.log('=== 测试Excel解析修复 ===\n');

const testSheets = [
  '1_1_表1-2  分部分项工程量清单及计价表（号清单）',
  '1_2_表1-2  分部分项工程量清单及计价表（号清单）'
];

for (const sheetName of testSheets) {
  if (!workbook.SheetNames.includes(sheetName)) {
    console.log(`工作表 "${sheetName}" 不存在\n`);
    continue;
  }
  
  const worksheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: null });
  
  console.log(`\n=== 工作表: ${sheetName} ===`);
  
  const headerRowIndex = findHeaderRow(data);
  console.log(`表头行索引: ${headerRowIndex}`);
  
  if (headerRowIndex >= 0) {
    const headerRow = data[headerRowIndex];
    console.log('表头内容:');
    headerRow.forEach((cell, idx) => {
      if (cell) {
        console.log(`  列${idx}: "${normalizeString(cell)}"`);
      }
    });
    
    // 显示数据行示例
    console.log('\n数据行示例:');
    for (let i = headerRowIndex + 1; i < Math.min(headerRowIndex + 8, data.length); i++) {
      const row = data[i];
      if (row && row[2]) {  // 项目名称列
        console.log(`  行${i}: 编码="${row[1] || ''}", 名称="${row[2]}"`);
      }
    }
  }
}

console.log('\n=== 测试完成 ===');
