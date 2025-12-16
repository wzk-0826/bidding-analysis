import { useState, useRef, useEffect } from 'react';
import { ArrowLeft, Building2, FileSpreadsheet, AlertTriangle, ChevronDown, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { trpc } from '@/lib/trpc';
import { ProjectRatioPieChart } from './Charts';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

interface BidderDetailProps {
  bidderId: number;
  onBack: () => void;
}

function formatPrice(price: number | null | undefined): string {
  if (price === null || price === undefined) return '-';
  return (price / 100).toLocaleString('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2,
  });
}

export function BidderDetail({ bidderId, onBack }: BidderDetailProps) {
  const [selectedWorkId, setSelectedWorkId] = useState<number | null>(null);
  const [selectedWorkName, setSelectedWorkName] = useState<string>('');
  const [expandedProjects, setExpandedProjects] = useState<Set<number>>(new Set());
  const [chartPosition, setChartPosition] = useState<{ top: number } | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: bidder, isLoading } = trpc.bidder.getById.useQuery({ id: bidderId });
  const { data: ratios } = trpc.analysis.getProjectRatios.useQuery(
    { unitWorkId: selectedWorkId! },
    { enabled: !!selectedWorkId }
  );

  const toggleProject = (projectId: number) => {
    setExpandedProjects(prev => {
      const next = new Set(prev);
      if (next.has(projectId)) {
        next.delete(projectId);
      } else {
        next.add(projectId);
      }
      return next;
    });
  };

  const handleShowRatio = (workId: number, workName: string, event: React.MouseEvent) => {
    event.stopPropagation();
    const button = event.currentTarget as HTMLElement;
    const buttonRect = button.getBoundingClientRect();
    const containerRect = containerRef.current?.getBoundingClientRect();
    
    if (containerRect) {
      // 计算相对于容器的位置
      const relativeTop = buttonRect.top - containerRect.top + containerRef.current!.scrollTop;
      setChartPosition({ top: relativeTop - 50 }); // 稍微向上偏移
    }
    
    setSelectedWorkId(workId);
    setSelectedWorkName(workName);
  };

  const closeChart = () => {
    setSelectedWorkId(null);
    setSelectedWorkName('');
    setChartPosition(null);
  };

  if (isLoading || !bidder) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const civilProjects = bidder.projects.filter(p => p.category === 'civil');
  const installProjects = bidder.projects.filter(p => p.category === 'install');

  const renderProjectList = (projects: typeof bidder.projects, works: typeof bidder.works) => (
    <div className="space-y-2">
      {projects.map(project => {
        const projectWorks = works.filter(w => w.unitProjectId === project.id);
        const isExpanded = expandedProjects.has(project.id);

        return (
          <Collapsible key={project.id} open={isExpanded} onOpenChange={() => toggleProject(project.id)}>
            <Card>
              <CollapsibleTrigger className="w-full">
                <CardHeader className="py-3 px-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      )}
                      <span className="font-medium">{project.name}</span>
                      <Badge variant="outline" className="text-xs">
                        {project.sheetType === 'division' ? '分部分项' : '技术措施'}
                      </Badge>
                    </div>
                    <span className="font-semibold text-primary">
                      {formatPrice(project.totalPrice)}
                    </span>
                  </div>
                </CardHeader>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <CardContent className="pt-0 pb-4">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>单元工程名称</TableHead>
                        <TableHead className="text-right">原始合价</TableHead>
                        <TableHead className="text-right">计算合价</TableHead>
                        <TableHead className="text-right">操作</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {projectWorks.map(work => (
                        <TableRow key={work.id} className={selectedWorkId === work.id ? 'bg-primary/5' : ''}>
                          <TableCell className="font-medium">{work.name}</TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatPrice(work.originalTotal)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatPrice(work.calculatedTotal)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant={selectedWorkId === work.id ? "default" : "ghost"}
                              size="sm"
                              onClick={(e) => handleShowRatio(work.id, work.name, e)}
                            >
                              查看占比
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </CollapsibleContent>
            </Card>
          </Collapsible>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-6" ref={containerRef}>
      {/* 返回按钮和标题 */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary" />
            {bidder.name}
          </h2>
          {bidder.fileName && (
            <p className="text-sm text-muted-foreground flex items-center gap-1">
              <FileSpreadsheet className="w-3 h-3" />
              {bidder.fileName}
            </p>
          )}
        </div>
      </div>

      {/* 概览卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground mb-1">总报价</p>
            <p className="text-2xl font-bold text-primary">{formatPrice(bidder.totalPrice)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground mb-1">土建工程</p>
            <p className="text-xl font-semibold">{formatPrice(bidder.civilTotal)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground mb-1">安装工程</p>
            <p className="text-xl font-semibold">{formatPrice(bidder.installTotal)}</p>
          </CardContent>
        </Card>
      </div>

      {/* 验证错误提示 */}
      {bidder.errors && bidder.errors.length > 0 && (
        <Card className="border-yellow-200 bg-yellow-50 dark:border-yellow-900 dark:bg-yellow-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 text-yellow-700 dark:text-yellow-500">
              <AlertTriangle className="w-4 h-4" />
              数据验证警告 ({bidder.errors.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {bidder.errors.map((error, index) => (
                <div key={index} className="text-sm p-2 bg-white/50 dark:bg-black/20 rounded">
                  <p className="font-medium">{error.errorMessage}</p>
                  {error.sheetName && (
                    <p className="text-xs text-muted-foreground">
                      工作表: {error.sheetName} {error.rowNumber && `| 行: ${error.rowNumber}`}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 工程详情 - 相对定位容器 */}
      <div className="relative">
        <Tabs defaultValue="civil">
          <TabsList className="mb-4">
            <TabsTrigger value="civil">土建工程 ({civilProjects.length})</TabsTrigger>
            <TabsTrigger value="install">安装工程 ({installProjects.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="civil">
            {renderProjectList(civilProjects, bidder.works)}
          </TabsContent>
          <TabsContent value="install">
            {renderProjectList(installProjects, bidder.works)}
          </TabsContent>
        </Tabs>

        {/* 就近跟随的饼图 - 浮动显示 */}
        {selectedWorkId && ratios && chartPosition && (
          <div
            ref={chartRef}
            className="absolute right-0 z-20 w-96 animate-in fade-in slide-in-from-right-4 duration-200"
            style={{ top: `${Math.max(0, chartPosition.top)}px` }}
          >
            <Card className="shadow-lg border-primary/20">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-medium">
                  {selectedWorkName} - 项目占比
                </CardTitle>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={closeChart}>
                  <X className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent className="pt-0">
                <ProjectRatioPieChart
                  data={ratios}
                  title=""
                  minRatio={1}
                />
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
