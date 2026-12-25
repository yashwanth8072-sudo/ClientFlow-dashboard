import { Router } from 'express';
import { z } from 'zod';
import {
  MilestoneStatus,
  Prisma,
  ProjectPriority,
  ProjectStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import {
  generateNextCode,
  isProjectOverdue,
  isProjectUpcoming,
  recalculateProjectProgress,
} from '../lib/metrics.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

const router = Router();
router.use(requireAuth);

const projectSchema = z.object({
  title: z.string().min(2).max(160).trim(),
  scope: z.string().min(2).max(2000).trim(),
  description: z.string().max(4000).trim().optional().nullable(),
  clientId: z.string().min(1),
  serviceCategoryId: z.string().min(1),
  ownerId: z.string().optional().nullable(),
  startDate: z.string().min(1),
  deadline: z.string().min(1),
  priority: z.nativeEnum(ProjectPriority).default(ProjectPriority.MEDIUM),
  status: z.nativeEnum(ProjectStatus).default(ProjectStatus.PLANNING),
  budget: z.coerce.number().min(0).optional().nullable(),
  progressPercent: z.coerce.number().int().min(0).max(100).optional(),
});

const milestoneSchema = z.object({
  title: z.string().min(2).max(160).trim(),
  description: z.string().max(1000).trim().optional().nullable(),
  dueDate: z.string().min(1),
  status: z.nativeEnum(MilestoneStatus).default(MilestoneStatus.PENDING),
});

const taskSchema = z.object({
  title: z.string().min(2).max(200).trim(),
  description: z.string().max(1000).trim().optional().nullable(),
  milestoneId: z.string().optional().nullable(),
  assigneeId: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  priority: z.nativeEnum(ProjectPriority).default(ProjectPriority.MEDIUM),
  isCompleted: z.boolean().optional(),
});

function formatProject<T extends { budget: Prisma.Decimal | null; deadline: Date; status: ProjectStatus }>(p: T) {
  return {
    ...p,
    budget: p.budget ? Number(p.budget) : null,
    isOverdue: isProjectOverdue(p.deadline, p.status),
    isUpcoming: isProjectUpcoming(p.deadline, p.status, 7),
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orgId = req.user!.organizationId;
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const priority = String(req.query.priority || '').trim();
    const clientId = String(req.query.clientId || '').trim();
    const categoryId = String(req.query.serviceCategoryId || '').trim();
    const dueFilter = String(req.query.due || '').trim(); // overdue | upcoming

    const where: Prisma.ProjectWhereInput = { organizationId: orgId };
    if (status && status in ProjectStatus) where.status = status as ProjectStatus;
    if (priority && priority in ProjectPriority)
      where.priority = priority as ProjectPriority;
    if (clientId) where.clientId = clientId;
    if (categoryId) where.serviceCategoryId = categoryId;

    if (search) {
      where.OR = [
        { projectCode: { contains: search, mode: 'insensitive' } },
        { title: { contains: search, mode: 'insensitive' } },
        { scope: { contains: search, mode: 'insensitive' } },
        { client: { companyName: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const raw = await prisma.project.findMany({
      where,
      orderBy: [{ deadline: 'asc' }, { updatedAt: 'desc' }],
      include: {
        client: { select: { id: true, companyName: true, isArchived: true } },
        serviceCategory: true,
        owner: { select: { id: true, name: true, avatarInitials: true } },
        tasks: { select: { id: true, isCompleted: true } },
        _count: { select: { milestones: true, tasks: true, documents: true } },
      },
    });

    let projects = raw.map((p) => ({
      ...formatProject(p),
      tasksCompleted: p.tasks.filter((t) => t.isCompleted).length,
      tasksTotal: p.tasks.length,
    }));

    if (dueFilter === 'overdue') projects = projects.filter((p) => p.isOverdue);
    if (dueFilter === 'upcoming') projects = projects.filter((p) => p.isUpcoming);

    res.json({ projects });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const project = await prisma.project.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
      include: {
        client: {
          include: {
            followUps: {
              orderBy: { followUpDate: 'desc' },
              take: 10,
              include: {
                createdBy: { select: { id: true, name: true, avatarInitials: true } },
              },
            },
          },
        },
        serviceCategory: true,
        owner: { select: { id: true, name: true, email: true, avatarInitials: true } },
        milestones: {
          orderBy: [{ sortOrder: 'asc' }, { dueDate: 'asc' }],
          include: {
            tasks: {
              orderBy: [{ isCompleted: 'asc' }, { dueDate: 'asc' }],
              include: {
                assignee: { select: { id: true, name: true, avatarInitials: true } },
              },
            },
          },
        },
        tasks: {
          orderBy: [{ isCompleted: 'asc' }, { dueDate: 'asc' }, { sortOrder: 'asc' }],
          include: {
            assignee: { select: { id: true, name: true, avatarInitials: true } },
            milestone: { select: { id: true, title: true } },
          },
        },
        documents: {
          orderBy: { uploadedAt: 'desc' },
          include: { uploadedBy: { select: { id: true, name: true } } },
        },
      },
    });

    if (!project) throw new HttpError(404, 'Project not found.');
    res.json({ project: formatProject(project) });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = projectSchema.parse(req.body);
    const orgId = req.user!.organizationId;

    const [client, category] = await Promise.all([
      prisma.client.findFirst({ where: { id: body.clientId, organizationId: orgId } }),
      prisma.serviceCategory.findFirst({
        where: { id: body.serviceCategoryId, organizationId: orgId },
      }),
    ]);
    if (!client) throw new HttpError(404, 'Selected client not found.');
    if (!category) throw new HttpError(404, 'Selected service category not found.');

    const projectCode = await generateNextCode(orgId, 'project');

    const project = await prisma.project.create({
      data: {
        organizationId: orgId,
        projectCode,
        title: body.title,
        scope: body.scope,
        description: body.description ?? null,
        clientId: body.clientId,
        serviceCategoryId: body.serviceCategoryId,
        ownerId: body.ownerId || req.user!.id,
        startDate: new Date(body.startDate),
        deadline: new Date(body.deadline),
        priority: body.priority,
        status: body.status,
        budget: body.budget ?? null,
        progressPercent:
          body.status === ProjectStatus.COMPLETED ? 100 : (body.progressPercent ?? 0),
        completedAt: body.status === ProjectStatus.COMPLETED ? new Date() : null,
      },
      include: {
        client: { select: { id: true, companyName: true, isArchived: true } },
        serviceCategory: true,
        owner: { select: { id: true, name: true, avatarInitials: true } },
        _count: { select: { milestones: true, tasks: true, documents: true } },
      },
    });

    res.status(201).json({ project: formatProject(project) });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const body = projectSchema.partial().parse(req.body);
    const existing = await prisma.project.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) throw new HttpError(404, 'Project not found.');

    const statusUpdate: Prisma.ProjectUncheckedUpdateInput = {};
    if (body.status) {
      statusUpdate.status = body.status;
      if (body.status === ProjectStatus.COMPLETED) {
        statusUpdate.completedAt = existing.completedAt ?? new Date();
        statusUpdate.progressPercent = 100;
      } else if (existing.status === ProjectStatus.COMPLETED) {
        statusUpdate.completedAt = null;
      }
    }

    await prisma.project.update({
      where: { id: existing.id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.scope !== undefined ? { scope: body.scope } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.clientId ? { clientId: body.clientId } : {}),
        ...(body.serviceCategoryId ? { serviceCategoryId: body.serviceCategoryId } : {}),
        ...(body.ownerId !== undefined ? { ownerId: body.ownerId || null } : {}),
        ...(body.startDate ? { startDate: new Date(body.startDate) } : {}),
        ...(body.deadline ? { deadline: new Date(body.deadline) } : {}),
        ...(body.priority ? { priority: body.priority } : {}),
        ...(body.budget !== undefined ? { budget: body.budget } : {}),
        ...(body.progressPercent !== undefined
          ? { progressPercent: body.progressPercent }
          : {}),
        ...statusUpdate,
      },
    });

    if (body.status && body.status !== ProjectStatus.COMPLETED) {
      await recalculateProjectProgress(existing.id);
    }

    const updated = await prisma.project.findUnique({
      where: { id: existing.id },
      include: {
        client: { select: { id: true, companyName: true, isArchived: true } },
        serviceCategory: true,
        owner: { select: { id: true, name: true, avatarInitials: true } },
        _count: { select: { milestones: true, tasks: true, documents: true } },
      },
    });

    res.json({ project: updated ? formatProject(updated) : null });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.project.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) throw new HttpError(404, 'Project not found.');
    await prisma.project.delete({ where: { id: existing.id } });
    res.json({ ok: true });
  })
);

