import { Building2, FileSpreadsheet, AlertCircle, CheckCircle2, Clock, Trash2, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface BidderStats {
  id: number;
  name: string;
  fileName: string | null;
  totalPrice: number | null;
  civilTotal: number | null;
  installTotal: number | null;
  status: 'pending' | 'parsing' | 'completed' | 'error';
  errorMessage: string | null;
  createdAt: Date;
  projectCount: number;
  workCount: number;
  errorCount: number;
}

interface BidderListProps {
  bidders: BidderStats[];
  selectedIds: number[];
  onSelectChange: (ids: number[]) => void;
  onDelete: (id: number) => void;
  onView: (id: number) => void;
}

function formatPrice(price: number | null): string {
  if (price === null || price === undefined) return '-';
  return (price / 100).toLocaleString('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2,
  });
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'completed':
      return (
        <Badge variant="default" className="bg-green-500/10 text-green-600 hover:bg-green-500/20">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          已完成
        </Badge>
      );
    case 'parsing':
      return (
        <Badge variant="default" className="bg-blue-500/10 text-blue-600 hover:bg-blue-500/20">
          <Clock className="w-3 h-3 mr-1 animate-spin" />
          解析中
        </Badge>
      );
    case 'error':
      return (
        <Badge variant="destructive" className="bg-red-500/10 text-red-600 hover:bg-red-500/20">
          <AlertCircle className="w-3 h-3 mr-1" />
          解析失败
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary">
          <Clock className="w-3 h-3 mr-1" />
          待处理
        </Badge>
      );
  }
}

export function BidderList({ bidders, selectedIds, onSelectChange, onDelete, onView }: BidderListProps) {
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      onSelectChange(bidders.filter(b => b.status === 'completed').map(b => b.id));
    } else {
      onSelectChange([]);
    }
  };

  const handleSelectOne = (id: number, checked: boolean) => {
    if (checked) {
      onSelectChange([...selectedIds, id]);
    } else {
      onSelectChange(selectedIds.filter(i => i !== id));
    }
  };

  const completedBidders = bidders.filter(b => b.status === 'completed');
  const allSelected = completedBidders.length > 0 && completedBidders.every(b => selectedIds.includes(b.id));

  if (bidders.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2">暂无投标单位</h3>
          <p className="text-muted-foreground text-sm">
            请上传投标单位的Excel报价文件开始分析
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* 全选控制 */}
      {completedBidders.length > 1 && (
        <div className="flex items-center gap-2 px-2">
          <Checkbox
            id="select-all"
            checked={allSelected}
            onCheckedChange={handleSelectAll}
          />
          <label htmlFor="select-all" className="text-sm text-muted-foreground cursor-pointer">
            全选已完成的投标单位 ({completedBidders.length})
          </label>
        </div>
      )}

      {/* 投标单位列表 */}
      <div className="grid gap-4">
        {bidders.map((bidder) => (
          <Card
            key={bidder.id}
            className={`transition-all duration-200 ${
              selectedIds.includes(bidder.id)
                ? 'ring-2 ring-primary shadow-md'
                : 'hover:shadow-md'
            }`}
          >
            <CardContent className="p-4">
              <div className="flex items-start gap-4">
                {/* 选择框 */}
                {bidder.status === 'completed' && (
                  <Checkbox
                    checked={selectedIds.includes(bidder.id)}
                    onCheckedChange={(checked) => handleSelectOne(bidder.id, checked as boolean)}
                    className="mt-1"
                  />
                )}

                {/* 图标 */}
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-6 h-6 text-primary" />
                </div>

                {/* 信息 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold truncate">{bidder.name}</h3>
                    {getStatusBadge(bidder.status)}
                  </div>
                  
                  {bidder.fileName && (
                    <p className="text-sm text-muted-foreground flex items-center gap-1 mb-2">
                      <FileSpreadsheet className="w-3 h-3" />
                      {bidder.fileName}
                    </p>
                  )}

                  {bidder.status === 'completed' && (
                    <div className="grid grid-cols-3 gap-4 mt-3">
                      <div>
                        <p className="text-xs text-muted-foreground">总报价</p>
                        <p className="font-semibold text-primary">{formatPrice(bidder.totalPrice)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">土建工程</p>
                        <p className="font-medium">{formatPrice(bidder.civilTotal)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">安装工程</p>
                        <p className="font-medium">{formatPrice(bidder.installTotal)}</p>
                      </div>
                    </div>
                  )}

                  {bidder.status === 'error' && bidder.errorMessage && (
                    <p className="text-sm text-red-600 mt-2">
                      {bidder.errorMessage}
                    </p>
                  )}
                </div>

                {/* 操作按钮 */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  {bidder.status === 'completed' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onView(bidder.id)}
                    >
                      <Eye className="w-4 h-4 mr-1" />
                      查看详情
                    </Button>
                  )}
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>确认删除</AlertDialogTitle>
                        <AlertDialogDescription>
                          确定要删除投标单位"{bidder.name}"的所有数据吗？此操作无法撤销。
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>取消</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => onDelete(bidder.id)}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          删除
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
