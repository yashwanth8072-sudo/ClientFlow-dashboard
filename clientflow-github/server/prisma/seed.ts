import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import {
  PrismaClient,
  UserRole,
  EnquirySource,
  EnquiryStatus,
  FollowUpChannel,
  ProjectPriority,
  ProjectStatus,
  MilestoneStatus,
  DocumentCategory,
  StorageProvider,
} from '@prisma/client';

const prisma = new PrismaClient();

function daysFromNow(offset: number): Date {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d;
}

function monthsAgo(offset: number, day = 15): Date {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - offset);
  d.setDate(Math.min(day, 28));
  d.setHours(10, 0, 0, 0);
  return d;
}

async function ensureSampleFiles() {
  const uploadDir = path.resolve(process.cwd(), 'uploads');
  fs.mkdirSync(uploadDir, { recursive: true });

  const files = [
    {
      key: 'seed-northstar-proposal.txt',
      content:
        'BASIXERA TECH — Proposal Document\nClient: Northstar Logistics\nScope: Fleet Portal Web Platform & Real-Time Shipment Dashboard\nEstimated Timeline: 14 Weeks\nKey Deliverables: UX Wireframes, React SPA, REST API, Role-based Analytics.\n',
    },
    {
      key: 'seed-kavera-architecture.txt',
      content:
        'BASIXERA TECH — Technical Architecture Brief\nClient: Kavera Health Systems\nScope: AI Patient Triage Assistant\nComponents: RAG Pipeline, Clinician Review Queue, Audit Logging, Guardrails.\n',
    },
    {
      key: 'seed-solis-design-spec.txt',
      content:
        'BASIXERA TECH — UI/UX Design Specification\nClient: Solis Retail Group\nScope: Omnichannel Storefront Design System\nDeliverables: Figma Token Library, 42 Responsive Screens, Accessibility Audit (WCAG AA).\n',
    },
    {
      key: 'seed-meridian-contract.txt',
      content:
        'BASIXERA TECH — Statement of Work (Signed)\nClient: Meridian FinTech\nProject: Automated Reconciliation Engine\nMilestones: Discovery, Core Ledger Sync, Exception Dashboard, UAT Sign-off.\n',
    },
  ];

  for (const f of files) {
    const filePath = path.join(uploadDir, f.key);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, f.content, 'utf8');
    }
    f.content = f.content;
  }

  return files.map((f) => ({
    ...f,
    size: Buffer.byteLength(f.content, 'utf8'),
  }));
}

