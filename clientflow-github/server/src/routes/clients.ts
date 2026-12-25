import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

const router = Router();
router.use(requireAuth);

const clientSchema = z.object({
  companyName: z.string().min(2).max(160).trim(),
  contactName: z.string().min(2).max(120).trim(),
  email: z.string().email().trim().toLowerCase(),
  phone: z.string().max(40).trim().optional().nullable(),
  website: z.string().max(240).trim().optional().nullable(),
  industry: z.string().max(100).trim().optional().nullable(),
  address: z.string().max(240).trim().optional().nullable(),
  serviceRequirements: z.string().max(2000).trim().optional().nullable(),
  notes: z.string().max(2000).trim().optional().nullable(),
  serviceCategoryIds: z.array(z.string()).optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orgId = req.user!.organizationId;
    const search = String(req.query.search || '').trim();
    const archivedParam = String(req.query.archived || 'active'); // active | archived | all
    const categoryId = String(req.query.serviceCategoryId || '').trim();

    const where: Prisma.ClientWhereInput = { organizationId: orgId };
    if (archivedParam === 'active') where.isArchived = false;
    if (archivedParam === 'archived') where.isArchived = true;

    if (categoryId) {
      where.services = { some: { serviceCategoryId: categoryId } };
    }

    if (search) {
      where.OR = [
        { companyName: { contains: search, mode: 'insensitive' } },
        { contactName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { industry: { contains: search, mode: 'insensitive' } },
      ];
    }

    const clients = await prisma.client.findMany({
      where,
      orderBy: [{ isArchived: 'asc' }, { updatedAt: 'desc' }],
      include: {
        services: { include: { serviceCategory: true } },
        _count: {
          select: {
            projects: true,
            followUps: true,
            documents: true,
            convertedEnquiries: true,
          },
        },
        projects: {
          select: { id: true, status: true, deadline: true },
        },
      },
    });

    res.json({
      clients: clients.map((c) => ({
        ...c,
        serviceCategories: c.services.map((s) => s.serviceCategory),
        activeProjectsCount: c.projects.filter(
          (p) => p.status !== 'COMPLETED' && p.status !== 'ON_HOLD'
        ).length,
      })),
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const client = await prisma.client.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
      include: {
        services: { include: { serviceCategory: true } },
        projects: {
          orderBy: { deadline: 'asc' },
          include: {
            serviceCategory: true,
            owner: { select: { id: true, name: true, avatarInitials: true } },
            _count: { select: { tasks: true, milestones: true, documents: true } },
          },
        },
        followUps: {
          orderBy: { followUpDate: 'desc' },
          include: {
            createdBy: { select: { id: true, name: true, avatarInitials: true } },
          },
        },
        documents: {
          orderBy: { uploadedAt: 'desc' },
          include: {
            project: { select: { id: true, title: true, projectCode: true } },
            uploadedBy: { select: { id: true, name: true } },
          },
        },
        convertedEnquiries: {
          orderBy: { enquiryDate: 'desc' },
          include: { requestedServices: { include: { serviceCategory: true } } },
        },
      },
    });

    if (!client) throw new HttpError(404, 'Client not found.');

    res.json({
      client: {
        ...client,
        serviceCategories: client.services.map((s) => s.serviceCategory),
      },
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = clientSchema.parse(req.body);
    const { serviceCategoryIds = [], ...data } = body;

    const client = await prisma.client.create({
      data: {
        ...data,
        organizationId: req.user!.organizationId,
        services: {
          create: serviceCategoryIds.map((id) => ({ serviceCategoryId: id })),
        },
      },
      include: {
        services: { include: { serviceCategory: true } },
        _count: { select: { projects: true, followUps: true, documents: true } },
      },
    });

    res.status(201).json({
      client: {
        ...client,
        serviceCategories: client.services.map((s) => s.serviceCategory),
      },
    });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const body = clientSchema.partial().parse(req.body);
    const existing = await prisma.client.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) throw new HttpError(404, 'Client not found.');

    const { serviceCategoryIds, ...data } = body;

    const client = await prisma.$transaction(async (tx) => {
      if (serviceCategoryIds !== undefined) {
        await tx.clientService.deleteMany({ where: { clientId: existing.id } });
        if (serviceCategoryIds.length > 0) {
          await tx.clientService.createMany({
            data: serviceCategoryIds.map((id) => ({
              clientId: existing.id,
              serviceCategoryId: id,
            })),
          });
        }
      }

      return tx.client.update({
        where: { id: existing.id },
        data,
        include: {
          services: { include: { serviceCategory: true } },
          _count: { select: { projects: true, followUps: true, documents: true } },
        },
      });
    });

    res.json({
      client: {
        ...client,
        serviceCategories: client.services.map((s) => s.serviceCategory),
      },
    });
  })
);

router.patch(
  '/:id/archive',
  asyncHandler(async (req, res) => {
    const existing = await prisma.client.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) throw new HttpError(404, 'Client not found.');

    const client = await prisma.client.update({
      where: { id: existing.id },
      data: { isArchived: true, archivedAt: new Date() },
    });
    res.json({ client });
  })
);

router.patch(
  '/:id/restore',
  asyncHandler(async (req, res) => {
    const existing = await prisma.client.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) throw new HttpError(404, 'Client not found.');

    const client = await prisma.client.update({
      where: { id: existing.id },
      data: { isArchived: false, archivedAt: null },
    });
    res.json({ client });
  })
);

export default router;
