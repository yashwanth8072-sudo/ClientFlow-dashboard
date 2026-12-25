import { ProjectStatus } from '@prisma/client';
import { prisma } from './prisma.js';

/**
 * Shared metric definitions used identically across Dashboard, Reports, and README:
 * - Active Projects: PLANNING, IN_PROGRESS, UNDER_REVIEW (excludes COMPLETED & ON_HOLD)
 * - Completed Projects: COMPLETED
 * - Overdue Project: deadline < startOfToday && status NOT IN (COMPLETED, ON_HOLD)
 * - Upcoming Deadline: startOfToday <= deadline <= endOfDay(+7 days) && status NOT IN (COMPLETED, ON_HOLD)
 * - Overdue Follow-up: !isCompleted && nextActionDate < startOfToday
 */
export const ACTIVE_PROJECT_STATUSES: ProjectStatus[] = [
  ProjectStatus.PLANNING,
  ProjectStatus.IN_PROGRESS,
  ProjectStatus.UNDER_REVIEW,
];

export const TERMINAL_OR_PAUSED_STATUSES: ProjectStatus[] = [
  ProjectStatus.COMPLETED,
  ProjectStatus.ON_HOLD,
];

export function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDaysFromNow(days: number): Date {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  d.setDate(d.getDate() + days);
  return d;
}

export function startOfMonth(monthsOffset = 0): Date {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  d.setMonth(d.getMonth() + monthsOffset);
  return d;
}

export function endOfMonth(monthsOffset = 0): Date {
  const d = startOfMonth(monthsOffset + 1);
  d.setMilliseconds(-1);
  return d;
}

export function isProjectOverdue(deadline: Date, status: ProjectStatus): boolean {
  if (TERMINAL_OR_PAUSED_STATUSES.includes(status)) return false;
  return new Date(deadline).getTime() < startOfToday().getTime();
}

export function isProjectUpcoming(deadline: Date, status: ProjectStatus, days = 7): boolean {
  if (TERMINAL_OR_PAUSED_STATUSES.includes(status)) return false;
  const ts = new Date(deadline).getTime();
  return ts >= startOfToday().getTime() && ts <= endOfDaysFromNow(days).getTime();
}

/**
 * Recalculates a project's completion % strictly from its tasks when tasks exist.
 * MarksCOMPLETED status projects as 100% if explicitly forced.
 */
export async function recalculateProjectProgress(projectId: string): Promise<number> {
  const [total, completed, project] = await Promise.all([
    prisma.task.count({ where: { projectId } }),
    prisma.task.count({ where: { projectId, isCompleted: true } }),
    prisma.project.findUnique({ where: { id: projectId }, select: { status: true, progressPercent: true } }),
  ]);

  if (!project) return 0;

  let next = project.progressPercent;
  if (project.status === ProjectStatus.COMPLETED) {
    next = 100;
  } else if (total > 0) {
    next = Math.round((completed / total) * 100);
  }

  if (next !== project.progressPercent) {
    await prisma.project.update({
      where: { id: projectId },
      data: { progressPercent: next },
    });
  }
  return next;
}

export async function generateNextCode(
  organizationId: string,
  model: 'project' | 'enquiry'
): Promise<string> {
  const prefix = model === 'project' ? 'PRJ-' : 'ENQ-';
  const base = model === 'project' ? 1001 : 2001;

  if (model === 'project') {
    const existing = await prisma.project.findMany({
      where: { organizationId },
      select: { projectCode: true },
    });
    let max = base - 1;
    for (const row of existing) {
      const n = Number(row.projectCode.replace(prefix, ''));
      if (Number.isFinite(n) && n > max) max = n;
    }
    return `${prefix}${max + 1}`;
  }

  const existing = await prisma.enquiry.findMany({
    where: { organizationId },
    select: { enquiryCode: true },
  });
  let max = base - 1;
  for (const row of existing) {
    const n = Number(row.enquiryCode.replace(prefix, ''));
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}${max + 1}`;
}

export function percentDelta(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}
