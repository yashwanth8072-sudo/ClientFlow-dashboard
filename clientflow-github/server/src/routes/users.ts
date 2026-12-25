import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

const router = Router();
router.use(requireAuth);

const createUserSchema = z.object({
  name: z.string().min(2).max(120).trim(),
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(8).max(128),
  role: z.nativeEnum(UserRole).default(UserRole.STAFF),
  jobTitle: z.string().max(120).trim().optional().nullable(),
});

const updateUserSchema = z.object({
  name: z.string().min(2).max(120).trim().optional(),
  role: z.nativeEnum(UserRole).optional(),
  jobTitle: z.string().max(120).trim().optional().nullable(),
  isActive: z.boolean().optional(),
});

const updateOrgSchema = z.object({
  name: z.string().min(2).max(120).trim(),
  website: z.string().max(240).trim().optional().nullable(),
});

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return (parts[0] || 'U').slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const users = await prisma.user.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        jobTitle: true,
        avatarInitials: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
    res.json({ users });
  })
);

router.post(
  '/',
  requireRole(UserRole.ADMIN),
  asyncHandler(async (req, res) => {
    const body = createUserSchema.parse(req.body);
    const user = await prisma.user.create({
      data: {
        organizationId: req.user!.organizationId,
        name: body.name,
        email: body.email,
        passwordHash: await bcrypt.hash(body.password, 10),
        role: body.role,
        jobTitle: body.jobTitle ?? null,
        avatarInitials: initials(body.name),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        jobTitle: true,
        avatarInitials: true,
        isActive: true,
        createdAt: true,
      },
    });
    res.status(201).json({ user });
  })
);

router.patch(
  '/:id',
  requireRole(UserRole.ADMIN),
  asyncHandler(async (req, res) => {
    const body = updateUserSchema.parse(req.body);
    const existing = await prisma.user.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) throw new HttpError(404, 'Team member not found.');

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        ...(body.name
          ? { name: body.name, avatarInitials: initials(body.name) }
          : {}),
        ...(body.role ? { role: body.role } : {}),
        ...(body.jobTitle !== undefined ? { jobTitle: body.jobTitle } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        jobTitle: true,
        avatarInitials: true,
        isActive: true,
        lastLoginAt: true,
      },
    });
    res.json({ user: updated });
  })
);

router.put(
  '/organization/current',
  requireRole(UserRole.ADMIN),
  asyncHandler(async (req, res) => {
    const body = updateOrgSchema.parse(req.body);
    const organization = await prisma.organization.update({
      where: { id: req.user!.organizationId },
      data: { name: body.name, website: body.website ?? null },
      select: { id: true, name: true, slug: true, website: true },
    });
    res.json({ organization });
  })
);

export default router;
