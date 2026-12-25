import { Router } from 'express';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

const router = Router();
router.use(requireAuth);

const categorySchema = z.object({
  name: z.string().min(2).max(80).trim(),
  description: z.string().max(300).trim().optional().nullable(),
  colorHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  icon: z.string().max(40).optional(),
});

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const categories = await prisma.serviceCategory.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: { select: { projects: true, clients: true, enquiries: true } },
      },
    });
    res.json({ categories });
  })
);

router.post(
  '/',
  requireRole(UserRole.ADMIN, UserRole.MANAGER),
  asyncHandler(async (req, res) => {
    const body = categorySchema.parse(req.body);
    const slug = toSlug(body.name);
    const maxOrder = await prisma.serviceCategory.aggregate({
      where: { organizationId: req.user!.organizationId },
      _max: { sortOrder: true },
    });

    const category = await prisma.serviceCategory.create({
      data: {
        organizationId: req.user!.organizationId,
        name: body.name,
        slug,
        description: body.description ?? null,
        colorHex: body.colorHex || '#16A34A',
        icon: body.icon || 'layers',
        sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      },
    });
    res.status(201).json({ category });
  })
);

router.patch(
  '/:id',
  requireRole(UserRole.ADMIN, UserRole.MANAGER),
  asyncHandler(async (req, res) => {
    const body = categorySchema.partial().parse(req.body);
    const existing = await prisma.serviceCategory.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) throw new HttpError(404, 'Service category not found.');

    const updated = await prisma.serviceCategory.update({
      where: { id: existing.id },
      data: {
        ...(body.name ? { name: body.name, slug: toSlug(body.name) } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.colorHex ? { colorHex: body.colorHex } : {}),
        ...(body.icon ? { icon: body.icon } : {}),
      },
    });
    res.json({ category: updated });
  })
);

router.delete(
  '/:id',
  requireRole(UserRole.ADMIN),
  asyncHandler(async (req, res) => {
    const existing = await prisma.serviceCategory.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
      include: { _count: { select: { projects: true } } },
    });
    if (!existing) throw new HttpError(404, 'Service category not found.');
    if (existing._count.projects > 0) {
      throw new HttpError(
        400,
        `Cannot delete "${existing.name}" because ${existing._count.projects} project(s) use it.`
      );
    }
    await prisma.serviceCategory.delete({ where: { id: existing.id } });
    res.json({ ok: true });
  })
);

export default router;
