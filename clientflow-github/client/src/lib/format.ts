import type {
  DocumentCategory,
  EnquirySource,
  EnquiryStatus,
  FollowUpChannel,
  ProjectPriority,
  ProjectStatus,
} from '../types';

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; dot: string; text: string; bg: string }
> = {
  PLANNING: {
    label: 'Planning',
    dot: 'bg-sky-500',
    text: 'text-sky-700 dark:text-sky-300',
    bg: 'bg-sky-500/10',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    dot: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-300',
    bg: 'bg-amber-500/12',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    dot: 'bg-violet-500',
    text: 'text-violet-700 dark:text-violet-300',
    bg: 'bg-violet-500/12',
  },
  COMPLETED: {
    label: 'Completed',
    dot: 'bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-300',
    bg: 'bg-emerald-500/12',
  },
  ON_HOLD: {
    label: 'On Hold',
    dot: 'bg-neutral-400',
    text: 'text-neutral-600 dark:text-neutral-300',
    bg: 'bg-neutral-500/12',
  },
};

export const ENQUIRY_STATUS_META: Record<
  EnquiryStatus,
  { label: string; dot: string; bg: string; text: string }
> = {
  NEW: {
    label: 'New',
    dot: 'bg-emerald-500',
    bg: 'bg-emerald-500/12',
    text: 'text-emerald-700 dark:text-emerald-300',
  },
  CONTACTED: {
    label: 'Contacted',
    dot: 'bg-sky-500',
    bg: 'bg-sky-500/12',
    text: 'text-sky-700 dark:text-sky-300',
  },
  PROPOSAL_SENT: {
    label: 'Proposal Sent',
    dot: 'bg-amber-500',
    bg: 'bg-amber-500/12',
    text: 'text-amber-700 dark:text-amber-300',
  },
  CONVERTED: {
    label: 'Converted',
    dot: 'bg-brand-500',
    bg: 'bg-brand-500/15',
    text: 'text-brand-600 dark:text-emerald-300',
  },
  LOST: {
    label: 'Lost',
    dot: 'bg-rose-500',
    bg: 'bg-rose-500/12',
    text: 'text-rose-700 dark:text-rose-300',
  },
};

export const PRIORITY_META: Record<
  ProjectPriority,
  { label: string; bg: string; text: string }
> = {
  LOW: {
    label: 'Low',
    bg: 'bg-neutral-500/10',
    text: 'text-sub',
  },
  MEDIUM: {
    label: 'Medium',
    bg: 'bg-sky-500/12',
    text: 'text-sky-700 dark:text-sky-300',
  },
  HIGH: {
    label: 'High',
    bg: 'bg-amber-500/14',
    text: 'text-amber-700 dark:text-amber-300',
  },
  URGENT: {
    label: 'Urgent',
    bg: 'bg-danger/12',
    text: 'text-danger',
  },
};

export const ENQUIRY_SOURCE_LABELS: Record<EnquirySource, string> = {
  WEBSITE: 'Website',
  REFERRAL: 'Referral',
  LINKEDIN: 'LinkedIn',
  COLD_OUTREACH: 'Cold Outreach',
  EVENT: 'Event',
  OTHER: 'Other',
};

export const CHANNEL_LABELS: Record<FollowUpChannel, string> = {
  CALL: 'Phone Call',
  EMAIL: 'Email',
  MEETING: 'In-Person Meeting',
  WHATSAPP: 'WhatsApp',
  VIDEO_CALL: 'Video Call',
  OTHER: 'Other',
};

export const DOC_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  PROPOSAL: 'Proposal',
  CONTRACT: 'Contract',
  DESIGN: 'Design',
  SPECIFICATION: 'Specification',
  DELIVERABLE: 'Deliverable',
  REFERENCE: 'Reference',
  OTHER: 'Other',
};

export function formatCurrency(value?: number | null): string {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateInput(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function daysUntil(value?: string | null): string {
  if (!value) return '';
  const target = new Date(value);
  target.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000);
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'Due tomorrow';
  if (diff > 1) return `${diff}d left`;
  return `${Math.abs(diff)}d overdue`;
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
