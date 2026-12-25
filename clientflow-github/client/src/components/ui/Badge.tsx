import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import {
  ENQUIRY_STATUS_META,
  PRIORITY_META,
  PROJECT_STATUS_META,
} from '../../lib/format';
import type { EnquiryStatus, ProjectPriority, ProjectStatus } from '../../types';

export function DeltaPill({
  value,
  onDark = false,
}: {
  value: number;
  onDark?: boolean;
}) {
  const isUp = value >= 0;
  if (onDark) {
    return (
      <span className="inline-flex h-[22px] items-center gap-0.5 rounded-full bg-white/20 px-2 text-[11.5px] font-semibold text-white ring-1 ring-inset ring-white/20 tnum">
        {isUp ? (
          <ArrowUp className="size-3" strokeWidth={2.5} />
        ) : (
          <ArrowDown className="size-3" strokeWidth={2.5} />
        )}
        {Math.abs(value)}%
      </span>
    );
  }

  return (
    <span
      className={`inline-flex h-[22px] items-center gap-0.5 rounded-full px-2 text-[11.5px] font-semibold tnum ${
        isUp
          ? 'bg-success/[0.12] text-success'
          : 'bg-danger/[0.12] text-danger'
      }`}
    >
      {isUp ? (
        <ArrowUp className="size-3" strokeWidth={2.5} />
      ) : (
        <ArrowDown className="size-3" strokeWidth={2.5} />
      )}
      {Math.abs(value)}%
    </span>
  );
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const meta = PROJECT_STATUS_META[status];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-ink">
      <span className={`size-2 shrink-0 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function EnquiryStatusBadge({ status }: { status: EnquiryStatus }) {
  const meta = ENQUIRY_STATUS_META[status];
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-medium ${meta.bg} ${meta.text}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: ProjectPriority }) {
  const meta = PRIORITY_META[priority];
  return (
    <span
      className={`inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-semibold ${meta.bg} ${meta.text}`}
    >
      {meta.label}
    </span>
  );
}

export function ServiceChip({
  name,
  colorHex,
}: {
  name: string;
  colorHex?: string;
}) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-muted px-2.5 text-[11.5px] font-medium text-ink ring-1 ring-inset ring-line">
      <span
        className="size-1.5 rounded-full"
        style={{ backgroundColor: colorHex || '#16A34A' }}
      />
      {name}
    </span>
  );
}
