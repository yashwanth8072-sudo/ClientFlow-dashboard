import { Router } from 'express';
import { z } from 'zod';
import { FollowUpChannel, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { startOfToday, endOfDaysFromNow } from '../lib/metrics.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

const router = Router();
router.use(requireAuth);

const followUpSchema = z.object({
  clientId: z.string().optional().nullable(),
  enquiryId: z.string().optional().nullable(),
  channel: z.nativeEnum(FollowUpChannel).default(FollowUpChannel.CALL),
  followUpDate: z.string().optional(),
  nextActionDate: z.string().optional().nullable(),
  discussionNotes: z.string().min(2).max(3000).trim(),
  nextAction: z.string().max(1000).trim().optional().nullable(),
  isCompleted: z.boolean().optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orgId = req.user!.organizationId;
    const filter = String(req.query.filter || 'all'); // all | overdue | upcoming | pending | completed
    const clientId = String(req.query.clientId || '').trim();
    const enquiryId = String(req.query.enquiryId || '').trim();
    const search = String(req.query.search || '').trim();

    const where: Prisma.FollowUpWhereInput = { organizationId: orgId };
    if (clientId) where.clientId = clientId;
    if (enquiryId) where.enquiryId = enquiryId;

    const today = startOfToday();
    const next7 = endOfDaysFromNow(7);

    if (filter === 'overdue') {
      where.isCompleted = false;
      where.nextActionDate = { lt: today };
    } else if (filter === 'upcoming') {
      where.isCompleted = false;
      where.nextActionDate = { gte: today, lte: next7 };
    } else if (filter === 'pending') {
      where.isCompleted = false;
    } else if (filter === 'completed') {
      where.isCompleted = true;
    }

    if (search) {
      where.OR = [
        { discussionNotes: { contains: search, mode: 'insensitive' } },
        { nextAction: { contains: search, mode: 'insensitive' } },
        { client: { companyName: { contains: search, mode: 'insensitive' } } },
        { enquiry: { companyName: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const followUps = await prisma.followUp.findMany({
      where,
      orderBy: [{ isCompleted: 'asc' }, { nextActionDate: 'asc' }, { followUpDate: 'desc' }],
      include: {
        client: { select: { id: true, companyName: true, contactName: true } },
        enquiry: {
          select: { id: true, enquiryCode: true, title: true, companyName: true },
        },
        createdBy: { select: { id: true, name: true, avatarInitials: true } },
      },
    });

    res.json({
      followUps: followUps.map((f) => ({
        ...f,
        isOverdue: Boolean(
          !f.isCompleted && f.nextActionDate && f.nextActionDate < today
        ),
      })),
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = followUpSchema.parse(req.body);
    if (!body.clientId && !body.enquiryId) {
      throw new HttpError(400, 'Link the follow-up to at least a client or an enquiry.');
    }

    const followUp = await prisma.followUp.create({
      data: {
        organizationId: req.user!.organizationId,
        clientId: body.clientId || null,
        enquiryId: body.enquiryId || null,
        createdById: req.user!.id,
        channel: body.channel,
        followUpDate: body.followUpDate ? new Date(body.followUpDate) : new Date(),
        nextActionDate: body.nextActionDate ? new Date(body.nextActionDate) : null,
        discussionNotes: body.discussionNotes,
        nextAction: body.nextAction || null,
        isCompleted: Boolean(body.isCompleted),
        completedAt: body.isCompleted ? new Date() : null,
      },
      include: {
        client: { select: { id: true, companyName: true, contactName: true } },
        enquiry: {
          select: { id: true, enquiryCode: true, title: true, companyName: true },
        },
        createdBy: { select: { id: true, name: true, avatarInitials: true } },
      },
    });

    res.status(201).json({ followUp });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const body = followUpSchema.partial().parse(req.body);
    const existing = await prisma.followUp.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) throw new HttpError(404, 'Follow-up record not found.');

    const updated = await prisma.followUp.update({
      where: { id: existing.id },
      data: {
        ...(body.clientId !== undefined ? { clientId: body.clientId || null } : {}),
        ...(body.enquiryId !== undefined ? { enquiryId: body.enquiryId || null } : {}),
        ...(body.channel ? { channel: body.channel } : {}),
        ...(body.followUpDate ? { followUpDate: new Date(body.followUpDate) } : {}),
        ...(body.nextActionDate !== undefined
          ? { nextActionDate: body.nextActionDate ? new Date(body.nextActionDate) : null }
          : {}),
        ...(body.discussionNotes ? { discussionNotes: body.discussionNotes } : {}),
        ...(body.nextAction !== undefined ? { nextAction: body.nextAction || null } : {}),
        ...(body.isCompleted !== undefined
          ? {
              isCompleted: body.isCompleted,
              completedAt: body.isCompleted ? new Date() : null,
            }
          : {}),
      },
      include: {
        client: { select: { id: true, companyName: true, contactName: true } },
        enquiry: {
          select: { id: true, enquiryCode: true, title: true, companyName: true },
        },
        createdBy: { select: { id: true, name: true, avatarInitials: true } },
      },
    });

    res.json({ followUp: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.followUp.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) throw new HttpError(404, 'Follow-up record not found.');
    await prisma.followUp.delete({ where: { id: existing.id } });
    res.json({ ok: true });
  })
);

export default router;
