import { Router } from 'express';
import { ProjectStatus, EnquiryStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import {
  ACTIVE_PROJECT_STATUSES,
  endOfDaysFromNow,
  endOfMonth,
  isProjectOverdue,
  isProjectUpcoming,
  percentDelta,
  startOfMonth,
  startOfToday,
} from '../lib/metrics.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orgId = req.user!.organizationId;
    const monthsCount = Math.min(
      12,
      Math.max(3, Number(req.query.months || 8))
    );

    const today = startOfToday();
    const next7 = endOfDaysFromNow(7);
    const thisMonthStart = startOfMonth(0);
    const lastMonthStart = startOfMonth(-1);
    const lastMonthEnd = endOfMonth(-1);

    const [
      totalActiveClients,
      totalArchivedClients,
      clientsThisMonth,
      clientsLastMonth,
      allProjects,
      allEnquiries,
      totalTasks,
      completedTasks,
      overdueFollowUps,
      upcomingFollowUps,
      categories,
      documentsCount,
    ] = await Promise.all([
      prisma.client.count({ where: { organizationId: orgId, isArchived: false } }),
      prisma.client.count({ where: { organizationId: orgId, isArchived: true } }),
      prisma.client.count({
        where: { organizationId: orgId, createdAt: { gte: thisMonthStart } },
      }),
      prisma.client.count({
        where: {
          organizationId: orgId,
          createdAt: { gte: lastMonthStart, lte: lastMonthEnd },
        },
      }),
      prisma.project.findMany({
        where: { organizationId: orgId },
        orderBy: [{ deadline: 'asc' }],
        include: {
          client: { select: { id: true, companyName: true } },
          serviceCategory: { select: { id: true, name: true, colorHex: true, icon: true } },
          owner: { select: { id: true, name: true, avatarInitials: true } },
          _count: { select: { tasks: true, documents: true } },
        },
      }),
      prisma.enquiry.findMany({
        where: { organizationId: orgId },
        orderBy: { enquiryDate: 'desc' },
        select: {
          id: true,
          status: true,
          enquiryDate: true,
          estimatedValue: true,
          createdAt: true,
        },
      }),
      prisma.task.count({ where: { project: { organizationId: orgId } } }),
      prisma.task.count({
        where: { project: { organizationId: orgId }, isCompleted: true },
      }),
      prisma.followUp.findMany({
        where: {
          organizationId: orgId,
          isCompleted: false,
          nextActionDate: { lt: today },
        },
        orderBy: { nextActionDate: 'asc' },
        include: {
          client: { select: { id: true, companyName: true } },
          enquiry: { select: { id: true, enquiryCode: true, companyName: true } },
        },
        take: 10,
      }),
      prisma.followUp.findMany({
        where: {
          organizationId: orgId,
          isCompleted: false,
          nextActionDate: { gte: today, lte: next7 },
        },
        orderBy: { nextActionDate: 'asc' },
        include: {
          client: { select: { id: true, companyName: true } },
          enquiry: { select: { id: true, enquiryCode: true, companyName: true } },
        },
        take: 10,
      }),
      prisma.serviceCategory.findMany({
        where: { organizationId: orgId },
        orderBy: { sortOrder: 'asc' },
        include: {
          projects: { select: { id: true, status: true, deadline: true } },
          enquiries: { select: { enquiryId: true } },
        },
      }),
      prisma.document.count({ where: { organizationId: orgId } }),
    ]);

    const activeProjects = allProjects.filter((p) =>
      ACTIVE_PROJECT_STATUSES.includes(p.status)
    );
    const completedProjects = allProjects.filter(
      (p) => p.status === ProjectStatus.COMPLETED
    );
    const overdueProjects = allProjects.filter((p) =>
      isProjectOverdue(p.deadline, p.status)
    );
    const upcomingDeadlineProjects = allProjects.filter((p) =>
      isProjectUpcoming(p.deadline, p.status, 7)
    );

    const newEnquiries = allEnquiries.filter(
      (e) => e.status === EnquiryStatus.NEW
    );
    const enquiriesThisMonth = allEnquiries.filter(
      (e) => e.enquiryDate >= thisMonthStart
    ).length;
    const enquiriesLastMonth = allEnquiries.filter(
      (e) => e.enquiryDate >= lastMonthStart && e.enquiryDate <= lastMonthEnd
    ).length;

    const completedThisMonth = completedProjects.filter(
      (p) => p.completedAt && p.completedAt >= thisMonthStart
    ).length;
    const completedLastMonth = completedProjects.filter(
      (p) =>
        p.completedAt &&
        p.completedAt >= lastMonthStart &&
        p.completedAt <= lastMonthEnd
    ).length;

    const pipelineValue = allProjects
      .filter((p) => p.status !== ProjectStatus.ON_HOLD)
      .reduce((sum, p) => sum + (p.budget ? Number(p.budget) : 0), 0);

    // Monthly trend series for Finexy stacked pill-bar chart
    const monthLabels = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    const trends = [];
    for (let i = monthsCount - 1; i >= 0; i--) {
      const mStart = startOfMonth(-i);
      const mEnd = endOfMonth(-i);
      const monthEnquiries = allEnquiries.filter(
        (e) => e.enquiryDate >= mStart && e.enquiryDate <= mEnd
      ).length;
      const monthProjectsStarted = allProjects.filter(
        (p) => p.startDate >= mStart && p.startDate <= mEnd
      ).length;
      const monthCompleted = allProjects.filter(
        (p) =>
          p.completedAt && p.completedAt >= mStart && p.completedAt <= mEnd
      ).length;

      trends.push({
        month: monthLabels[mStart.getMonth()],
        enquiries: monthEnquiries,
        projects: monthProjectsStarted + monthCompleted,
        completed: monthCompleted,
      });
    }

    // Service pipeline sub-cards (mirrors Finexy Wallets 3-card tray)
    const servicePipelines = categories.slice(0, 4).map((cat) => {
      const activeCount = cat.projects.filter((p) =>
        ACTIVE_PROJECT_STATUSES.includes(p.status)
      ).length;
      const hasOverdue = cat.projects.some((p) =>
        isProjectOverdue(p.deadline, p.status)
      );
      return {
        id: cat.id,
        name: cat.name,
        shortName: cat.name
          .replace('Website Development', 'Web Dev')
          .replace('UI/UX Design', 'UI/UX')
          .replace('Software Development', 'Software')
          .replace('AI-Powered Solutions', 'AI Solutions'),
        colorHex: cat.colorHex,
        activeProjects: activeCount,
        totalProjects: cat.projects.length,
        enquiriesCount: cat.enquiries.length,
        health: hasOverdue ? 'At Risk' : 'Active',
      };
    });

    // Priority spotlight cards (mirrors Finexy My Cards horizontal carousel)
    const spotlightProjects = [...activeProjects]
      .sort((a, b) => {
        const score = (p: typeof a) =>
          (isProjectOverdue(p.deadline, p.status) ? -100 : 0) +
          (p.priority === 'URGENT' ? -30 : p.priority === 'HIGH' ? -15 : 0);
        return score(a) - score(b) || a.deadline.getTime() - b.deadline.getTime();
      })
      .slice(0, 4)
      .map((p) => ({
        id: p.id,
        projectCode: p.projectCode,
        title: p.title,
        clientName: p.client.companyName,
        serviceName: p.serviceCategory.name,
        status: p.status,
        priority: p.priority,
        deadline: p.deadline,
        progressPercent: p.progressPercent,
        isOverdue: isProjectOverdue(p.deadline, p.status),
      }));

    // Recent projects table — prioritize active/overdue/upcoming work first so key deadlines surface immediately
    const recentProjects = [...allProjects]
      .sort((a, b) => {
        const rank = (p: typeof a) =>
          isProjectOverdue(p.deadline, p.status)
            ? 0
            : ACTIVE_PROJECT_STATUSES.includes(p.status)
              ? 1
              : p.status === ProjectStatus.ON_HOLD
                ? 2
                : 3;
        return rank(a) - rank(b) || a.deadline.getTime() - b.deadline.getTime();
      })
      .slice(0, 6)
      .map((p) => ({
      id: p.id,
      projectCode: p.projectCode,
      title: p.title,
      clientId: p.client.id,
      clientName: p.client.companyName,
      serviceCategoryId: p.serviceCategory.id,
      serviceName: p.serviceCategory.name,
      serviceIcon: p.serviceCategory.icon,
      serviceColor: p.serviceCategory.colorHex,
      status: p.status,
      priority: p.priority,
      deadline: p.deadline,
      progressPercent: p.progressPercent,
      budget: p.budget ? Number(p.budget) : null,
      owner: p.owner,
      isOverdue: isProjectOverdue(p.deadline, p.status),
      isUpcoming: isProjectUpcoming(p.deadline, p.status, 7),
    }));

    const taskCompletionRate =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    res.json({
      kpis: {
        totalClients: totalActiveClients,
        archivedClients: totalArchivedClients,
        clientDelta: percentDelta(clientsThisMonth, clientsLastMonth),
        activeProjects: activeProjects.length,
        completedProjects: completedProjects.length,
        completedDelta: percentDelta(completedThisMonth, completedLastMonth),
        newEnquiries: newEnquiries.length,
        totalEnquiries: allEnquiries.length,
        enquiryDelta: percentDelta(enquiriesThisMonth, enquiriesLastMonth),
        upcomingDeadlines: upcomingDeadlineProjects.length,
        overdueProjects: overdueProjects.length,
        overdueFollowUps: overdueFollowUps.length,
        documentsCount,
        pipelineValue,
      },
      milestones: {
        completedTasks,
        totalTasks,
        completionRate: taskCompletionRate,
      },
      trends,
      servicePipelines,
      spotlightProjects,
      recentProjects,
      alerts: {
        overdueFollowUps,
        upcomingFollowUps,
        upcomingDeadlineProjects: upcomingDeadlineProjects.slice(0, 6).map((p) => ({
          id: p.id,
          projectCode: p.projectCode,
          title: p.title,
          clientName: p.client.companyName,
          deadline: p.deadline,
        })),
        overdueProjects: overdueProjects.slice(0, 6).map((p) => ({
          id: p.id,
          projectCode: p.projectCode,
          title: p.title,
          clientName: p.client.companyName,
          deadline: p.deadline,
        })),
      },
    });
  })
);

export default router;
