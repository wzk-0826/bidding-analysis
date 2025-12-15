import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronDown, ChevronRight, Building2, TrendingUp, TrendingDown } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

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

function getPriceDeviation(price: number, prices: number[]): { deviation: number; isHigh: boolean } | null {
  if (prices.length < 2) return null;
  const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
  if (avg === 0) return null;
  const deviation = ((price - avg) / avg) * 100;
  return { deviation, isHigh: deviation > 0 };
}

export function ComparisonTable({ data, categoryFilter, onCategoryChange }: ComparisonTableProps) {
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());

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

  return (
    <div className="space-y-4">
      {/* 过滤器 */}
      <div className="flex items-center gap-4">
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
      </div>

      {/* 总价对比 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">总价对比</CardTitle>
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
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 详细对比 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">单位工程详细对比</CardTitle>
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
                    <>
                      <TableRow
                        key={projectKey}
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
                          </div>
                        </TableCell>
                        {data.bidders.map(bidder => {
                          const price = project.bidderPrices[bidder.id];
                          const deviation = price ? getPriceDeviation(price, projectPrices) : null;
                          
                          return (
                            <TableCell key={bidder.id} className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <span className="font-medium">{formatPrice(price)}</span>
                                {deviation && Math.abs(deviation.deviation) > 20 && (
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
                              <span className="text-sm text-muted-foreground">{work.name}</span>
                            </TableCell>
                            {data.bidders.map(bidder => {
                              const price = work.bidderPrices[bidder.id];
                              const deviation = price ? getPriceDeviation(price, workPrices) : null;
                              
                              return (
                                <TableCell key={bidder.id} className="text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <span className="text-sm">{formatPrice(price)}</span>
                                    {deviation && Math.abs(deviation.deviation) > 30 && (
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
                    </>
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
