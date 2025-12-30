'use client';

import React from 'react';

type SparklineProps = {
  values: number[];
  width?: number;
  height?: number;
  stroke?: string;
  fill?: string;
};

export default function Sparkline({
  values,
  width = 120,
  height = 32,
  stroke = 'currentColor',
  fill = 'none',
}: SparklineProps) {
  if (!values || values.length === 0) {
    return <svg width={width} height={height} className="text-muted-foreground"></svg>;
  }
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = Math.max(max - min, 1e-6);
  const stepX = width / (values.length - 1 || 1);

  const points = values.map((v, i) => {
    const x = i * stepX;
    const y = height - ((v - min) / range) * height;
    return `${x},${y}`;
  });

  const path = `M ${points[0]} L ${points.slice(1).join(' ')}`;

  return (
    <svg width={width} height={height} className="text-muted-foreground">
      <path d={path} stroke={stroke} strokeWidth="2" fill={fill} />
    </svg>
  );
}
