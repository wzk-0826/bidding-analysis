import { useState, useMemo, Fragment } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronDown, ChevronRight, Building2, TrendingUp, TrendingDown, Calculator } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface ComparisonData {
  bidders: {
    id: number;
    name: string;
    totalPrice: number | null;
    civilTotal: number | null;
    installTotal: number | null;
  }[];
  projects: {
    sheetCode: string;
    name: string;
    category: 'civil' | 'install';
    sheetType: 'division' | 'measure';
    bidderPrices: Record<number, number>;
    works: {
      name: string;
      bidderPrices: Record<number, number>;
    }[];
  }[];
}

interface ComparisonTableProps {
  data: ComparisonData;
  categoryFilter: 'all' | 'civil' | 'install';
  onCategoryChange: (category: 'all' | 'civil' | 'install') => void;
}

function formatPrice(price: number | null | undefined): string {
  if (price === null || price === undefined) return '-';
  return (price / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// 计算统计指标
function calculateStatistics(prices: number[]): {
  average: number;
  trimmedAverage: number; // 去掉最高最低后的平均值
  median: number;
  variance: number;
  validCount: number;
} | null {
  // 过滤掉0和无效值
  const validPrices = prices.filter(p => p > 0);
  if (validPrices.length === 0) return null;

  const n = validPrices.length;
  
  // 一般平均值
  const average = validPrices.reduce((a, b) => a + b, 0) / n;
  
  // 去掉最高最低后的平均值
  let trimmedAverage = average;
  if (n >= 3) {
    const sorted = [...validPrices].sort((a, b) => a - b);
    const trimmed = sorted.slice(1, -1); // 去掉第一个（最低）和最后一个（最高）
    trimmedAverage = trimmed.reduce((a, b) => a + b, 0) / trimmed.length;
  }
  
  // 中位数
  const sortedPrices = [...validPrices].sort((a, b) => a - b);
  const median = n % 2 === 0
    ? (sortedPrices[n / 2 - 1] + sortedPrices[n / 2]) / 2
    : sortedPrices[Math.floor(n / 2)];
  
  // 方差
  const variance = validPrices.reduce((sum, p) => sum + Math.pow(p - average, 2), 0) / n;
  
  return { average, trimmedAverage, median, variance, validCount: n };
}

function getPriceDeviation(price: number, prices: number[], threshold: number): { deviation: number; isHigh: boolean; isAbnormal: boolean } | null {
  const validPrices = prices.filter(p => p > 0);
  if (validPrices.length < 2) return null;
  const avg = validPrices.reduce((a, b) => a + b, 0) / validPrices.length;
  if (avg === 0) return null;
  const deviation = ((price - avg) / avg) * 100;
  return { deviation, isHigh: deviation > 0, isAbnormal: Math.abs(deviation) > threshold };
}

// 统计指标显示组件
function StatisticsDisplay({ prices, label }: { prices: number[]; label?: string }) {
  const stats = useMemo(() => calculateStatistics(prices), [prices]);
  
  if (!stats) return null;
  
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="inline-flex items-center gap-1 cursor-help">
          <Calculator className="w-3 h-3 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">统计</span>
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="w-64 p-3">
        <div className="space-y-2 text-sm">
          {label && <p className="font-medium border-b pb-1">{label}</p>}
          <div className="grid grid-cols-2 gap-2">
            <span className="text-muted-foreground">有效报价数:</span>
            <span className="text-right font-medium">{stats.validCount}</span>
            
            <span className="text-muted-foreground">平均值:</span>
            <span className="text-right font-medium">{formatPrice(stats.average)}</span>
            
            <span className="text-muted-foreground">去极值平均:</span>
            <span className="text-right font-medium">{formatPrice(stats.trimmedAverage)}</span>
            
            <span className="text-muted-foreground">中位数:</span>
            <span className="text-right font-medium">{formatPrice(stats.median)}</span>
            
            <span className="text-muted-foreground">方差:</span>
            <span className="text-right font-medium">{(stats.variance / 10000).toFixed(2)}</span>
          </div>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

// 统计行组件
function StatisticsRow({ bidders, prices, threshold }: { 
  bidders: ComparisonData['bidders']; 
  prices: Record<number, number>;
  threshold: number;
}) {
  const allPrices = Object.values(prices);
  const stats = useMemo(() => calculateStatistics(allPrices), [allPrices]);
  
  if (!stats) return null;
  
  return (
    <>
      <TableRow className="bg-blue-50/50 dark:bg-blue-950/20">
        <TableCell className="sticky left-0 bg-blue-50/50 dark:bg-blue-950/20 z-10 text-xs font-medium text-blue-700 dark:text-blue-300">
          平均值
        </TableCell>
        {bidders.map(bidder => (
          <TableCell key={bidder.id} className="text-right text-xs text-blue-600 dark:text-blue-400">
            {formatPrice(stats.average)}
          </TableCell>
        ))}
      </TableRow>
      <TableRow className="bg-green-50/50 dark:bg-green-950/20">
        <TableCell className="sticky left-0 bg-green-50/50 dark:bg-green-950/20 z-10 text-xs font-medium text-green-700 dark:text-green-300">
          去极值平均
        </TableCell>
        {bidders.map(bidder => (
          <TableCell key={bidder.id} className="text-right text-xs text-green-600 dark:text-green-400">
            {formatPrice(stats.trimmedAverage)}
          </TableCell>
        ))}
      </TableRow>
      <TableRow className="bg-purple-50/50 dark:bg-purple-950/20">
        <TableCell className="sticky left-0 bg-purple-50/50 dark:bg-purple-950/20 z-10 text-xs font-medium text-purple-700 dark:text-purple-300">
          中位数
        </TableCell>
        {bidders.map(bidder => (
          <TableCell key={bidder.id} className="text-right text-xs text-purple-600 dark:text-purple-400">
            {formatPrice(stats.median)}
          </TableCell>
        ))}
      </TableRow>
      <TableRow className="bg-orange-50/50 dark:bg-orange-950/20">
        <TableCell className="sticky left-0 bg-orange-50/50 dark:bg-orange-950/20 z-10 text-xs font-medium text-orange-700 dark:text-orange-300">
          方差
        </TableCell>
        {bidders.map(bidder => (
          <TableCell key={bidder.id} className="text-right text-xs text-orange-600 dark:text-orange-400">
            {(stats.variance / 10000).toFixed(2)}
          </TableCell>
        ))}
      </TableRow>
    </>
  );
}

export function ComparisonTable({ data, categoryFilter, onCategoryChange }: ComparisonTableProps) {
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const [showStatistics, setShowStatistics] = useState(true);

  const toggleProject = (key: string) => {
    setExpandedProjects(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const filteredProjects = data.projects.filter(p => 
    categoryFilter === 'all' || p.category === categoryFilter
  );

  if (data.bidders.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2">请选择投标单位</h3>
          <p className="text-muted-foreground text-sm">
            在左侧列表中选择至少2个投标单位进行对比分析
          </p>
        </CardContent>
      </Card>
    );
  }

  // 计算总价统计
  const totalPrices = data.bidders.map(b => b.totalPrice || 0);
  const civilPrices = data.bidders.map(b => b.civilTotal || 0);
  const installPrices = data.bidders.map(b => b.installTotal || 0);

  return (
    <div className="space-y-4">
      {/* 过滤器和统计开关 */}
      <div className="flex items-center gap-4 flex-wrap">
        <Select value={categoryFilter} onValueChange={(v) => onCategoryChange(v as any)}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="工程分类" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部工程</SelectItem>
            <SelectItem value="civil">土建工程</SelectItem>
            <SelectItem value="install">安装工程</SelectItem>
          </SelectContent>
        </Select>
        
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={showStatistics}
            onChange={(e) => setShowStatistics(e.target.checked)}
            className="rounded border-gray-300"
          />
          显示统计指标
        </label>
      </div>

      {/* 总价对比 */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">总价对比</CardTitle>
            {showStatistics && <StatisticsDisplay prices={totalPrices} label="总报价统计" />}
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-32">项目</TableHead>
                {data.bidders.map(bidder => (
                  <TableHead key={bidder.id} className="text-right">
                    {bidder.name}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">总报价</TableCell>
                {data.bidders.map(bidder => (
                  <TableCell key={bidder.id} className="text-right font-semibold text-primary">
                    {formatPrice(bidder.totalPrice)}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">土建工程</TableCell>
                {data.bidders.map(bidder => (
                  <TableCell key={bidder.id} className="text-right">
                    {formatPrice(bidder.civilTotal)}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">安装工程</TableCell>
                {data.bidders.map(bidder => (
                  <TableCell key={bidder.id} className="text-right">
                    {formatPrice(bidder.installTotal)}
                  </TableCell>
                ))}
              </TableRow>
              {showStatistics && (
                <>
                  <TableRow className="bg-muted/30">
                    <TableCell colSpan={data.bidders.length + 1} className="py-1">
                      <span className="text-xs font-medium text-muted-foreground">统计指标</span>
                    </TableCell>
                  </TableRow>
                  <TableRow className="bg-blue-50/50 dark:bg-blue-950/20">
                    <TableCell className="text-xs font-medium text-blue-700 dark:text-blue-300">平均值</TableCell>
                    {data.bidders.map((_, i) => {
                      const stats = calculateStatistics(totalPrices);
                      return (
                        <TableCell key={i} className="text-right text-xs text-blue-600 dark:text-blue-400">
                          {stats ? formatPrice(stats.average) : '-'}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                  <TableRow className="bg-green-50/50 dark:bg-green-950/20">
                    <TableCell className="text-xs font-medium text-green-700 dark:text-green-300">去极值平均</TableCell>
                    {data.bidders.map((_, i) => {
                      const stats = calculateStatistics(totalPrices);
                      return (
                        <TableCell key={i} className="text-right text-xs text-green-600 dark:text-green-400">
                          {stats ? formatPrice(stats.trimmedAverage) : '-'}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                  <TableRow className="bg-purple-50/50 dark:bg-purple-950/20">
                    <TableCell className="text-xs font-medium text-purple-700 dark:text-purple-300">中位数</TableCell>
                    {data.bidders.map((_, i) => {
                      const stats = calculateStatistics(totalPrices);
                      return (
                        <TableCell key={i} className="text-right text-xs text-purple-600 dark:text-purple-400">
                          {stats ? formatPrice(stats.median) : '-'}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                </>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 详细对比 */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">单位工程详细对比</CardTitle>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>点击行展开查看单元工程</span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-64 sticky left-0 bg-background z-10">单位工程 / 单元工程</TableHead>
                  {data.bidders.map(bidder => (
                    <TableHead key={bidder.id} className="text-right min-w-32">
                      {bidder.name}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProjects.map(project => {
                  const projectKey = `${project.sheetCode}-${project.sheetType}`;
                  const isExpanded = expandedProjects.has(projectKey);
                  const projectPrices = Object.values(project.bidderPrices);

                  return (
                    <Fragment key={projectKey}>
                      <TableRow
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => toggleProject(projectKey)}
                      >
                        <TableCell className="sticky left-0 bg-background z-10">
                          <div className="flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-muted-foreground" />
                            )}
                            <span className="font-medium">{project.name}</span>
                            <Badge variant="outline" className="text-xs">
                              {project.category === 'civil' ? '土建' : '安装'}
                            </Badge>
                            <Badge variant="secondary" className="text-xs">
                              {project.sheetType === 'division' ? '分部分项' : '技术措施'}
                            </Badge>
                            {showStatistics && <StatisticsDisplay prices={projectPrices} label={project.name} />}
                          </div>
                        </TableCell>
                        {data.bidders.map(bidder => {
                          const price = project.bidderPrices[bidder.id];
                          const deviation = price ? getPriceDeviation(price, projectPrices, 20) : null;
                          
                          return (
                            <TableCell key={bidder.id} className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <span className="font-medium">{formatPrice(price)}</span>
                                {deviation && deviation.isAbnormal && (
                                  deviation.isHigh ? (
                                    <TrendingUp className="w-4 h-4 text-red-500" />
                                  ) : (
                                    <TrendingDown className="w-4 h-4 text-green-500" />
                                  )
                                )}
                              </div>
                            </TableCell>
                          );
                        })}
                      </TableRow>
                      
                      {/* 展开的单元工程 */}
                      {isExpanded && project.works.map(work => {
                        const workPrices = Object.values(work.bidderPrices);
                        
                        return (
                          <TableRow key={`${projectKey}-${work.name}`} className="bg-muted/20">
                            <TableCell className="sticky left-0 bg-muted/20 z-10 pl-10">
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-muted-foreground">{work.name}</span>
                                {showStatistics && <StatisticsDisplay prices={workPrices} label={work.name} />}
                              </div>
                            </TableCell>
                            {data.bidders.map(bidder => {
                              const price = work.bidderPrices[bidder.id];
                              const deviation = price ? getPriceDeviation(price, workPrices, 30) : null;
                              
                              return (
                                <TableCell key={bidder.id} className="text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <span className="text-sm">{formatPrice(price)}</span>
                                    {deviation && deviation.isAbnormal && (
                                      <span className={`text-xs ${deviation.isHigh ? 'text-red-500' : 'text-green-500'}`}>
                                        ({deviation.deviation > 0 ? '+' : ''}{deviation.deviation.toFixed(0)}%)
                                      </span>
                                    )}
                                  </div>
                                </TableCell>
                              );
                            })}
                          </TableRow>
                        );
                      })}
                      
                      {/* 展开时显示统计行 */}
                      {isExpanded && showStatistics && (
                        <StatisticsRow 
                          bidders={data.bidders} 
                          prices={project.bidderPrices}
                          threshold={30}
                        />
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
