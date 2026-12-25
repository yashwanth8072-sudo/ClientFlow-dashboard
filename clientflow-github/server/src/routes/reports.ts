import { Router } from 'express';
import {
  EnquiryStatus,
  Prisma,
  ProjectPriority,
  ProjectStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { buildCsv } from '../lib/csv.js';
import {
  endOfMonth,
  isProjectOverdue,
  startOfMonth,
  startOfToday,
} from '../lib/metrics.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();
router.use(requireAuth);

function buildProjectWhere(orgId: string, query: Record<string, unknown>): Prisma.ProjectWhereInput {
  const where: Prisma.ProjectWhereInput = { organizationId: orgId };
  const clientId = String(query.clientId || '').trim();
  const status = String(query.status || '').trim();
  const serviceCategoryId = String(query.serviceCategoryId || '').trim();
  const priority = String(query.priority || '').trim();
  const from = String(query.from || '').trim();
  const to = String(query.to || '').trim();
  const search = String(query.search || '').trim();

  if (clientId) where.clientId = clientId;
  if (status && status in ProjectStatus) where.status = status as ProjectStatus;
  if (serviceCategoryId) where.serviceCategoryId = serviceCategoryId;
  if (priority && priority in ProjectPriority)
    where.priority = priority as ProjectPriority;

  if (from || to) {
    where.deadline = {};
    if (from) where.deadline.gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      where.deadline.lte = end;
    }
  }

  if (search) {
    where.OR = [
      { projectCode: { contains: search, mode: 'insensitive' } },
      { title: { contains: search, mode: 'insensitive' } },
      { scope: { contains: search, mode: 'insensitive' } },
      { client: { companyName: { contains: search, mode: 'insensitive' } } },
    ];
  }
  return where;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orgId = req.user!.organizationId;
    const months = Math.min(12, Math.max(3, Number(req.query.months || 6)));
    const where = buildProjectWhere(orgId, req.query);

    const [projects, enquiries, followUps, categories] = await Promise.all([
      prisma.project.findMany({
        where,
        orderBy: { deadline: 'asc' },
        include: {
          client: { select: { id: true, companyName: true, isArchived: true } },
          serviceCategory: { select: { id: true, name: true, colorHex: true } },
          owner: { select: { id: true, name: true } },
          _count: { select: { tasks: true, milestones: true, documents: true } },
        },
      }),
      prisma.enquiry.findMany({
        where: {
          organizationId: orgId,
          ...(req.query.from || req.query.to
            ? {
                enquiryDate: {
                  ...(req.query.from ? { gte: new Date(String(req.query.from)) } : {}),
                  ...(req.query.to
                    ? {
                        lte: (() => {
                          const d = new Date(String(req.query.to));
                          d.setHours(23, 59, 59, 999);
                          return d;
                        })(),
                      }
                    : {}),
                },
              }
            : {}),
        },
        select: { id: true, status: true, source: true, enquiryDate: true, estimatedValue: true },
      }),
      prisma.followUp.findMany({
        where: { organizationId: orgId },
        select: { id: true, isCompleted: true, nextActionDate: true },
      }),
      prisma.serviceCategory.findMany({
        where: { organizationId: orgId },
        orderBy: { sortOrder: 'asc' },
      }),
    ]);

    const today = startOfToday();
    const totalProjects = projects.length;
    const completedCount = projects.filter((p) => p.status === 'COMPLETED').length;
    const overdueCount = projects.filter((p) => isProjectOverdue(p.deadline, p.status)).length;
    const totalBudget = projects.reduce(
      (sum, p) => sum + (p.budget ? Number(p.budget) : 0),
      0
    );
    const convertedEnquiries = enquiries.filter(
      (e) => e.status === EnquiryStatus.CONVERTED
    ).length;
    const conversionRate =
      enquiries.length > 0
        ? Math.round((convertedEnquiries / enquiries.length) * 100)
        : 0;
    const onTimeCompleted = projects.filter(
      (p) =>
        p.status === 'COMPLETED' &&
        p.completedAt &&
        p.completedAt.getTime() <= p.deadline.getTime()
    ).length;
    const onTimeRate =
      completedCount > 0 ? Math.round((onTimeCompleted / completedCount) * 100) : 100;
    const pendingFollowUps = followUps.filter((f) => !f.isCompleted).length;
    const overdueFollowUps = followUps.filter(
      (f) => !f.isCompleted && f.nextActionDate && f.nextActionDate < today
    ).length;

    // Breakdown by service category
    const byService = categories.map((cat) => {
      const catProjects = projects.filter((p) => p.serviceCategoryId === cat.id);
      const value = catProjects.reduce(
        (s, p) => s + (p.budget ? Number(p.budget) : 0),
        0
      );
      return {
        id: cat.id,
        name: cat.name,
        colorHex: cat.colorHex,
        count: catProjects.length,
        percentage:
          totalProjects > 0
            ? Math.round((catProjects.length / totalProjects) * 100)
            : 0,
        value,
      };
    });

    // Breakdown by status
    const statusOrder: ProjectStatus[] = [
      ProjectStatus.PLANNING,
      ProjectStatus.IN_PROGRESS,
      ProjectStatus.UNDER_REVIEW,
      ProjectStatus.COMPLETED,
      ProjectStatus.ON_HOLD,
    ];
    const byStatus = statusOrder.map((st) => ({
      status: st,
      count: projects.filter((p) => p.status === st).length,
    }));

    // Time series for sparklines and Enquiries vs Completed chart
    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const timeline = [];
    for (let i = months - 1; i >= 0; i--) {
      const ms = startOfMonth(-i);
      const me = endOfMonth(-i);
      const eCount = enquiries.filter(
        (e) => e.enquiryDate >= ms && e.enquiryDate <= me
      ).length;
      const pCompleted = projects.filter(
        (p) => p.completedAt && p.completedAt >= ms && p.completedAt <= me
      ).length;
      const pCreated = projects.filter(
        (p) => p.startDate >= ms && p.startDate <= me
      ).length;

      timeline.push({
        month: monthNames[ms.getMonth()],
        enquiries: eCount,
        completed: pCompleted,
        started: pCreated,
      });
    }

    res.json({
      summary: {
        totalProjects,
        completedCount,
        overdueCount,
        totalBudget,
        totalEnquiries: enquiries.length,
        convertedEnquiries,
        conversionRate,
        onTimeRate,
        pendingFollowUps,
        overdueFollowUps,
      },
      byService,
      byStatus,
      timeline,
      projects: projects.map((p) => ({
        ...p,
        budget: p.budget ? Number(p.budget) : null,
        isOverdue: isProjectOverdue(p.deadline, p.status),
      })),
    });
  })
);

