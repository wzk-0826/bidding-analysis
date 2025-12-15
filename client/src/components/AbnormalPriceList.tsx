import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Search, TrendingUp, TrendingDown, AlertTriangle, Filter } from 'lucide-react';

interface AbnormalPrice {
  workName: string;
  bidderId: number;
  bidderName: string;
  price: number;
  avgPrice: number;
  deviation: string;
  isHigh: boolean;
}

interface AbnormalPriceListProps {
  data: AbnormalPrice[];
  bidders: { id: number; name: string }[];
}

export function AbnormalPriceList({ data, bidders }: AbnormalPriceListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [bidderFilter, setBidderFilter] = useState<string>('all');
  const [deviationFilter, setDeviationFilter] = useState<string>('all');

  const filteredData = useMemo(() => {
    return data.filter(item => {
      // 搜索过滤
      if (searchTerm && !item.workName.toLowerCase().includes(searchTerm.toLowerCase())) {
        return false;
      }
      
      // 投标单位过滤
      if (bidderFilter !== 'all' && item.bidderId !== parseInt(bidderFilter)) {
        return false;
      }
      
      // 偏差类型过滤
      if (deviationFilter === 'high' && !item.isHigh) {
        return false;
      }
      if (deviationFilter === 'low' && item.isHigh) {
        return false;
      }
      
      return true;
    });
  }, [data, searchTerm, bidderFilter, deviationFilter]);

  // 统计信息
  const stats = useMemo(() => {
    const highCount = data.filter(d => d.isHigh).length;
    const lowCount = data.filter(d => !d.isHigh).length;
    return { total: data.length, highCount, lowCount };
  }, [data]);

  if (data.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
            异常报价预警
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/20 flex items-center justify-center mx-auto mb-3">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
            <p className="font-medium">未检测到异常报价</p>
            <p className="text-sm mt-1">所有报价均在合理范围内（偏差小于30%）</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
            异常报价预警
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              共 {stats.total} 项
            </Badge>
            <Badge variant="destructive" className="text-xs bg-red-100 text-red-700 hover:bg-red-100">
              偏高 {stats.highCount}
            </Badge>
            <Badge variant="default" className="text-xs bg-green-100 text-green-700 hover:bg-green-100">
              偏低 {stats.lowCount}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 搜索和过滤 */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="搜索单元工程名称..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={bidderFilter} onValueChange={setBidderFilter}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="投标单位" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部单位</SelectItem>
              {bidders.map(bidder => (
                <SelectItem key={bidder.id} value={bidder.id.toString()}>
                  {bidder.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={deviationFilter} onValueChange={setDeviationFilter}>
            <SelectTrigger className="w-full sm:w-32">
              <SelectValue placeholder="偏差类型" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部</SelectItem>
              <SelectItem value="high">偏高</SelectItem>
              <SelectItem value="low">偏低</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* 过滤结果提示 */}
        {(searchTerm || bidderFilter !== 'all' || deviationFilter !== 'all') && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Filter className="w-4 h-4" />
            显示 {filteredData.length} / {data.length} 项
          </div>
        )}

        {/* 异常列表 */}
        <div className="space-y-2 max-h-[500px] overflow-y-auto">
          {filteredData.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>没有符合条件的异常项</p>
            </div>
          ) : (
            filteredData.map((item, index) => (
              <div
                key={`${item.bidderId}-${item.workName}-${index}`}
                className={`p-3 rounded-lg border transition-colors ${
                  item.isHigh
                    ? 'bg-red-50 border-red-200 hover:bg-red-100 dark:bg-red-950/20 dark:border-red-900 dark:hover:bg-red-950/30'
                    : 'bg-green-50 border-green-200 hover:bg-green-100 dark:bg-green-950/20 dark:border-green-900 dark:hover:bg-green-950/30'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {item.isHigh ? (
                        <TrendingUp className="w-4 h-4 text-red-500 flex-shrink-0" />
                      ) : (
                        <TrendingDown className="w-4 h-4 text-green-500 flex-shrink-0" />
                      )}
                      <p className="font-medium text-sm truncate">{item.workName}</p>
                    </div>
                    <p className="text-xs text-muted-foreground ml-6">{item.bidderName}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className={`font-bold text-lg ${item.isHigh ? 'text-red-600' : 'text-green-600'}`}>
                      {item.isHigh ? '+' : ''}{item.deviation}%
                    </p>
                    <div className="text-xs text-muted-foreground space-y-0.5">
                      <p>报价: ¥{item.price.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</p>
                      <p>均价: ¥{item.avgPrice.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
