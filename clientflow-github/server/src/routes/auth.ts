import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { config } from '../config.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

const router = Router();

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const loginSchema = z.object({
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(1),
});

const registerSchema = z.object({
  name: z.string().min(2).max(120).trim(),
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(8).max(128),
  organizationName: z.string().min(2).max(120).trim().optional(),
});

const profileSchema = z.object({
  name: z.string().min(2).max(120).trim(),
  jobTitle: z.string().max(120).trim().optional().nullable(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

router.get('/config', (_req, res) => {
  res.json({
    allowSelfRegistration: config.allowSelfRegistration,
    storageProvider: config.storageProvider,
  });
});

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: body.email },
      include: { organization: { select: { id: true, name: true, slug: true } } },
    });

    if (!user || !user.isActive) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = signToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        jobTitle: user.jobTitle,
        avatarInitials: user.avatarInitials,
        organizationId: user.organizationId,
        organization: user.organization,
      },
    });
  })
);

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    if (!config.allowSelfRegistration) {
      throw new HttpError(
        403,
        'Self-registration is disabled for internal workspace mode. Ask an Admin to invite you.'
      );
    }

    const body = registerSchema.parse(req.body);
    const exists = await prisma.user.findUnique({ where: { email: body.email } });
    if (exists) {
      throw new HttpError(409, 'An account with this email already exists.');
    }

    const slugBase = (body.organizationName || `${body.name}-workspace`)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const result = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: body.organizationName || `${body.name}'s Workspace`,
          slug: `${slugBase}-${Date.now().toString(36)}`,
        },
      });

      await tx.serviceCategory.createMany({
        data: [
          {
            organizationId: org.id,
            name: 'Website Development',
            slug: 'website-development',
            colorHex: '#15803D',
            icon: 'globe',
            isDefault: true,
            sortOrder: 1,
          },
          {
            organizationId: org.id,
            name: 'UI/UX Design',
            slug: 'ui-ux-design',
            colorHex: '#0F766E',
            icon: 'palette',
            isDefault: true,
            sortOrder: 2,
          },
          {
            organizationId: org.id,
            name: 'Software Development',
            slug: 'software-development',
            colorHex: '#1F2937',
            icon: 'code',
            isDefault: true,
            sortOrder: 3,
          },
          {
            organizationId: org.id,
            name: 'AI-Powered Solutions',
            slug: 'ai-powered-solutions',
            colorHex: '#16A34A',
            icon: 'sparkles',
            isDefault: true,
            sortOrder: 4,
          },
        ],
      });

      const user = await tx.user.create({
        data: {
          organizationId: org.id,
          name: body.name,
          email: body.email,
          passwordHash: await bcrypt.hash(body.password, 10),
          role: UserRole.ADMIN,
          jobTitle: 'Workspace Owner',
          avatarInitials: initialsFrom(body.name),
          lastLoginAt: new Date(),
        },
        include: { organization: { select: { id: true, name: true, slug: true } } },
      });

      return user;
    });

    const token = signToken(result);
    res.status(201).json({
      token,
      user: {
        id: result.id,
        name: result.name,
        email: result.email,
        role: result.role,
        jobTitle: result.jobTitle,
        avatarInitials: result.avatarInitials,
        organizationId: result.organizationId,
        organization: result.organization,
      },
    });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        jobTitle: true,
        avatarInitials: true,
        organizationId: true,
        lastLoginAt: true,
        createdAt: true,
        organization: { select: { id: true, name: true, slug: true, website: true } },
      },
    });
    if (!user) throw new HttpError(404, 'User not found.');
    res.json({ user });
  })
);

router.put(
  '/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = profileSchema.parse(req.body);
    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        name: body.name,
        jobTitle: body.jobTitle ?? null,
        avatarInitials: initialsFrom(body.name),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        jobTitle: true,
        avatarInitials: true,
        organizationId: true,
        organization: { select: { id: true, name: true, slug: true, website: true } },
      },
    });
    res.json({ user: updated });
  })
);

router.put(
  '/password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = passwordSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw new HttpError(404, 'User not found.');

    const valid = await bcrypt.compare(body.currentPassword, user.passwordHash);
    if (!valid) throw new HttpError(400, 'Current password is incorrect.');

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(body.newPassword, 10) },
    });
    res.json({ ok: true });
  })
);

export default router;
