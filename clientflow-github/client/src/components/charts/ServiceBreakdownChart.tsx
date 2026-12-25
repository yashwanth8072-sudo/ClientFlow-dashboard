import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../lib/theme';
import { PROJECT_STATUS_META } from '../../lib/format';
import type { ProjectStatus } from '../../types';

export function EnquiriesCompletedAreaChart({
  data,
  height = 240,
}: {
  data: Array<{ month: string; enquiries: number; completed: number; started: number }>;
  height?: number;
}) {
  const { resolved } = useTheme();
  const isDark = resolved === 'dark';
  const line1 = isDark ? '#22C55E' : '#16A34A';
  const line2 = isDark ? '#F6F6F6' : '#181818';

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 10, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="enqAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={line1} stopOpacity={0.26} />
              <stop offset="95%" stopColor={line1} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 4"
            vertical={false}
            stroke={isDark ? '#282828' : '#E5E5E5'}
          />
          <XAxis
            dataKey="month"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11.5, fill: isDark ? '#8C8C8C' : '#707070' }}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11.5, fill: isDark ? '#8C8C8C' : '#707070' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: isDark ? '#171717' : '#FFFFFF',
              borderColor: isDark ? '#282828' : '#EAEAEA',
              borderRadius: '14px',
              fontSize: '12.5px',
              color: isDark ? '#F5F5F5' : '#141414',
            }}
          />
          <Area
            type="monotone"
            dataKey="enquiries"
            name="Enquiries"
            stroke={line1}
            strokeWidth={2.4}
            fill="url(#enqAreaGrad)"
          />
          <Area
            type="monotone"
            dataKey="completed"
            name="Completed Projects"
            stroke={line2}
            strokeWidth={2.2}
            fill="transparent"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusBreakdownChart({
  data,
  height = 220,
}: {
  data: Array<{ status: ProjectStatus; count: number }>;
  height?: number;
}) {
  const { resolved } = useTheme();
  const isDark = resolved === 'dark';

  const statusColors: Record<ProjectStatus, string> = {
    PLANNING: '#0EA5E9',
    IN_PROGRESS: '#F59E0B',
    UNDER_REVIEW: '#8B5CF6',
    COMPLETED: '#16A34A',
    ON_HOLD: '#9CA3AF',
  };

  const chartData = data.map((d) => ({
    ...d,
    label: PROJECT_STATUS_META[d.status].label,
    fill: statusColors[d.status],
  }));

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 10, right: 8, left: -24, bottom: 0 }}
          barCategoryGap="28%"
        >
          <CartesianGrid
            strokeDasharray="3 4"
            vertical={false}
            stroke={isDark ? '#282828' : '#E5E5E5'}
          />
          <XAxis
            dataKey="label"
            interval={0}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 10.5, fill: isDark ? '#8C8C8C' : '#707070' }}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: isDark ? '#8C8C8C' : '#707070' }}
          />
          <Tooltip
            cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)' }}
            contentStyle={{
              backgroundColor: isDark ? '#171717' : '#FFFFFF',
              borderColor: isDark ? '#282828' : '#EAEAEA',
              borderRadius: '14px',
              fontSize: '12.5px',
              color: isDark ? '#F5F5F5' : '#141414',
            }}
          />
          <Bar dataKey="count" name="Projects" radius={[8, 8, 8, 8]}>
            {chartData.map((entry) => (
              <Cell key={entry.status} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
