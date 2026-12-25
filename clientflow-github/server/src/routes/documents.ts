import crypto from 'node:crypto';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { DocumentCategory, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import {
  deleteStoredFile,
  readStoredFileStream,
  saveUploadedFile,
} from '../lib/storage.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadSingle } from '../middleware/upload.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';

const router = Router();
router.use(requireAuth);

const uploadMetaSchema = z.object({
  title: z.string().min(1).max(160).trim().optional(),
  projectId: z.string().optional().nullable(),
  clientId: z.string().optional().nullable(),
  category: z.nativeEnum(DocumentCategory).default(DocumentCategory.REFERENCE),
  notes: z.string().max(1000).trim().optional().nullable(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orgId = req.user!.organizationId;
    const search = String(req.query.search || '').trim();
    const category = String(req.query.category || '').trim();
    const projectId = String(req.query.projectId || '').trim();
    const clientId = String(req.query.clientId || '').trim();

    const where: Prisma.DocumentWhereInput = { organizationId: orgId };
    if (category && category in DocumentCategory)
      where.category = category as DocumentCategory;
    if (projectId) where.projectId = projectId;
    if (clientId) where.clientId = clientId;
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { originalName: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
      ];
    }

    const documents = await prisma.document.findMany({
      where,
      orderBy: { uploadedAt: 'desc' },
      include: {
        project: { select: { id: true, projectCode: true, title: true } },
        client: { select: { id: true, companyName: true } },
        uploadedBy: { select: { id: true, name: true, avatarInitials: true } },
      },
    });

    res.json({ documents });
  })
);

router.post(
  '/upload',
  (req, res, next) => {
    uploadSingle(req, res, (err) => {
      if (err) return next(err);
      next();
    });
  },
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new HttpError(400, 'Please attach a file using the "file" field.');
    }

    const meta = uploadMetaSchema.parse(req.body);
    const orgId = req.user!.organizationId;

    let resolvedClientId = meta.clientId || null;
    if (meta.projectId) {
      const project = await prisma.project.findFirst({
        where: { id: meta.projectId, organizationId: orgId },
        select: { id: true, clientId: true },
      });
      if (!project) throw new HttpError(404, 'Selected project not found.');
      if (!resolvedClientId) resolvedClientId = project.clientId;
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    const safeName = path
      .basename(req.file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .slice(0, 48);
    const storageKey = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}${ext}`;

    const stored = await saveUploadedFile(
      req.file.buffer,
      storageKey,
      req.file.mimetype
    );

    const document = await prisma.document.create({
      data: {
        organizationId: orgId,
        projectId: meta.projectId || null,
        clientId: resolvedClientId,
        uploadedById: req.user!.id,
        title: meta.title || req.file.originalname,
        originalName: req.file.originalname,
        storageKey: stored.storageKey,
        storageUrl: stored.storageUrl,
        storageProvider: stored.storageProvider,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        category: meta.category,
        notes: meta.notes || null,
      },
      include: {
        project: { select: { id: true, projectCode: true, title: true } },
        client: { select: { id: true, companyName: true } },
        uploadedBy: { select: { id: true, name: true, avatarInitials: true } },
      },
    });

    res.status(201).json({ document });
  })
);

router.get(
  '/:id/download',
  asyncHandler(async (req, res) => {
    const doc = await prisma.document.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!doc) throw new HttpError(404, 'Document not found.');

    const stream = await readStoredFileStream(doc.storageKey, doc.storageProvider);
    const inline = req.query.inline === 'true';
    const disposition = inline ? 'inline' : 'attachment';

    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${encodeURIComponent(doc.originalName)}"`
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    stream.pipe(res);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const doc = await prisma.document.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!doc) throw new HttpError(404, 'Document not found.');

    await deleteStoredFile(doc.storageKey, doc.storageProvider);
    await prisma.document.delete({ where: { id: doc.id } });
    res.json({ ok: true });
  })
);

export default router;
