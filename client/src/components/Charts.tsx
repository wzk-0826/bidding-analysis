import { memo, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

// 优雅的配色方案
const COLORS = [
  'oklch(0.65 0.18 250)',  // 蓝色
  'oklch(0.55 0.15 200)',  // 青色
  'oklch(0.60 0.12 170)',  // 绿色
  'oklch(0.50 0.10 280)',  // 紫色
  'oklch(0.70 0.08 140)',  // 浅绿
  'oklch(0.58 0.16 30)',   // 橙色
  'oklch(0.55 0.14 350)',  // 粉色
  'oklch(0.62 0.12 80)',   // 黄色
];

interface PieChartData {
  name: string;
  value: number;
  ratio: number;
}

interface ProjectRatioPieChartProps {
  data: PieChartData[];
  title: string;
  minRatio?: number;
}

export const ProjectRatioPieChart = memo(function ProjectRatioPieChart({ data, title, minRatio = 1 }: ProjectRatioPieChartProps) {
  // 过滤小于阈值的数据，合并为"其他"
  const chartData = useMemo(() => {
    const filteredData = data.filter(d => d.ratio >= minRatio);
    const otherTotal = data.filter(d => d.ratio < minRatio).reduce((sum, d) => sum + d.value, 0);
    
    return otherTotal > 0
      ? [...filteredData, { name: '其他', value: otherTotal, ratio: 100 - filteredData.reduce((s, d) => s + d.ratio, 0) }]
      : filteredData;
  }, [data, minRatio]);

  const formatValue = (value: number) => {
    return value.toLocaleString('zh-CN', {
      style: 'currency',
      currency: 'CNY',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-popover border border-border rounded-lg shadow-lg p-3">
          <p className="font-medium mb-1">{data.name}</p>
          <p className="text-sm text-muted-foreground">
            金额: {formatValue(data.value)}
          </p>
          <p className="text-sm text-muted-foreground">
            占比: {data.ratio.toFixed(2)}%
          </p>
        </div>
      );
    }
    return null;
  };

  const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent, name }: any) => {
    if (percent < 0.05) return null;
    
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
      <text
        x={x}
        y={y}
        fill="white"
        textAnchor="middle"
        dominantBaseline="central"
        className="text-xs font-medium"
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={renderCustomizedLabel}
                outerRadius={80}
                innerRadius={40}
                fill="#8884d8"
                dataKey="value"
                paddingAngle={2}
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        {/* 图例 */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          {chartData.slice(0, 6).map((item, index) => (
            <div key={item.name} className="flex items-center gap-2 text-sm">
              <div
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: COLORS[index % COLORS.length] }}
              />
              <span className="truncate text-muted-foreground">{item.name}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
});

interface BidderComparisonBarChartProps {
  data: {
    name: string;
    totalPrice: number;
    civilTotal: number;
    installTotal: number;
  }[];
  title: string;
}

export const BidderComparisonBarChart = memo(function BidderComparisonBarChart({ data, title }: BidderComparisonBarChartProps) {
  const chartData = useMemo(() => data.map(d => ({
    name: d.name.length > 8 ? d.name.slice(0, 8) + '...' : d.name,
    fullName: d.name,
    总报价: d.totalPrice / 100,
    土建工程: d.civilTotal / 100,
    安装工程: d.installTotal / 100,
  })), [data]);

  const formatValue = (value: number) => {
    if (value >= 10000) {
      return `${(value / 10000).toFixed(0)}万`;
    }
    return value.toLocaleString();
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const item = chartData.find(d => d.name === label);
      return (
        <div className="bg-popover border border-border rounded-lg shadow-lg p-3">
          <p className="font-medium mb-2">{item?.fullName || label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}: ¥{entry.value.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12 }}
                angle={-45}
                textAnchor="end"
                height={60}
              />
              <YAxis
                tickFormatter={formatValue}
                tick={{ fontSize: 12 }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ paddingTop: 20 }} />
              <Bar dataKey="土建工程" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
              <Bar dataKey="安装工程" fill={COLORS[1]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
});

interface AbnormalPriceAlertProps {
  data: {
    workName: string;
    bidderId: number;
    bidderName: string;
    price: number;
    avgPrice: number;
    deviation: string;
    isHigh: boolean;
  }[];
}

export function AbnormalPriceAlert({ data }: AbnormalPriceAlertProps) {
  if (data.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">异常报价预警</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <p>未检测到异常报价</p>
            <p className="text-sm mt-1">所有报价均在合理范围内</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          异常报价预警
          <span className="text-xs font-normal text-muted-foreground">
            (偏差超过30%的项目)
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {data.slice(0, 20).map((item, index) => (
            <div
              key={index}
              className={`p-3 rounded-lg border ${
                item.isHigh
                  ? 'bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-900'
                  : 'bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-900'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{item.workName}</p>
                  <p className="text-xs text-muted-foreground">{item.bidderName}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className={`font-semibold ${item.isHigh ? 'text-red-600' : 'text-green-600'}`}>
                    {item.isHigh ? '+' : ''}{item.deviation}%
                  </p>
                  <p className="text-xs text-muted-foreground">
                    ¥{item.price.toLocaleString()} / 均价 ¥{item.avgPrice.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
