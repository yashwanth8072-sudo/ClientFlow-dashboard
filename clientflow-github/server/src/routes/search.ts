import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim();
    const orgId = req.user!.organizationId;

    if (!q || q.length < 2) {
      res.json({ clients: [], enquiries: [], projects: [], documents: [] });
      return;
    }

    const [clients, enquiries, projects, documents] = await Promise.all([
      prisma.client.findMany({
        where: {
          organizationId: orgId,
          OR: [
            { companyName: { contains: q, mode: 'insensitive' } },
            { contactName: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, companyName: true, contactName: true, isArchived: true },
        take: 5,
      }),
      prisma.enquiry.findMany({
        where: {
          organizationId: orgId,
          OR: [
            { enquiryCode: { contains: q, mode: 'insensitive' } },
            { title: { contains: q, mode: 'insensitive' } },
            { companyName: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, enquiryCode: true, title: true, companyName: true, status: true },
        take: 5,
      }),
      prisma.project.findMany({
        where: {
          organizationId: orgId,
          OR: [
            { projectCode: { contains: q, mode: 'insensitive' } },
            { title: { contains: q, mode: 'insensitive' } },
            { client: { companyName: { contains: q, mode: 'insensitive' } } },
          ],
        },
        select: {
          id: true,
          projectCode: true,
          title: true,
          status: true,
          client: { select: { companyName: true } },
        },
        take: 5,
      }),
      prisma.document.findMany({
        where: {
          organizationId: orgId,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { originalName: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, title: true, category: true, projectId: true },
        take: 5,
      }),
    ]);

    res.json({ clients, enquiries, projects, documents });
  })
);

export default router;
