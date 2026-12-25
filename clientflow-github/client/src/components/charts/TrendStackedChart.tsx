import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../lib/theme';

interface Point {
  month: string;
  enquiries: number;
  projects: number;
  completed?: number;
}

/**
 * Recharts stacked pill-bar chart faithfully matching Finexy's "Profit and Loss" signature:
 * - Bottom bar: solid inverse charcoal (black in light, off-white in dark)
 * - Top bar: 45° diagonal emerald-green hatch pattern harmonized with the green hero card
 */
export function TrendStackedChart({
  data,
  height = 206,
}: {
  data: Point[];
  height?: number;
}) {
  const { resolved } = useTheme();
  const isDark = resolved === 'dark';
  const inverseColor = isDark ? '#F6F6F6' : '#181818';
  const gridColor = isDark ? '#2E2E2E' : '#E2E2E2';
  const tickColor = isDark ? '#8C8C8C' : '#7A7A7A';
  const brandColor = isDark ? '#22C55E' : '#16A34A';

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 6, left: -24, bottom: 0 }}
          barCategoryGap="24%"
        >
          <defs>
            <pattern
              id="emeraldHatch"
              width="7"
              height="7"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="7" height="7" fill={brandColor} />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="7"
                stroke="rgba(255,255,255,0.42)"
                strokeWidth="2.4"
              />
            </pattern>
          </defs>
          <CartesianGrid
            strokeDasharray="3 4"
            vertical={false}
            stroke={gridColor}
          />
          <XAxis
            dataKey="month"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: tickColor }}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: tickColor }}
          />
          <Tooltip
            cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)', radius: 8 }}
            contentStyle={{
              backgroundColor: isDark ? '#171717' : '#FFFFFF',
              borderColor: isDark ? '#282828' : '#EAEAEA',
              borderRadius: '14px',
              fontSize: '12.5px',
              color: isDark ? '#F5F5F5' : '#141414',
              boxShadow: '0 10px 30px -10px rgba(0,0,0,0.18)',
            }}
          />
          <Bar
            dataKey="projects"
            name="Projects"
            stackId="flow"
            fill={inverseColor}
            radius={[6, 6, 6, 6]}
            stroke={isDark ? '#202020' : '#F5F5F5'}
            strokeWidth={2}
          />
          <Bar
            dataKey="enquiries"
            name="Enquiries"
            stackId="flow"
            fill="url(#emeraldHatch)"
            radius={[6, 6, 6, 6]}
            stroke={isDark ? '#202020' : '#F5F5F5'}
            strokeWidth={2}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