// -----------------------------------------------------------------------------
// Milestones nested under Project
// -----------------------------------------------------------------------------
router.post(
  '/:id/milestones',
  asyncHandler(async (req, res) => {
    const body = milestoneSchema.parse(req.body);
    const project = await prisma.project.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!project) throw new HttpError(404, 'Project not found.');

    const maxOrder = await prisma.milestone.aggregate({
      where: { projectId: project.id },
      _max: { sortOrder: true },
    });

    const milestone = await prisma.milestone.create({
      data: {
        projectId: project.id,
        title: body.title,
        description: body.description ?? null,
        dueDate: new Date(body.dueDate),
        status: body.status,
        completedAt: body.status === MilestoneStatus.COMPLETED ? new Date() : null,
        sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      },
    });

    res.status(201).json({ milestone });
  })
);

router.patch(
  '/:id/milestones/:milestoneId',
  asyncHandler(async (req, res) => {
    const body = milestoneSchema.partial().parse(req.body);
    const project = await prisma.project.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!project) throw new HttpError(404, 'Project not found.');

    const existing = await prisma.milestone.findFirst({
      where: { id: req.params.milestoneId, projectId: project.id },
    });
    if (!existing) throw new HttpError(404, 'Milestone not found.');

    const milestone = await prisma.milestone.update({
      where: { id: existing.id },
      data: {
        ...(body.title ? { title: body.title } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.dueDate ? { dueDate: new Date(body.dueDate) } : {}),
        ...(body.status
          ? {
              status: body.status,
              completedAt:
                body.status === MilestoneStatus.COMPLETED ? new Date() : null,
            }
          : {}),
      },
    });

    res.json({ milestone });
  })
);

