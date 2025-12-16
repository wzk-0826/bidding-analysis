import { useState, useCallback, useMemo } from 'react';
import { useAuth } from '@/_core/hooks/useAuth';
import { getLoginUrl } from '@/const';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { trpc } from '@/lib/trpc';
import { FileUpload } from '@/components/FileUpload';
import { BidderList } from '@/components/BidderList';
import { BidderDetail } from '@/components/BidderDetail';
import { ComparisonTable } from '@/components/ComparisonTable';
import { BidderComparisonBarChart } from '@/components/Charts';
import { AbnormalPriceList } from '@/components/AbnormalPriceList';
import { ExportButton } from '@/components/ExportButton';
import {
  BarChart3,
  Upload,
  Users,
  Building2,
  LogIn,
  TrendingUp,
  AlertTriangle,
  FileSpreadsheet,
} from 'lucide-react';

export default function Home() {
  const { user, loading, isAuthenticated } = useAuth();
  const [selectedBidderIds, setSelectedBidderIds] = useState<number[]>([]);
  const [viewingBidderId, setViewingBidderId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState('upload');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'civil' | 'install'>('all');
  const [abnormalThreshold, setAbnormalThreshold] = useState(30);

  const utils = trpc.useUtils();

  // 获取投标单位列表
  const { data: bidders = [], isLoading: biddersLoading } = trpc.bidder.list.useQuery(
    undefined,
    { 
      enabled: isAuthenticated,
      staleTime: 30000, // 30秒内不重新获取
      gcTime: 60000, // 60秒后清除缓存
    }
  );

  // 上传文件
  const uploadMutation = trpc.bidder.upload.useMutation({
    onSuccess: () => {
      utils.bidder.list.invalidate();
      toast.success('文件上传并解析成功');
    },
    onError: (error) => {
      toast.error(`上传失败: ${error.message}`);
    },
  });

  // 删除投标单位
  const deleteMutation = trpc.bidder.delete.useMutation({
    onSuccess: () => {
      utils.bidder.list.invalidate();
      toast.success('删除成功');
    },
    onError: (error) => {
      toast.error(`删除失败: ${error.message}`);
    },
  });

  // 稳定的查询参数
  const comparisonQueryParams = useMemo(() => ({
    bidderIds: selectedBidderIds,
    category: categoryFilter === 'all' ? undefined : categoryFilter
  }), [selectedBidderIds, categoryFilter]);

  // 获取对比数据
  const { data: comparisonData } = trpc.analysis.getComparisonTable.useQuery(
    comparisonQueryParams,
    { 
      enabled: selectedBidderIds.length >= 2,
      staleTime: 30000,
      gcTime: 60000,
    }
  );

  // 稳定的异常报价查询参数
  const abnormalQueryParams = useMemo(() => ({
    bidderIds: selectedBidderIds,
    threshold: 5
  }), [selectedBidderIds]);

  // 获取异常报价 - 使用较低阈值获取更多数据，前端根据用户设置的阈值过滤
  const { data: abnormalPrices = [] } = trpc.analysis.getAbnormalPrices.useQuery(
    abnormalQueryParams,
    { 
      enabled: selectedBidderIds.length >= 2,
      staleTime: 30000,
      gcTime: 60000,
    }
  );

  const handleUpload = useCallback(async (files: { fileName: string; bidderName: string; fileBase64: string }[]) => {
    for (const file of files) {
      await uploadMutation.mutateAsync(file);
    }
  }, [uploadMutation]);

  const handleDelete = useCallback((id: number) => {
    deleteMutation.mutate({ id });
    setSelectedBidderIds(prev => prev.filter(i => i !== id));
  }, [deleteMutation]);

  // 未登录状态
  if (!loading && !isAuthenticated) {
    return (
      <div className="min-h-screen gradient-bg">
        <div className="container py-12">
          {/* Hero Section */}
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 mb-6">
              <BarChart3 className="w-10 h-10 text-primary" />
            </div>
            <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              投标报价分析系统
            </h1>
            <p className="text-lg text-muted-foreground mb-8">
              专业的投标报价对比分析工具，支持多家投标单位数据导入、自动解析、可视化分析
            </p>
            <Button size="lg" asChild>
              <a href={getLoginUrl()}>
                <LogIn className="w-5 h-5 mr-2" />
                登录开始使用
              </a>
            </Button>
          </div>

          {/* Features */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            <Card className="card-shadow-md">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center mx-auto mb-4">
                  <Upload className="w-6 h-6 text-blue-500" />
                </div>
                <h3 className="font-semibold mb-2">批量上传</h3>
                <p className="text-sm text-muted-foreground">
                  支持同时上传多家投标单位的Excel报价文件
                </p>
              </CardContent>
            </Card>
            <Card className="card-shadow-md">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 rounded-xl bg-green-500/10 flex items-center justify-center mx-auto mb-4">
                  <TrendingUp className="w-6 h-6 text-green-500" />
                </div>
                <h3 className="font-semibold mb-2">智能分析</h3>
                <p className="text-sm text-muted-foreground">
                  自动解析数据结构，计算单元工程合价和项目占比
                </p>
              </CardContent>
            </Card>
            <Card className="card-shadow-md">
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle className="w-6 h-6 text-purple-500" />
                </div>
                <h3 className="font-semibold mb-2">异常预警</h3>
                <p className="text-sm text-muted-foreground">
                  自动检测异常报价，提供偏差分析和预警提示
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // 加载状态
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // 查看单个投标单位详情
  if (viewingBidderId) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container py-6">
          <BidderDetail
            bidderId={viewingBidderId}
            onBack={() => setViewingBidderId(null)}
          />
        </div>
      </div>
    );
  }

  // 已登录的主界面
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h1 className="font-semibold">投标报价分析系统</h1>
                <p className="text-xs text-muted-foreground">欢迎，{user?.name || '用户'}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-sm text-muted-foreground">
                已导入 <span className="font-semibold text-foreground">{bidders.length}</span> 家投标单位
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="upload" className="gap-2">
              <Upload className="w-4 h-4" />
              文件上传
            </TabsTrigger>
            <TabsTrigger value="list" className="gap-2">
              <Users className="w-4 h-4" />
              投标单位
              {bidders.length > 0 && (
                <span className="ml-1 px-1.5 py-0.5 text-xs bg-primary/10 text-primary rounded-full">
                  {bidders.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="compare" className="gap-2" disabled={selectedBidderIds.length < 2}>
              <BarChart3 className="w-4 h-4" />
              对比分析
              {selectedBidderIds.length >= 2 && (
                <span className="ml-1 px-1.5 py-0.5 text-xs bg-primary/10 text-primary rounded-full">
                  {selectedBidderIds.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* 文件上传 */}
          <TabsContent value="upload">
            <div className="max-w-3xl mx-auto">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-primary" />
                    上传投标报价文件
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <FileUpload
                    onUpload={handleUpload}
                    isUploading={uploadMutation.isPending}
                  />
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* 投标单位列表 */}
          <TabsContent value="list">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <BidderList
                  bidders={bidders}
                  selectedIds={selectedBidderIds}
                  onSelectChange={setSelectedBidderIds}
                  onDelete={handleDelete}
                  onView={setViewingBidderId}
                />
              </div>
              <div className="space-y-4">
                {/* 快速统计 */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">快速统计</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">已导入单位</span>
                      <span className="font-semibold">{bidders.length}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">解析成功</span>
                      <span className="font-semibold text-green-600">
                        {bidders.filter(b => b.status === 'completed').length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">解析失败</span>
                      <span className="font-semibold text-red-600">
                        {bidders.filter(b => b.status === 'error').length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">已选择对比</span>
                      <span className="font-semibold text-primary">{selectedBidderIds.length}</span>
                    </div>
                  </CardContent>
                </Card>

                {/* 操作提示 */}
                {selectedBidderIds.length >= 2 && (
                  <Card className="border-primary/20 bg-primary/5">
                    <CardContent className="p-4">
                      <p className="text-sm">
                        已选择 <span className="font-semibold">{selectedBidderIds.length}</span> 家投标单位
                      </p>
                      <Button
                        className="w-full mt-3"
                        onClick={() => setActiveTab('compare')}
                      >
                        <BarChart3 className="w-4 h-4 mr-2" />
                        开始对比分析
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>

          {/* 对比分析 */}
          <TabsContent value="compare">
            {selectedBidderIds.length < 2 ? (
              <Card>
                <CardContent className="p-12 text-center">
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                    <Building2 className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">请选择投标单位</h3>
                  <p className="text-muted-foreground text-sm mb-4">
                    在"投标单位"页面选择至少2个投标单位进行对比分析
                  </p>
                  <Button variant="outline" onClick={() => setActiveTab('list')}>
                    前往选择
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {/* 总价对比柱状图 */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <BidderComparisonBarChart
                    data={comparisonData?.bidders.map((b: { name: string; totalPrice: number | null; civilTotal: number | null; installTotal: number | null }) => ({
                      name: b.name,
                      totalPrice: b.totalPrice ?? 0,
                      civilTotal: b.civilTotal ?? 0,
                      installTotal: b.installTotal ?? 0,
                    })) || []}
                    title="投标单位报价对比"
                  />
                  <AbnormalPriceList
                    data={abnormalPrices}
                    bidders={comparisonData?.bidders.map((b: { id: number; name: string }) => ({ id: b.id, name: b.name })) || []}
                    threshold={abnormalThreshold}
                    onThresholdChange={setAbnormalThreshold}
                  />
                </div>

                {/* 导出按钮 */}
                {comparisonData && (
                  <div className="flex justify-end">
                    <ExportButton
                      data={comparisonData}
                      filename={`投标报价对比分析_${new Date().toISOString().split('T')[0]}`}
                      disabled={!comparisonData}
                    />
                  </div>
                )}

                {/* 详细对比表格 */}
                {comparisonData && (
                  <ComparisonTable
                    data={comparisonData}
                    categoryFilter={categoryFilter}
                    onCategoryChange={setCategoryFilter}
                  />
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
