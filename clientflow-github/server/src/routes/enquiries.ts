import { Router } from 'express';
import { z } from 'zod';
import {
  EnquirySource,
  EnquiryStatus,
  Prisma,
  ProjectPriority,
  ProjectStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { generateNextCode } from '../lib/metrics.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

const router = Router();
router.use(requireAuth);

const enquirySchema = z.object({
  title: z.string().min(2).max(160).trim(),
  companyName: z.string().min(2).max(160).trim(),
  contactName: z.string().min(2).max(120).trim(),
  email: z.string().email().trim().toLowerCase(),
  phone: z.string().max(40).trim().optional().nullable(),
  website: z.string().max(240).trim().optional().nullable(),
  source: z.nativeEnum(EnquirySource).default(EnquirySource.WEBSITE),
  status: z.nativeEnum(EnquiryStatus).default(EnquiryStatus.NEW),
  enquiryDate: z.string().optional(),
  estimatedValue: z.coerce.number().min(0).optional().nullable(),
  description: z.string().max(2000).trim().optional().nullable(),
  assignedToId: z.string().optional().nullable(),
  serviceCategoryIds: z.array(z.string()).optional(),
});

const convertSchema = z.object({
  existingClientId: z.string().optional().nullable(),
  createProject: z.boolean().default(false),
  projectTitle: z.string().min(2).max(160).trim().optional(),
  projectScope: z.string().max(2000).trim().optional(),
  serviceCategoryId: z.string().optional(),
  startDate: z.string().optional(),
  deadline: z.string().optional(),
  priority: z.nativeEnum(ProjectPriority).default(ProjectPriority.MEDIUM),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orgId = req.user!.organizationId;
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const source = String(req.query.source || '').trim();
    const categoryId = String(req.query.serviceCategoryId || '').trim();

    const where: Prisma.EnquiryWhereInput = { organizationId: orgId };
    if (status && status in EnquiryStatus) where.status = status as EnquiryStatus;
    if (source && source in EnquirySource) where.source = source as EnquirySource;
    if (categoryId) {
      where.requestedServices = { some: { serviceCategoryId: categoryId } };
    }
    if (search) {
      where.OR = [
        { enquiryCode: { contains: search, mode: 'insensitive' } },
        { title: { contains: search, mode: 'insensitive' } },
        { companyName: { contains: search, mode: 'insensitive' } },
        { contactName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const enquiries = await prisma.enquiry.findMany({
      where,
      orderBy: [{ enquiryDate: 'desc' }, { createdAt: 'desc' }],
      include: {
        requestedServices: { include: { serviceCategory: true } },
        assignedTo: { select: { id: true, name: true, avatarInitials: true } },
        convertedClient: { select: { id: true, companyName: true } },
        _count: { select: { followUps: true } },
      },
    });

    res.json({
      enquiries: enquiries.map((e) => ({
        ...e,
        estimatedValue: e.estimatedValue ? Number(e.estimatedValue) : null,
        serviceCategories: e.requestedServices.map((s) => s.serviceCategory),
      })),
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = enquirySchema.parse(req.body);
    const enquiryCode = await generateNextCode(req.user!.organizationId, 'enquiry');

    const enquiry = await prisma.enquiry.create({
      data: {
        organizationId: req.user!.organizationId,
        enquiryCode,
        title: body.title,
        companyName: body.companyName,
        contactName: body.contactName,
        email: body.email,
        phone: body.phone ?? null,
        website: body.website ?? null,
        source: body.source,
        status: body.status,
        enquiryDate: body.enquiryDate ? new Date(body.enquiryDate) : new Date(),
        estimatedValue: body.estimatedValue ?? null,
        description: body.description ?? null,
        assignedToId: body.assignedToId || req.user!.id,
        requestedServices: {
          create: (body.serviceCategoryIds || []).map((id) => ({
            serviceCategoryId: id,
          })),
        },
      },
      include: {
        requestedServices: { include: { serviceCategory: true } },
        assignedTo: { select: { id: true, name: true, avatarInitials: true } },
        _count: { select: { followUps: true } },
      },
    });

    res.status(201).json({
      enquiry: {
        ...enquiry,
        estimatedValue: enquiry.estimatedValue ? Number(enquiry.estimatedValue) : null,
        serviceCategories: enquiry.requestedServices.map((s) => s.serviceCategory),
      },
    });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const body = enquirySchema.partial().parse(req.body);
    const existing = await prisma.enquiry.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) throw new HttpError(404, 'Enquiry not found.');

    const { serviceCategoryIds, enquiryDate, ...data } = body;

    const enquiry = await prisma.$transaction(async (tx) => {
      if (serviceCategoryIds !== undefined) {
        await tx.enquiryService.deleteMany({ where: { enquiryId: existing.id } });
        if (serviceCategoryIds.length > 0) {
          await tx.enquiryService.createMany({
            data: serviceCategoryIds.map((id) => ({
              enquiryId: existing.id,
              serviceCategoryId: id,
            })),
          });
        }
      }

      return tx.enquiry.update({
        where: { id: existing.id },
        data: {
          ...data,
          ...(enquiryDate ? { enquiryDate: new Date(enquiryDate) } : {}),
        },
        include: {
          requestedServices: { include: { serviceCategory: true } },
          assignedTo: { select: { id: true, name: true, avatarInitials: true } },
          convertedClient: { select: { id: true, companyName: true } },
          _count: { select: { followUps: true } },
        },
      });
    });

    res.json({
      enquiry: {
        ...enquiry,
        estimatedValue: enquiry.estimatedValue ? Number(enquiry.estimatedValue) : null,
        serviceCategories: enquiry.requestedServices.map((s) => s.serviceCategory),
      },
    });
  })
);

router.post(
  '/:id/convert',
  asyncHandler(async (req, res) => {
    const body = convertSchema.parse(req.body);
    const orgId = req.user!.organizationId;

    const enquiry = await prisma.enquiry.findFirst({
      where: { id: req.params.id, organizationId: orgId },
      include: { requestedServices: true },
    });
    if (!enquiry) throw new HttpError(404, 'Enquiry not found.');

    const result = await prisma.$transaction(async (tx) => {
      let client;
      if (body.existingClientId) {
        client = await tx.client.findFirst({
          where: { id: body.existingClientId, organizationId: orgId },
        });
        if (!client) throw new HttpError(404, 'Selected client not found.');
      } else if (enquiry.convertedClientId) {
        client = await tx.client.findUnique({
          where: { id: enquiry.convertedClientId },
        });
      }

      if (!client) {
        client = await tx.client.create({
          data: {
            organizationId: orgId,
            companyName: enquiry.companyName,
            contactName: enquiry.contactName,
            email: enquiry.email,
            phone: enquiry.phone,
            website: enquiry.website,
            serviceRequirements: enquiry.description,
            notes: `Converted from ${enquiry.enquiryCode} (${enquiry.source}).`,
            services: {
              create: enquiry.requestedServices.map((s) => ({
                serviceCategoryId: s.serviceCategoryId,
              })),
            },
          },
        });
      }

      // Preserve complete communication history on the new Client profile
      await tx.followUp.updateMany({
        where: { enquiryId: enquiry.id, clientId: null },
        data: { clientId: client.id },
      });

      let project = null;
      if (body.createProject) {
        let catId =
          body.serviceCategoryId || enquiry.requestedServices[0]?.serviceCategoryId;
        if (!catId) {
          const firstCat = await tx.serviceCategory.findFirst({
            where: { organizationId: orgId },
            orderBy: { sortOrder: 'asc' },
          });
          if (!firstCat) {
            throw new HttpError(400, 'Please create a service category first.');
          }
          catId = firstCat.id;
        }

        const existingCodes = await tx.project.findMany({
          where: { organizationId: orgId },
          select: { projectCode: true },
        });
        let maxNum = 1000;
        for (const r of existingCodes) {
          const n = Number(r.projectCode.replace('PRJ-', ''));
          if (Number.isFinite(n) && n > maxNum) maxNum = n;
        }

        const start = body.startDate ? new Date(body.startDate) : new Date();
        const defaultDeadline = new Date(start);
        defaultDeadline.setDate(defaultDeadline.getDate() + 45);

        project = await tx.project.create({
          data: {
            organizationId: orgId,
            projectCode: `PRJ-${maxNum + 1}`,
            title: body.projectTitle || enquiry.title,
            scope: body.projectScope || enquiry.description || enquiry.title,
            description: `Initiated from enquiry ${enquiry.enquiryCode}.`,
            clientId: client.id,
            serviceCategoryId: catId,
            ownerId: enquiry.assignedToId || req.user!.id,
            startDate: start,
            deadline: body.deadline ? new Date(body.deadline) : defaultDeadline,
            priority: body.priority,
            status: ProjectStatus.PLANNING,
            budget: enquiry.estimatedValue,
            sourceEnquiryId: enquiry.id,
          },
        });
      }

      const updatedEnquiry = await tx.enquiry.update({
        where: { id: enquiry.id },
        data: {
          status: EnquiryStatus.CONVERTED,
          convertedClientId: client.id,
        },
        include: {
          convertedClient: { select: { id: true, companyName: true } },
          requestedServices: { include: { serviceCategory: true } },
        },
      });

      return { enquiry: updatedEnquiry, client, project };
    });

    res.json(result);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.enquiry.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) throw new HttpError(404, 'Enquiry not found.');
    await prisma.enquiry.delete({ where: { id: existing.id } });
    res.json({ ok: true });
  })
);

export default router;