router.delete(
  '/:id/milestones/:milestoneId',
  asyncHandler(async (req, res) => {
    const project = await prisma.project.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!project) throw new HttpError(404, 'Project not found.');
    await prisma.milestone.deleteMany({
      where: { id: req.params.milestoneId, projectId: project.id },
    });
    res.json({ ok: true });
  })
);

// -----------------------------------------------------------------------------
// Tasks nested under Project (auto-recalculates project progressPercent)
// -----------------------------------------------------------------------------
router.post(
  '/:id/tasks',
  asyncHandler(async (req, res) => {
    const body = taskSchema.parse(req.body);
    const project = await prisma.project.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!project) throw new HttpError(404, 'Project not found.');

    const maxOrder = await prisma.task.aggregate({
      where: { projectId: project.id },
      _max: { sortOrder: true },
    });

    const task = await prisma.task.create({
      data: {
        projectId: project.id,
        milestoneId: body.milestoneId || null,
        assigneeId: body.assigneeId || null,
        title: body.title,
        description: body.description ?? null,
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        priority: body.priority,
        isCompleted: Boolean(body.isCompleted),
        completedAt: body.isCompleted ? new Date() : null,
        sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      },
      include: {
        assignee: { select: { id: true, name: true, avatarInitials: true } },
        milestone: { select: { id: true, title: true } },
      },
    });

    const progressPercent = await recalculateProjectProgress(project.id);
    res.status(201).json({ task, progressPercent });
  })
);

router.patch(
  '/:id/tasks/:taskId',
  asyncHandler(async (req, res) => {
    const body = taskSchema.partial().parse(req.body);
    const project = await prisma.project.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!project) throw new HttpError(404, 'Project not found.');

    const existing = await prisma.task.findFirst({
      where: { id: req.params.taskId, projectId: project.id },
    });
    if (!existing) throw new HttpError(404, 'Task not found.');

    const task = await prisma.task.update({
      where: { id: existing.id },
      data: {
        ...(body.title ? { title: body.title } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.milestoneId !== undefined
          ? { milestoneId: body.milestoneId || null }
          : {}),
        ...(body.assigneeId !== undefined
          ? { assigneeId: body.assigneeId || null }
          : {}),
        ...(body.dueDate !== undefined
          ? { dueDate: body.dueDate ? new Date(body.dueDate) : null }
          : {}),
        ...(body.priority ? { priority: body.priority } : {}),
        ...(body.isCompleted !== undefined
          ? {
              isCompleted: body.isCompleted,
              completedAt: body.isCompleted ? new Date() : null,
            }
          : {}),
      },
      include: {
        assignee: { select: { id: true, name: true, avatarInitials: true } },
        milestone: { select: { id: true, title: true } },
      },
    });

    const progressPercent = await recalculateProjectProgress(project.id);
    res.json({ task, progressPercent });
  })
);

router.delete(
  '/:id/tasks/:taskId',
  asyncHandler(async (req, res) => {
    const project = await prisma.project.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!project) throw new HttpError(404, 'Project not found.');
    await prisma.task.deleteMany({
      where: { id: req.params.taskId, projectId: project.id },
    });
    const progressPercent = await recalculateProjectProgress(project.id);
    res.json({ ok: true, progressPercent });
  })
);

export default router;
