import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Search, TrendingUp, TrendingDown, AlertTriangle, Filter, Settings2 } from 'lucide-react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';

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
  threshold: number;
  onThresholdChange: (threshold: number) => void;
}

export function AbnormalPriceList({ data, bidders, threshold, onThresholdChange }: AbnormalPriceListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [bidderFilter, setBidderFilter] = useState<string>('all');
  const [deviationFilter, setDeviationFilter] = useState<string>('all');
  const [showSettings, setShowSettings] = useState(false);
  const [tempThreshold, setTempThreshold] = useState(threshold);

  // 根据当前阈值重新过滤数据
  const filteredByThreshold = useMemo(() => {
    return data.filter(item => {
      const deviationValue = Math.abs(parseFloat(item.deviation));
      return deviationValue >= threshold;
    });
  }, [data, threshold]);

  const filteredData = useMemo(() => {
    return filteredByThreshold.filter(item => {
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
  }, [filteredByThreshold, searchTerm, bidderFilter, deviationFilter]);

  // 统计信息
  const stats = useMemo(() => {
    const highCount = filteredByThreshold.filter(d => d.isHigh).length;
    const lowCount = filteredByThreshold.filter(d => !d.isHigh).length;
    return { total: filteredByThreshold.length, highCount, lowCount };
  }, [filteredByThreshold]);

  const handleApplyThreshold = () => {
    onThresholdChange(tempThreshold);
    setShowSettings(false);
  };

  if (filteredByThreshold.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-yellow-500" />
              异常报价预警
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSettings(!showSettings)}
              className="h-8"
            >
              <Settings2 className="w-4 h-4 mr-1" />
              阈值: {threshold}%
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Collapsible open={showSettings} onOpenChange={setShowSettings}>
            <CollapsibleContent className="mb-4">
              <div className="p-4 bg-muted/50 rounded-lg space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">预警阈值设置</Label>
                  <p className="text-xs text-muted-foreground">
                    当报价偏差超过此百分比时，将被标记为异常
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <Slider
                    value={[tempThreshold]}
                    onValueChange={([value]) => setTempThreshold(value)}
                    min={5}
                    max={100}
                    step={5}
                    className="flex-1"
                  />
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      value={tempThreshold}
                      onChange={(e) => setTempThreshold(Math.max(5, Math.min(100, parseInt(e.target.value) || 5)))}
                      className="w-20 h-8"
                      min={5}
                      max={100}
                    />
                    <span className="text-sm text-muted-foreground">%</span>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => setShowSettings(false)}>
                    取消
                  </Button>
                  <Button size="sm" onClick={handleApplyThreshold}>
                    应用
                  </Button>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>
          
          <div className="text-center py-8 text-muted-foreground">
            <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/20 flex items-center justify-center mx-auto mb-3">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
            <p className="font-medium">未检测到异常报价</p>
            <p className="text-sm mt-1">所有报价均在合理范围内（偏差小于{threshold}%）</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
            异常报价预警
          </CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className="text-xs">
              共 {stats.total} 项
            </Badge>
            <Badge variant="destructive" className="text-xs bg-red-100 text-red-700 hover:bg-red-100">
              偏高 {stats.highCount}
            </Badge>
            <Badge variant="default" className="text-xs bg-green-100 text-green-700 hover:bg-green-100">
              偏低 {stats.lowCount}
            </Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowSettings(!showSettings)}
              className="h-7 px-2"
            >
              <Settings2 className="w-4 h-4 mr-1" />
              阈值: {threshold}%
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 阈值设置面板 */}
        <Collapsible open={showSettings} onOpenChange={setShowSettings}>
          <CollapsibleContent>
            <div className="p-4 bg-muted/50 rounded-lg space-y-4 mb-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">预警阈值设置</Label>
                <p className="text-xs text-muted-foreground">
                  当报价偏差超过此百分比时，将被标记为异常
                </p>
              </div>
              <div className="flex items-center gap-4">
                <Slider
                  value={[tempThreshold]}
                  onValueChange={([value]) => setTempThreshold(value)}
                  min={5}
                  max={100}
                  step={5}
                  className="flex-1"
                />
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={tempThreshold}
                    onChange={(e) => setTempThreshold(Math.max(5, Math.min(100, parseInt(e.target.value) || 5)))}
                    className="w-20 h-8"
                    min={5}
                    max={100}
                  />
                  <span className="text-sm text-muted-foreground">%</span>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => { setTempThreshold(threshold); setShowSettings(false); }}>
                  取消
                </Button>
                <Button size="sm" onClick={handleApplyThreshold}>
                  应用
                </Button>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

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
            显示 {filteredData.length} / {filteredByThreshold.length} 项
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
