import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button } from './Button';

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[18px] bg-muted/60 px-6 py-12 text-center ring-1 ring-inset ring-line">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-surface text-sub ring-1 ring-inset ring-line">
        <Icon className="size-5" />
      </div>
      <h3 className="mt-4 text-[15px] font-medium text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] text-sub">{description}</p>
      {actionLabel && onAction && (
        <Button className="mt-4" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function SkeletonCard({ className = 'h-32' }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-[22px] bg-surface ring-1 ring-inset ring-line ${className}`}
    />
  );
}
