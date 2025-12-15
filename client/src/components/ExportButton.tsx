import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Download, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface ExportButtonProps {
  data: any;
  filename: string;
  disabled?: boolean;
}

export function ExportButton({ data, filename, disabled }: ExportButtonProps) {
  const [isExporting, setIsExporting] = useState(false);

  const exportToCSV = () => {
    try {
      setIsExporting(true);
      
      if (!data || !data.bidders || data.bidders.length === 0) {
        toast.error('没有可导出的数据');
        return;
      }

      // 构建CSV内容
      const headers = ['单位工程', '清单类型', '工程分类'];
      data.bidders.forEach((b: any) => headers.push(b.name));
      
      const rows: string[][] = [headers];
      
      // 添加总价行
      const totalRow = ['总报价', '-', '-'];
      data.bidders.forEach((b: any) => totalRow.push(formatPrice(b.totalPrice)));
      rows.push(totalRow);
      
      const civilRow = ['土建工程合计', '-', '土建'];
      data.bidders.forEach((b: any) => civilRow.push(formatPrice(b.civilTotal)));
      rows.push(civilRow);
      
      const installRow = ['安装工程合计', '-', '安装'];
      data.bidders.forEach((b: any) => installRow.push(formatPrice(b.installTotal)));
      rows.push(installRow);
      
      // 添加各单位工程数据
      if (data.projects) {
        data.projects.forEach((project: any) => {
          const row = [
            project.name,
            project.sheetType === 'division' ? '分部分项' : '技术措施',
            project.category === 'civil' ? '土建' : '安装',
          ];
          data.bidders.forEach((b: any) => {
            row.push(formatPrice(project.bidderPrices[b.id]));
          });
          rows.push(row);
          
          // 添加单元工程数据
          if (project.works) {
            project.works.forEach((work: any) => {
              const workRow = [
                `  └ ${work.name}`,
                '',
                '',
              ];
              data.bidders.forEach((b: any) => {
                workRow.push(formatPrice(work.bidderPrices[b.id]));
              });
              rows.push(workRow);
            });
          }
        });
      }
      
      // 转换为CSV字符串
      const csvContent = rows.map(row => 
        row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      ).join('\n');
      
      // 添加BOM以支持中文
      const BOM = '\uFEFF';
      const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
      
      // 下载文件
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${filename}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
      
      toast.success('导出成功');
    } catch (error) {
      toast.error('导出失败');
      console.error(error);
    } finally {
      setIsExporting(false);
    }
  };

  const exportToJSON = () => {
    try {
      setIsExporting(true);
      
      const jsonContent = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonContent], { type: 'application/json' });
      
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${filename}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
      
      toast.success('导出成功');
    } catch (error) {
      toast.error('导出失败');
      console.error(error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled || isExporting}>
          {isExporting ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Download className="w-4 h-4 mr-2" />
          )}
          导出数据
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={exportToCSV}>
          <FileSpreadsheet className="w-4 h-4 mr-2" />
          导出为 CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportToJSON}>
          <FileText className="w-4 h-4 mr-2" />
          导出为 JSON
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function formatPrice(price: number | null | undefined): string {
  if (price === null || price === undefined) return '-';
  return (price / 100).toFixed(2);
}