router.get(
  '/export',
  asyncHandler(async (req, res) => {
    const orgId = req.user!.organizationId;
    const type = String(req.query.type || 'projects'); // projects | clients | enquiries | followups
    const idsParam = String(req.query.ids || '').trim();
    const selectedIds = idsParam ? idsParam.split(',').filter(Boolean) : [];
    const stamp = new Date().toISOString().slice(0, 10);

    let csv = '';
    let filename = `clientflow-${type}-${stamp}.csv`;

    if (type === 'clients') {
      const rows = await prisma.client.findMany({
        where: {
          organizationId: orgId,
          ...(selectedIds.length ? { id: { in: selectedIds } } : {}),
        },
        include: {
          services: { include: { serviceCategory: true } },
          _count: { select: { projects: true, followUps: true } },
        },
        orderBy: { companyName: 'asc' },
      });
      csv = buildCsv(rows, [
        { header: 'Company Name', value: (r) => r.companyName },
        { header: 'Contact Person', value: (r) => r.contactName },
        { header: 'Email', value: (r) => r.email },
        { header: 'Phone', value: (r) => r.phone },
        { header: 'Website', value: (r) => r.website },
        { header: 'Industry', value: (r) => r.industry },
        {
          header: 'Services',
          value: (r) => r.services.map((s) => s.serviceCategory.name).join('; '),
        },
        { header: 'Projects', value: (r) => r._count.projects },
        { header: 'Follow-ups', value: (r) => r._count.followUps },
        { header: 'Status', value: (r) => (r.isArchived ? 'Archived' : 'Active') },
        { header: 'Created Date', value: (r) => r.createdAt },
      ]);
    } else if (type === 'enquiries') {
      const rows = await prisma.enquiry.findMany({
        where: {
          organizationId: orgId,
          ...(selectedIds.length ? { id: { in: selectedIds } } : {}),
        },
        include: {
          requestedServices: { include: { serviceCategory: true } },
          assignedTo: { select: { name: true } },
        },
        orderBy: { enquiryDate: 'desc' },
      });
      csv = buildCsv(rows, [
        { header: 'Enquiry ID', value: (r) => r.enquiryCode },
        { header: 'Title', value: (r) => r.title },
        { header: 'Company', value: (r) => r.companyName },
        { header: 'Contact', value: (r) => r.contactName },
        { header: 'Email', value: (r) => r.email },
        { header: 'Source', value: (r) => r.source },
        { header: 'Status', value: (r) => r.status },
        {
          header: 'Requested Services',
          value: (r) =>
            r.requestedServices.map((s) => s.serviceCategory.name).join('; '),
        },
        {
          header: 'Estimated Value',
          value: (r) => (r.estimatedValue ? Number(r.estimatedValue) : ''),
        },
        { header: 'Enquiry Date', value: (r) => r.enquiryDate },
        { header: 'Owner', value: (r) => r.assignedTo?.name ?? '' },
      ]);
    } else if (type === 'followups') {
      const rows = await prisma.followUp.findMany({
        where: {
          organizationId: orgId,
          ...(selectedIds.length ? { id: { in: selectedIds } } : {}),
        },
        include: {
          client: { select: { companyName: true } },
          enquiry: { select: { enquiryCode: true, companyName: true } },
          createdBy: { select: { name: true } },
        },
        orderBy: { followUpDate: 'desc' },
      });
      csv = buildCsv(rows, [
        { header: 'Date', value: (r) => r.followUpDate },
        { header: 'Channel', value: (r) => r.channel },
        { header: 'Client', value: (r) => r.client?.companyName ?? '' },
        { header: 'Enquiry', value: (r) => r.enquiry?.enquiryCode ?? '' },
        { header: 'Discussion Notes', value: (r) => r.discussionNotes },
        { header: 'Next Action', value: (r) => r.nextAction },
        { header: 'Next Action Date', value: (r) => r.nextActionDate },
        { header: 'Status', value: (r) => (r.isCompleted ? 'Completed' : 'Pending') },
        { header: 'Logged By', value: (r) => r.createdBy.name },
      ]);
    } else {
      const where = buildProjectWhere(orgId, req.query);
      if (selectedIds.length) where.id = { in: selectedIds };
      const rows = await prisma.project.findMany({
        where,
        include: {
          client: { select: { companyName: true } },
          serviceCategory: { select: { name: true } },
          owner: { select: { name: true } },
        },
        orderBy: { deadline: 'asc' },
      });
      filename = `clientflow-projects-report-${stamp}.csv`;
      csv = buildCsv(rows, [
        { header: 'Project ID', value: (r) => r.projectCode },
        { header: 'Title', value: (r) => r.title },
        { header: 'Client', value: (r) => r.client.companyName },
        { header: 'Service Category', value: (r) => r.serviceCategory.name },
        { header: 'Status', value: (r) => r.status },
        { header: 'Priority', value: (r) => r.priority },
        { header: 'Start Date', value: (r) => r.startDate },
        { header: 'Deadline', value: (r) => r.deadline },
        { header: 'Progress (%)', value: (r) => r.progressPercent },
        { header: 'Budget', value: (r) => (r.budget ? Number(r.budget) : '') },
        { header: 'Owner', value: (r) => r.owner?.name ?? '' },
        { header: 'Scope', value: (r) => r.scope },
      ]);
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  })
);

export default router;