async function main() {
  console.log('Seeding ClientFlow PostgreSQL database for BASIXERA TECH...');

  const org = await prisma.organization.upsert({
    where: { slug: 'basixera-tech' },
    update: {},
    create: {
      name: 'BASIXERA TECH',
      slug: 'basixera-tech',
      website: 'https://basixeratech.com',
    },
  });

  // Check if already seeded (idempotent guard)
  const existingClients = await prisma.client.count({
    where: { organizationId: org.id },
  });
  if (existingClients > 0) {
    console.log(
      `Database already contains ${existingClients} clients for ${org.name}. Skipping seed.`
    );
    return;
  }

  // ---------------------------------------------------------------------------
  // Users (demo accounts documented in README)
  // ---------------------------------------------------------------------------
  const adminHash = await bcrypt.hash('Basixera@2026', 10);
  const managerHash = await bcrypt.hash('Manager@2026', 10);
  const staffHash = await bcrypt.hash('Staff@2026', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@basixeratech.com' },
    update: {},
    create: {
      organizationId: org.id,
      name: 'Arjun Nair',
      email: 'admin@basixeratech.com',
      passwordHash: adminHash,
      role: UserRole.ADMIN,
      jobTitle: 'Operations Lead',
      avatarInitials: 'AN',
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: 'priya.menon@basixeratech.com' },
    update: {},
    create: {
      organizationId: org.id,
      name: 'Priya Menon',
      email: 'priya.menon@basixeratech.com',
      passwordHash: managerHash,
      role: UserRole.MANAGER,
      jobTitle: 'Project Manager',
      avatarInitials: 'PM',
    },
  });

  const staff = await prisma.user.upsert({
    where: { email: 'rohan.das@basixeratech.com' },
    update: {},
    create: {
      organizationId: org.id,
      name: 'Rohan Das',
      email: 'rohan.das@basixeratech.com',
      passwordHash: staffHash,
      role: UserRole.STAFF,
      jobTitle: 'Delivery Engineer',
      avatarInitials: 'RD',
    },
  });

  // ---------------------------------------------------------------------------
  // Service Categories (the 4 named BASIXERA TECH services)
  // ---------------------------------------------------------------------------
  const webDev = await prisma.serviceCategory.create({
    data: {
      organizationId: org.id,
      name: 'Website Development',
      slug: 'website-development',
      description: 'Marketing sites, corporate portals, e-commerce storefronts, and headless CMS builds.',
      colorHex: '#15803D',
      icon: 'globe',
      isDefault: true,
      sortOrder: 1,
    },
  });

  const uiux = await prisma.serviceCategory.create({
    data: {
      organizationId: org.id,
      name: 'UI/UX Design',
      slug: 'ui-ux-design',
      description: 'Product research, wireframes, design systems, interactive prototypes, and UX audits.',
      colorHex: '#0F766E',
      icon: 'palette',
      isDefault: true,
      sortOrder: 2,
    },
  });

  const software = await prisma.serviceCategory.create({
    data: {
      organizationId: org.id,
      name: 'Software Development',
      slug: 'software-development',
      description: 'Custom web platforms, internal ERP/CRM software, APIs, and cloud integrations.',
      colorHex: '#1F2937',
      icon: 'code',
      isDefault: true,
      sortOrder: 3,
    },
  });

  const aiSolutions = await prisma.serviceCategory.create({
    data: {
      organizationId: org.id,
      name: 'AI-Powered Solutions',
      slug: 'ai-powered-solutions',
      description: 'LLM assistants, workflow automation, document intelligence, and predictive analytics.',
      colorHex: '#16A34A',
      icon: 'sparkles',
      isDefault: true,
      sortOrder: 4,
    },
  });

  // ---------------------------------------------------------------------------
  // Clients (6 active + 1 archived to demonstrate soft-archive preservation)
  // ---------------------------------------------------------------------------
  const northstar = await prisma.client.create({
    data: {
      organizationId: org.id,
      companyName: 'Northstar Logistics',
      contactName: 'Vikram Kulkarni',
      email: 'vikram@northstarlogistics.in',
      phone: '+91 98450 11220',
      website: 'https://northstarlogistics.in',
      industry: 'Supply Chain & Freight',
      address: 'Bengaluru, Karnataka',
      serviceRequirements: 'Fleet booking web portal, live shipment tracking dashboard, and mobile-first dispatcher views.',
      notes: 'Long-term partner; weekly Friday status sync at 3:00 PM IST.',
      createdAt: monthsAgo(6, 10),
      services: { create: [{ serviceCategoryId: webDev.id }, { serviceCategoryId: software.id }] },
    },
  });

  const kavera = await prisma.client.create({
    data: {
      organizationId: org.id,
      companyName: 'Kavera Health Systems',
      contactName: 'Dr. Meera Subramanian',
      email: 'meera.s@kaverahealth.com',
      phone: '+91 98841 44012',
      website: 'https://kaverahealth.com',
      industry: 'Healthcare',
      address: 'Chennai, Tamil Nadu',
      serviceRequirements: 'AI-assisted patient intake triage tool with clinician review queue and audit trail.',
      notes: 'Strict privacy compliance review required before staging sign-off.',
      createdAt: monthsAgo(5, 18),
      services: { create: [{ serviceCategoryId: aiSolutions.id }, { serviceCategoryId: uiux.id }] },
    },
  });

  const solis = await prisma.client.create({
    data: {
      organizationId: org.id,
      companyName: 'Solis Retail Group',
      contactName: 'Ananya Rao',
      email: 'ananya@solisretail.co',
      phone: '+91 90081 77823',
      website: 'https://solisretail.co',
      industry: 'E-Commerce & Retail',
      address: 'Hyderabad, Telangana',
      serviceRequirements: 'Unified design system for web and mobile storefront plus checkout conversion redesign.',
      notes: 'Prefers Figma Loom walkthroughs prior to dev handoff.',
      createdAt: monthsAgo(4, 5),
      services: { create: [{ serviceCategoryId: uiux.id }, { serviceCategoryId: webDev.id }] },
    },
  });

  const meridian = await prisma.client.create({
    data: {
      organizationId: org.id,
      companyName: 'Meridian FinTech',
      contactName: 'Kabir Mehta',
      email: 'kabir.mehta@meridianfintech.io',
      phone: '+91 98200 66341',
      website: 'https://meridianfintech.io',
      industry: 'Financial Services',
      address: 'Mumbai, Maharashtra',
      serviceRequirements: 'Custom ledger reconciliation software with automated exception flags and CSV exports.',
      notes: 'CTO attends milestone reviews; prefers concise bullet summaries.',
      createdAt: monthsAgo(3, 12),
      services: { create: [{ serviceCategoryId: software.id }] },
    },
  });

  const greenpeak = await prisma.client.create({
    data: {
      organizationId: org.id,
      companyName: 'GreenPeak Energy',
      contactName: 'Siddharth Verma',
      email: 's.verma@greenpeak.energy',
      phone: '+91 97170 22918',
      website: 'https://greenpeak.energy',
      industry: 'Clean Energy',
      address: 'Pune, Maharashtra',
      serviceRequirements: 'Corporate brand website with interactive solar ROI calculator and lead capture.',
      notes: 'Phase 2 AI chatbot planned after launch.',
      createdAt: monthsAgo(2, 8),
      services: { create: [{ serviceCategoryId: webDev.id }, { serviceCategoryId: aiSolutions.id }] },
    },
  });

  const civicgrid = await prisma.client.create({
    data: {
      organizationId: org.id,
      companyName: 'CivicGrid Analytics',
      contactName: 'Nisha Thomas',
      email: 'nisha@civicgrid.org',
      phone: '+91 94440 55109',
      website: 'https://civicgrid.org',
      industry: 'GovTech & Data',
      address: 'Kochi, Kerala',
      serviceRequirements: 'AI document extraction pipeline for tender PDFs and policy summaries.',
      notes: 'Grant-funded project; monthly deliverable reports needed.',
      createdAt: monthsAgo(1, 3),
      services: { create: [{ serviceCategoryId: aiSolutions.id }] },
    },
  });

  const amberline = await prisma.client.create({
    data: {
      organizationId: org.id,
      companyName: 'Amberline Events',
      contactName: 'Devika Iyer',
      email: 'devika@amberlineevents.in',
      phone: '+91 98409 30112',
      website: 'https://amberlineevents.in',
      industry: 'Hospitality & Events',
      address: 'Coimbatore, Tamil Nadu',
      serviceRequirements: 'Event ticketing website refresh and exhibitor portal.',
      notes: 'Archived after successful Q3 handoff; kept for historical reporting.',
      isArchived: true,
      archivedAt: monthsAgo(0, 5),
      createdAt: monthsAgo(7, 14),
      services: { create: [{ serviceCategoryId: webDev.id }] },
    },
  });

  // ---------------------------------------------------------------------------
  // Enquiries (covering all 5 statuses & multiple sources across months)
  // ---------------------------------------------------------------------------
  const enq1 = await prisma.enquiry.create({
    data: {
      organizationId: org.id,
      enquiryCode: 'ENQ-2001',
      title: 'B2B Partner Ordering Portal',
      companyName: 'Vanguard Hardware Co.',
      contactName: 'Rakesh Joshi',
      email: 'rakesh@vanguardhw.com',
      phone: '+91 98111 23456',
      website: 'https://vanguardhw.com',
      source: EnquirySource.WEBSITE,
      status: EnquiryStatus.NEW,
      enquiryDate: daysFromNow(-2),
      estimatedValue: 18500,
      description: 'Looking to replace spreadsheet ordering with a self-service dealer portal.',
      assignedToId: admin.id,
      requestedServices: { create: [{ serviceCategoryId: software.id }, { serviceCategoryId: uiux.id }] },
    },
  });

  const enq2 = await prisma.enquiry.create({
    data: {
      organizationId: org.id,
      enquiryCode: 'ENQ-2002',
      title: 'AI Support Ticket Classifier',
      companyName: 'PulseDesk SaaS',
      contactName: 'Tanvi Kapoor',
      email: 'tanvi@pulsedesk.io',
      phone: '+91 98222 87654',
      website: 'https://pulsedesk.io',
      source: EnquirySource.LINKEDIN,
      status: EnquiryStatus.NEW,
      enquiryDate: daysFromNow(-4),
      estimatedValue: 24000,
      description: 'Wants automated routing, sentiment tagging, and reply drafts for 4,000 monthly tickets.',
      assignedToId: manager.id,
      requestedServices: { create: [{ serviceCategoryId: aiSolutions.id }] },
    },
  });

  const enq3 = await prisma.enquiry.create({
    data: {
      organizationId: org.id,
      enquiryCode: 'ENQ-2003',
      title: 'Brand Website & Product Launch Site',
      companyName: 'Lumina Robotics',
      contactName: 'Arvind Krishnan',
      email: 'arvind@luminarobotics.ai',
      phone: '+91 98455 90123',
      source: EnquirySource.REFERRAL,
      status: EnquiryStatus.CONTACTED,
      enquiryDate: daysFromNow(-9),
      estimatedValue: 12000,
      description: 'Referred by Northstar Logistics. Needs interactive launch site ahead of trade expo.',
      assignedToId: manager.id,
      requestedServices: { create: [{ serviceCategoryId: webDev.id }, { serviceCategoryId: uiux.id }] },
    },
  });

  await prisma.enquiry.create({
    data: {
      organizationId: org.id,
      enquiryCode: 'ENQ-2004',
      title: 'Mobile Clinic App UX Redesign',
      companyName: 'MediReach Trust',
      contactName: 'Sneha Paul',
      email: 'sneha@medireach.org',
      phone: '+91 94430 67890',
      source: EnquirySource.EVENT,
      status: EnquiryStatus.PROPOSAL_SENT,
      enquiryDate: daysFromNow(-16),
      estimatedValue: 14500,
      description: 'Proposal submitted covering field nurse workflows, offline sync states, and Figma kit.',
      assignedToId: admin.id,
      requestedServices: { create: [{ serviceCategoryId: uiux.id }] },
    },
  });

  const enq5 = await prisma.enquiry.create({
    data: {
      organizationId: org.id,
      enquiryCode: 'ENQ-2005',
      title: 'AI Tender Document Parser',
      companyName: 'CivicGrid Analytics',
      contactName: 'Nisha Thomas',
      email: 'nisha@civicgrid.org',
      source: EnquirySource.REFERRAL,
      status: EnquiryStatus.CONVERTED,
      enquiryDate: monthsAgo(1, 2),
      estimatedValue: 28000,
      description: 'Converted directly to active AI-Powered Solutions build.',
      convertedClientId: civicgrid.id,
      assignedToId: admin.id,
      requestedServices: { create: [{ serviceCategoryId: aiSolutions.id }] },
    },
  });

  await prisma.enquiry.create({
    data: {
      organizationId: org.id,
      enquiryCode: 'ENQ-2006',
      title: 'Solar ROI Marketing Platform',
      companyName: 'GreenPeak Energy',
      contactName: 'Siddharth Verma',
      email: 's.verma@greenpeak.energy',
      source: EnquirySource.WEBSITE,
      status: EnquiryStatus.CONVERTED,
      enquiryDate: monthsAgo(2, 4),
      estimatedValue: 16000,
      description: 'Converted to Website Development project after discovery session.',
      convertedClientId: greenpeak.id,
      assignedToId: manager.id,
      requestedServices: { create: [{ serviceCategoryId: webDev.id }] },
    },
  });

  await prisma.enquiry.create({
    data: {
      organizationId: org.id,
      enquiryCode: 'ENQ-2007',
      title: 'Legacy Payroll Migration',
      companyName: 'Crestline Textiles',
      contactName: 'Manoj Gupta',
      email: 'manoj@crestlinetextiles.com',
      source: EnquirySource.COLD_OUTREACH,
      status: EnquiryStatus.LOST,
      enquiryDate: monthsAgo(3, 19),
      estimatedValue: 22000,
      description: 'Client paused budget until next fiscal year.',
      assignedToId: staff.id,
      requestedServices: { create: [{ serviceCategoryId: software.id }] },
    },
  });

  // Additional historical enquiries for richer monthly trend chart
  await prisma.enquiry.createMany({
    data: [
      {
        organizationId: org.id,
        enquiryCode: 'ENQ-2008',
        title: 'Storefront Redesign Discovery',
        companyName: 'Solis Retail Group',
        contactName: 'Ananya Rao',
        email: 'ananya@solisretail.co',
        source: EnquirySource.WEBSITE,
        status: EnquiryStatus.CONVERTED,
        enquiryDate: monthsAgo(4, 2),
        estimatedValue: 19000,
        convertedClientId: solis.id,
        assignedToId: manager.id,
      },
      {
        organizationId: org.id,
        enquiryCode: 'ENQ-2009',
        title: 'Clinical AI Triage Scoping',
        companyName: 'Kavera Health Systems',
        contactName: 'Dr. Meera Subramanian',
        email: 'meera.s@kaverahealth.com',
        source: EnquirySource.LINKEDIN,
        status: EnquiryStatus.CONVERTED,
        enquiryDate: monthsAgo(5, 11),
        estimatedValue: 35000,
        convertedClientId: kavera.id,
        assignedToId: admin.id,
      },
      {
        organizationId: org.id,
        enquiryCode: 'ENQ-2010',
        title: 'Fleet Dispatch Platform Inquiry',
        companyName: 'Northstar Logistics',
        contactName: 'Vikram Kulkarni',
        email: 'vikram@northstarlogistics.in',
        source: EnquirySource.REFERRAL,
        status: EnquiryStatus.CONVERTED,
        enquiryDate: monthsAgo(6, 7),
        estimatedValue: 42000,
        convertedClientId: northstar.id,
        assignedToId: admin.id,
      },
      {
        organizationId: org.id,
        enquiryCode: 'ENQ-2011',
        title: 'Warehouse IoT Monitoring Portal',
        companyName: 'HarborChain Freight',
        contactName: 'Deepak Nair',
        email: 'deepak@harborchain.in',
        source: EnquirySource.COLD_OUTREACH,
        status: EnquiryStatus.PROPOSAL_SENT,
        enquiryDate: daysFromNow(-6),
        estimatedValue: 31000,
        assignedToId: admin.id,
      },
      {
        organizationId: org.id,
        enquiryCode: 'ENQ-2012',
        title: 'Executive Analytics Website',
        companyName: 'Peakline Advisors',
        contactName: 'Ritu Sharma',
        email: 'ritu@peakline.co',
        source: EnquirySource.WEBSITE,
        status: EnquiryStatus.NEW,
        enquiryDate: daysFromNow(-1),
        estimatedValue: 9500,
        assignedToId: staff.id,
      },
    ],
  });

  // ---------------------------------------------------------------------------
  // Projects across all 5 statuses & all 4 service categories
  // ---------------------------------------------------------------------------
  const prj1 = await prisma.project.create({
    data: {
      organizationId: org.id,
      projectCode: 'PRJ-1001',
      title: 'Northstar Fleet Portal v2',
      scope: 'Full-stack dispatch dashboard, live route tracking, role-based access, and invoice export.',
      description: 'Unified logistics command portal replacing 3 legacy spreadsheets and email chains.',
      clientId: northstar.id,
      serviceCategoryId: software.id,
      ownerId: manager.id,
      startDate: monthsAgo(2, 1),
      deadline: daysFromNow(4), // upcoming within 7 days!
      priority: ProjectPriority.URGENT,
      status: ProjectStatus.IN_PROGRESS,
      budget: 42000,
      progressPercent: 67,
    },
  });

  const prj2 = await prisma.project.create({
    data: {
      organizationId: org.id,
      projectCode: 'PRJ-1002',
      title: 'Kavera AI Triage Assistant',
      scope: 'Clinician-in-the-loop LLM intake triage assistant with RAG protocol citations.',
      description: 'Reduces average patient intake review time while preserving full human sign-off.',
      clientId: kavera.id,
      serviceCategoryId: aiSolutions.id,
      ownerId: admin.id,
      startDate: monthsAgo(1, 14),
      deadline: daysFromNow(18),
      priority: ProjectPriority.HIGH,
      status: ProjectStatus.IN_PROGRESS,
      budget: 35000,
      progressPercent: 50,
    },
  });

  const prj3 = await prisma.project.create({
    data: {
      organizationId: org.id,
      projectCode: 'PRJ-1003',
      title: 'Solis Omnichannel Design System',
      scope: 'Component library, dark/light tokens, responsive checkout flows, and WCAG AA specs.',
      description: 'Cohesive UI/UX system shared by Solis web storefront and mobile app teams.',
      clientId: solis.id,
      serviceCategoryId: uiux.id,
      ownerId: manager.id,
      startDate: monthsAgo(1, 5),
      deadline: daysFromNow(2), // upcoming within 7 days!
      priority: ProjectPriority.HIGH,
      status: ProjectStatus.UNDER_REVIEW,
      budget: 19000,
      progressPercent: 80,
    },
  });

  const prj4 = await prisma.project.create({
    data: {
      organizationId: org.id,
      projectCode: 'PRJ-1004',
      title: 'Meridian Reconciliation Engine',
      scope: 'Automated bank feed parser, anomaly alerts, exception workflow, and CSV/PDF reporting.',
      description: 'Internal financial ops software cutting daily reconciliation from 4 hours to 20 minutes.',
      clientId: meridian.id,
      serviceCategoryId: software.id,
      ownerId: staff.id,
      startDate: monthsAgo(1, 20),
      deadline: daysFromNow(-3), // overdue to showcase alert visibility!
      priority: ProjectPriority.URGENT,
      status: ProjectStatus.IN_PROGRESS,
      budget: 29500,
      progressPercent: 40,
    },
  });

  const prj5 = await prisma.project.create({
    data: {
      organizationId: org.id,
      projectCode: 'PRJ-1005',
      title: 'GreenPeak Solar ROI Website',
      scope: 'Marketing website, CMS blog, interactive solar payback calculator, CRM lead hook.',
      description: 'High-speed responsive website optimized for regional commercial solar enquiries.',
      clientId: greenpeak.id,
      serviceCategoryId: webDev.id,
      ownerId: staff.id,
      startDate: monthsAgo(2, 10),
      deadline: monthsAgo(0, 10),
      completedAt: monthsAgo(0, 8),
      priority: ProjectPriority.MEDIUM,
      status: ProjectStatus.COMPLETED,
      budget: 16000,
      progressPercent: 100,
    },
  });

  const prj6 = await prisma.project.create({
    data: {
      organizationId: org.id,
      projectCode: 'PRJ-1006',
      title: 'CivicGrid Tender Intelligence',
      scope: 'PDF ingestion pipeline, structured clause extraction, and executive digest generator.',
      description: 'AI-powered workflow automating review of multi-hundred-page government tender packs.',
      clientId: civicgrid.id,
      serviceCategoryId: aiSolutions.id,
      ownerId: admin.id,
      startDate: daysFromNow(-5),
      deadline: daysFromNow(34),
      priority: ProjectPriority.HIGH,
      status: ProjectStatus.PLANNING,
      budget: 28000,
      progressPercent: 25,
      sourceEnquiryId: enq5.id,
    },
  });

  await prisma.project.create({
    data: {
      organizationId: org.id,
      projectCode: 'PRJ-1007',
      title: 'Amberline Event Microsite',
      scope: 'Ticketing landing page, agenda builder, and speaker spotlight templates.',
      description: 'Completed and delivered cleanly ahead of annual summit.',
      clientId: amberline.id,
      serviceCategoryId: webDev.id,
      ownerId: manager.id,
      startDate: monthsAgo(5, 1),
      deadline: monthsAgo(3, 15),
      completedAt: monthsAgo(3, 12),
      priority: ProjectPriority.LOW,
      status: ProjectStatus.COMPLETED,
      budget: 11500,
      progressPercent: 100,
    },
  });

  await prisma.project.create({
    data: {
      organizationId: org.id,
      projectCode: 'PRJ-1008',
      title: 'Northstar Brand Microsite',
      scope: 'Investor relations & regional careers website redesign.',
      description: 'Completed Q2 phase prior to Fleet Portal v2 kickoff.',
      clientId: northstar.id,
      serviceCategoryId: webDev.id,
      ownerId: staff.id,
      startDate: monthsAgo(4, 1),
      deadline: monthsAgo(2, 20),
      completedAt: monthsAgo(2, 18),
      priority: ProjectPriority.MEDIUM,
      status: ProjectStatus.COMPLETED,
      budget: 14000,
      progressPercent: 100,
    },
  });

  await prisma.project.create({
    data: {
      organizationId: org.id,
      projectCode: 'PRJ-1009',
      title: 'Solis Vendor Onboarding UX',
      scope: 'Wireframes and interactive prototype for supplier KYC portal.',
      description: 'Paused temporarily pending Solis internal ERP migration schedule.',
      clientId: solis.id,
      serviceCategoryId: uiux.id,
      ownerId: manager.id,
      startDate: monthsAgo(2, 15),
      deadline: daysFromNow(25),
      priority: ProjectPriority.LOW,
      status: ProjectStatus.ON_HOLD,
      budget: 9000,
      progressPercent: 30,
    },
  });

  // ---------------------------------------------------------------------------
  // Milestones & Tasks (drives real completion % across projects)
  // ---------------------------------------------------------------------------
  const m1a = await prisma.milestone.create({
    data: {
      projectId: prj1.id,
      title: 'Core Dispatch API & Auth',
      description: 'JWT auth, driver assignment endpoints, and shipment state machine.',
      dueDate: daysFromNow(-12),
      status: MilestoneStatus.COMPLETED,
      completedAt: daysFromNow(-13),
      sortOrder: 1,
    },
  });
  const m1b = await prisma.milestone.create({
    data: {
      projectId: prj1.id,
      title: 'Live Tracking & QA Sign-off',
      description: 'Map status feed, CSV invoice export, UAT walkthrough with Northstar ops.',
      dueDate: daysFromNow(4),
      status: MilestoneStatus.IN_PROGRESS,
      sortOrder: 2,
    },
  });

  await prisma.task.createMany({
    data: [
      {
        projectId: prj1.id,
        milestoneId: m1a.id,
        assigneeId: staff.id,
        title: 'Finalize PostgreSQL shipment schema',
        dueDate: daysFromNow(-18),
        priority: ProjectPriority.HIGH,
        isCompleted: true,
        completedAt: daysFromNow(-19),
        sortOrder: 1,
      },
      {
        projectId: prj1.id,
        milestoneId: m1a.id,
        assigneeId: staff.id,
        title: 'Implement role-based JWT middleware',
        dueDate: daysFromNow(-14),
        priority: ProjectPriority.HIGH,
        isCompleted: true,
        completedAt: daysFromNow(-14),
        sortOrder: 2,
      },
      {
        projectId: prj1.id,
        milestoneId: m1a.id,
        assigneeId: manager.id,
        title: 'Seed staging demo routes for QA',
        dueDate: daysFromNow(-12),
        priority: ProjectPriority.MEDIUM,
        isCompleted: true,
        completedAt: daysFromNow(-12),
        sortOrder: 3,
      },
      {
        projectId: prj1.id,
        milestoneId: m1b.id,
        assigneeId: manager.id,
        title: 'Complete dispatch table CSV export',
        dueDate: daysFromNow(-5),
        priority: ProjectPriority.MEDIUM,
        isCompleted: true,
        completedAt: daysFromNow(-5),
        sortOrder: 4,
      },
      {
        projectId: prj1.id,
        milestoneId: m1b.id,
        assigneeId: staff.id,
        title: 'Verify mobile dispatcher view responsiveness',
        dueDate: daysFromNow(2),
        priority: ProjectPriority.HIGH,
        isCompleted: false,
        sortOrder: 5,
      },
      {
        projectId: prj1.id,
        milestoneId: m1b.id,
        assigneeId: manager.id,
        title: 'Run client UAT session & capture sign-off',
        dueDate: daysFromNow(4),
        priority: ProjectPriority.URGENT,
        isCompleted: false,
        sortOrder: 6,
      },
    ],
  });

  const m2a = await prisma.milestone.create({
    data: {
      projectId: prj2.id,
      title: 'Clinical Protocol Ingestion',
      dueDate: daysFromNow(-3),
      status: MilestoneStatus.COMPLETED,
      completedAt: daysFromNow(-4),
      sortOrder: 1,
    },
  });
  const m2b = await prisma.milestone.create({
    data: {
      projectId: prj2.id,
      title: 'Evaluation & Guardrails Review',
      dueDate: daysFromNow(14),
      status: MilestoneStatus.IN_PROGRESS,
      sortOrder: 2,
    },
  });
  await prisma.task.createMany({
    data: [
      {
        projectId: prj2.id,
        milestoneId: m2a.id,
        assigneeId: admin.id,
        title: 'Index anonymized triage protocol PDFs',
        dueDate: daysFromNow(-8),
        priority: ProjectPriority.HIGH,
        isCompleted: true,
        completedAt: daysFromNow(-8),
        sortOrder: 1,
      },
      {
        projectId: prj2.id,
        milestoneId: m2a.id,
        assigneeId: staff.id,
        title: 'Build citation confidence score badge',
        dueDate: daysFromNow(-4),
        priority: ProjectPriority.MEDIUM,
        isCompleted: true,
        completedAt: daysFromNow(-4),
        sortOrder: 2,
      },
      {
        projectId: prj2.id,
        milestoneId: m2b.id,
        assigneeId: admin.id,
        title: 'Test hallucination guardrails against 50 prompts',
        dueDate: daysFromNow(6),
        priority: ProjectPriority.HIGH,
        isCompleted: false,
        sortOrder: 3,
      },
      {
        projectId: prj2.id,
        milestoneId: m2b.id,
        assigneeId: manager.id,
        title: 'Review clinician audit log format with Dr. Meera',
        dueDate: daysFromNow(11),
        priority: ProjectPriority.MEDIUM,
        isCompleted: false,
        sortOrder: 4,
      },
    ],
  });

  const m3a = await prisma.milestone.create({
    data: {
      projectId: prj3.id,
      title: 'Figma Token & Component Kit',
      dueDate: daysFromNow(-2),
      status: MilestoneStatus.IN_PROGRESS,
      sortOrder: 1,
    },
  });
  await prisma.task.createMany({
    data: [
      {
        projectId: prj3.id,
        milestoneId: m3a.id,
        assigneeId: manager.id,
        title: 'Publish semantic color & typography tokens',
        dueDate: daysFromNow(-10),
        priority: ProjectPriority.HIGH,
        isCompleted: true,
        completedAt: daysFromNow(-10),
        sortOrder: 1,
      },
      {
        projectId: prj3.id,
        milestoneId: m3a.id,
        assigneeId: manager.id,
        title: 'Design responsive cart & checkout states',
        dueDate: daysFromNow(-6),
        priority: ProjectPriority.HIGH,
        isCompleted: true,
        completedAt: daysFromNow(-6),
        sortOrder: 2,
      },
      {
        projectId: prj3.id,
        milestoneId: m3a.id,
        assigneeId: staff.id,
        title: 'Document dark-mode contrast checks',
        dueDate: daysFromNow(-3),
        priority: ProjectPriority.MEDIUM,
        isCompleted: true,
        completedAt: daysFromNow(-3),
        sortOrder: 3,
      },
      {
        projectId: prj3.id,
        milestoneId: m3a.id,
        assigneeId: manager.id,
        title: 'Deliver Loom walkthrough to Solis engineering',
        dueDate: daysFromNow(-2),
        priority: ProjectPriority.MEDIUM,
        isCompleted: true,
        completedAt: daysFromNow(-2),
        sortOrder: 4,
      },
      {
        projectId: prj3.id,
        milestoneId: m3a.id,
        assigneeId: manager.id,
        title: 'Incorporate final stakeholder copy tweaks',
        dueDate: daysFromNow(2),
        priority: ProjectPriority.HIGH,
        isCompleted: false,
        sortOrder: 5,
      },
    ],
  });

  await prisma.task.createMany({
    data: [
      {
        projectId: prj4.id,
        assigneeId: staff.id,
        title: 'Build CSV bank feed ingestion worker',
        dueDate: daysFromNow(-12),
        priority: ProjectPriority.HIGH,
        isCompleted: true,
        completedAt: daysFromNow(-12),
        sortOrder: 1,
      },
      {
        projectId: prj4.id,
        assigneeId: staff.id,
        title: 'Add fuzzy duplicate invoice matcher',
        dueDate: daysFromNow(-7),
        priority: ProjectPriority.URGENT,
        isCompleted: true,
        completedAt: daysFromNow(-7),
        sortOrder: 2,
      },
      {
        projectId: prj4.id,
        assigneeId: staff.id,
        title: 'Resolve GST rounding mismatch edge case',
        dueDate: daysFromNow(-4),
        priority: ProjectPriority.URGENT,
        isCompleted: false,
        sortOrder: 3,
      },
      {
        projectId: prj4.id,
        assigneeId: admin.id,
        title: 'Prepare exception report PDF template',
        dueDate: daysFromNow(-2),
        priority: ProjectPriority.HIGH,
        isCompleted: false,
        sortOrder: 4,
      },
      {
        projectId: prj4.id,
        assigneeId: manager.id,
        title: 'Sign off parallel run with Meridian finance',
        dueDate: daysFromNow(1),
        priority: ProjectPriority.HIGH,
        isCompleted: false,
        sortOrder: 5,
      },
      {
        projectId: prj5.id,
        assigneeId: staff.id,
        title: 'Launch solar ROI calculator & verify analytics',
        dueDate: monthsAgo(0, 12),
        priority: ProjectPriority.MEDIUM,
        isCompleted: true,
        completedAt: monthsAgo(0, 11),
        sortOrder: 1,
      },
      {
        projectId: prj6.id,
        assigneeId: admin.id,
        title: 'Collect 10 sample tender PDF packs',
        dueDate: daysFromNow(-1),
        priority: ProjectPriority.HIGH,
        isCompleted: true,
        completedAt: daysFromNow(-1),
        sortOrder: 1,
      },
      {
        projectId: prj6.id,
        assigneeId: admin.id,
        title: 'Define structured JSON extraction schema',
        dueDate: daysFromNow(5),
        priority: ProjectPriority.HIGH,
        isCompleted: false,
        sortOrder: 2,
      },
      {
        projectId: prj6.id,
        assigneeId: staff.id,
        title: 'Benchmark OCR accuracy on scanned annexures',
        dueDate: daysFromNow(12),
        priority: ProjectPriority.MEDIUM,
        isCompleted: false,
        sortOrder: 3,
      },
      {
        projectId: prj6.id,
        assigneeId: manager.id,
        title: 'Schedule kickoff review with Nisha Thomas',
        dueDate: daysFromNow(3),
        priority: ProjectPriority.MEDIUM,
        isCompleted: false,
        sortOrder: 4,
      },
    ],
  });

  // ---------------------------------------------------------------------------
  // Follow-up Records (mix of overdue, upcoming, and completed)
  // ---------------------------------------------------------------------------
  await prisma.followUp.createMany({
    data: [
      {
        organizationId: org.id,
        clientId: meridian.id,
        createdById: admin.id,
        channel: FollowUpChannel.VIDEO_CALL,
        followUpDate: daysFromNow(-6),
        nextActionDate: daysFromNow(-1), // overdue!
        discussionNotes: 'Kabir flagged GST rounding edge case in March sample feed; awaiting revised export file.',
        nextAction: 'Send updated reconciliation test results and schedule re-verification call.',
        isCompleted: false,
      },
      {
        organizationId: org.id,
        enquiryId: enq1.id,
        createdById: admin.id,
        channel: FollowUpChannel.CALL,
        followUpDate: daysFromNow(-2),
        nextActionDate: daysFromNow(0), // due today!
        discussionNotes: 'Spoke with Rakesh about dealer pricing tiers and SSO needs for ~120 distributors.',
        nextAction: 'Share discovery checklist and rough estimate range.',
        isCompleted: false,
      },
      {
        organizationId: org.id,
        enquiryId: enq2.id,
        createdById: manager.id,
        channel: FollowUpChannel.EMAIL,
        followUpDate: daysFromNow(-4),
        nextActionDate: daysFromNow(1),
        discussionNotes: 'Sent sample AI classifier metrics and latency benchmarks for Zendesk webhook flow.',
        nextAction: 'Follow up for demo slot with PulseDesk support lead.',
        isCompleted: false,
      },
      {
        organizationId: org.id,
        clientId: northstar.id,
        createdById: manager.id,
        channel: FollowUpChannel.MEETING,
        followUpDate: daysFromNow(-3),
        nextActionDate: daysFromNow(3),
        discussionNotes: 'Weekly status review: dispatch board approved; only mobile tablet tweaks left before UAT.',
        nextAction: 'Confirm production launch window and DNS cutover checklist.',
        isCompleted: false,
      },
      {
        organizationId: org.id,
        clientId: kavera.id,
        createdById: admin.id,
        channel: FollowUpChannel.VIDEO_CALL,
        followUpDate: daysFromNow(-10),
        nextActionDate: daysFromNow(-2), // overdue!
        discussionNotes: 'Clinician advisory board requested citation hover cards in triage review view.',
        nextAction: 'Demo citation preview UI and collect compliance sign-off notes.',
        isCompleted: false,
      },
      {
        organizationId: org.id,
        enquiryId: enq3.id,
        createdById: manager.id,
        channel: FollowUpChannel.WHATSAPP,
        followUpDate: daysFromNow(-5),
        nextActionDate: daysFromNow(4),
        discussionNotes: 'Arvind confirmed expo launch date is 9 weeks out; reviewing visual direction deck.',
        nextAction: 'Send formal website & UI/UX proposal PDF.',
        isCompleted: false,
      },
      {
        organizationId: org.id,
        clientId: greenpeak.id,
        createdById: staff.id,
        channel: FollowUpChannel.EMAIL,
        followUpDate: monthsAgo(0, 8),
        nextActionDate: monthsAgo(0, 8),
        discussionNotes: 'Delivered final DNS records, GA4 dashboard guide, and CMS editor handover notes.',
        nextAction: 'Check post-launch lead volume after 30 days.',
        isCompleted: true,
        completedAt: monthsAgo(0, 8),
      },
    ],
  });

  // ---------------------------------------------------------------------------
  // Documents (real files written to server/uploads/)
  // ---------------------------------------------------------------------------
  const seededFiles = await ensureSampleFiles();
  await prisma.document.createMany({
    data: [
      {
        organizationId: org.id,
        projectId: prj1.id,
        clientId: northstar.id,
        uploadedById: manager.id,
        title: 'Northstar Fleet Portal Proposal',
        originalName: 'Northstar_Fleet_Portal_Proposal.txt',
        storageKey: seededFiles[0].key,
        storageUrl: `/api/documents/file/${seededFiles[0].key}`,
        storageProvider: StorageProvider.LOCAL,
        mimeType: 'text/plain',
        sizeBytes: seededFiles[0].size,
        category: DocumentCategory.PROPOSAL,
        notes: 'Initial approved scope and 14-week timeline breakdown.',
        uploadedAt: monthsAgo(2, 2),
      },
      {
        organizationId: org.id,
        projectId: prj2.id,
        clientId: kavera.id,
        uploadedById: admin.id,
        title: 'Kavera AI Architecture Brief',
        originalName: 'Kavera_AI_Triage_Architecture.txt',
        storageKey: seededFiles[1].key,
        storageUrl: `/api/documents/file/${seededFiles[1].key}`,
        storageProvider: StorageProvider.LOCAL,
        mimeType: 'text/plain',
        sizeBytes: seededFiles[1].size,
        category: DocumentCategory.SPECIFICATION,
        notes: 'RAG pipeline, clinician queue, and safety guardrails architecture.',
        uploadedAt: monthsAgo(1, 16),
      },
      {
        organizationId: org.id,
        projectId: prj3.id,
        clientId: solis.id,
        uploadedById: manager.id,
        title: 'Solis UI/UX Design Specification',
        originalName: 'Solis_Design_System_Spec.txt',
        storageKey: seededFiles[2].key,
        storageUrl: `/api/documents/file/${seededFiles[2].key}`,
        storageProvider: StorageProvider.LOCAL,
        mimeType: 'text/plain',
        sizeBytes: seededFiles[2].size,
        category: DocumentCategory.DESIGN,
        notes: 'Token specifications, screen inventory, and accessibility targets.',
        uploadedAt: monthsAgo(1, 6),
      },
      {
        organizationId: org.id,
        projectId: prj4.id,
        clientId: meridian.id,
        uploadedById: admin.id,
        title: 'Meridian Signed SOW & Contract',
        originalName: 'Meridian_SOW_Signed.txt',
        storageKey: seededFiles[3].key,
        storageUrl: `/api/documents/file/${seededFiles[3].key}`,
        storageProvider: StorageProvider.LOCAL,
        mimeType: 'text/plain',
        sizeBytes: seededFiles[3].size,
        category: DocumentCategory.CONTRACT,
        notes: 'Countersigned statement of work with milestone payment triggers.',
        uploadedAt: monthsAgo(1, 20),
      },
    ],
  });

  console.log('Seed complete! Demo accounts:');
  console.log('  Admin:   admin@basixeratech.com / Basixera@2026');
  console.log('  Manager: priya.menon@basixeratech.com / Manager@2026');
  console.log('  Staff:   rohan.das@basixeratech.com / Staff@2026');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
