import * as fs from 'fs';
import { parseExcelBuffer } from './server/excelParser.ts';

// 测试实际投标文件
const filePath = '/home/ubuntu/upload/投标公司1-拆.xlsx';
const buffer = fs.readFileSync(filePath);

console.log('='.repeat(80));
console.log('测试实际投标文件解析');
console.log('='.repeat(80));

const result = parseExcelBuffer(buffer);

console.log(`\n解析结果:`);
console.log(`  成功: ${result.success}`);
console.log(`  单位工程数量: ${result.unitProjects.length}`);
console.log(`  总价: ${result.totalPrice.toLocaleString()}`);
console.log(`  土建总价: ${result.civilTotal.toLocaleString()}`);
console.log(`  安装总价: ${result.installTotal.toLocaleString()}`);
console.log(`  错误数量: ${result.errors.length}`);

console.log('\n单位工程列表:');
for (const project of result.unitProjects) {
  console.log(`\n  【${project.name}】`);
  console.log(`    分类: ${project.category === 'civil' ? '土建' : '安装'}`);
  console.log(`    类型: ${project.sheetType === 'division' ? '分部分项' : '技术措施'}`);
  console.log(`    总价: ${project.totalPrice.toLocaleString()}`);
  console.log(`    单元工程数量: ${project.unitWorks.length}`);
  
  for (const uw of project.unitWorks.slice(0, 5)) {
    console.log(`      - ${uw.name}: ${uw.calculatedTotal.toLocaleString()} (${uw.items.length}个计价对象)`);
  }
  if (project.unitWorks.length > 5) {
    console.log(`      ... 还有 ${project.unitWorks.length - 5} 个单元工程`);
  }
}

if (result.errors.length > 0) {
  console.log('\n错误列表:');
  for (const error of result.errors.slice(0, 10)) {
    console.log(`  - [${error.errorType}] ${error.errorMessage}`);
  }
}
