import React from 'react';
import { Line, LineChart, ResponsiveContainer } from 'recharts';

export function SparklineChart({
  data,
  color = '#16A34A',
  height = 38,
}: {
  data: Array<{ value: number }>;
  color?: string;
  height?: number;
}) {
  return (
    <div style={{ width: 92, height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2.2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
