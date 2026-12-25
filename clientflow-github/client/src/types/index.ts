export type UserRole = 'ADMIN' | 'MANAGER' | 'STAFF';

export type EnquirySource =
  | 'WEBSITE'
  | 'REFERRAL'
  | 'LINKEDIN'
  | 'COLD_OUTREACH'
  | 'EVENT'
  | 'OTHER';

export type EnquiryStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'PROPOSAL_SENT'
  | 'CONVERTED'
  | 'LOST';

export type FollowUpChannel =
  | 'CALL'
  | 'EMAIL'
  | 'MEETING'
  | 'WHATSAPP'
  | 'VIDEO_CALL'
  | 'OTHER';

export type ProjectStatus =
  | 'PLANNING'
  | 'IN_PROGRESS'
  | 'UNDER_REVIEW'
  | 'COMPLETED'
  | 'ON_HOLD';

export type ProjectPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type MilestoneStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';

export type DocumentCategory =
  | 'PROPOSAL'
  | 'CONTRACT'
  | 'DESIGN'
  | 'SPECIFICATION'
  | 'DELIVERABLE'
  | 'REFERENCE'
  | 'OTHER';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  website?: string | null;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  jobTitle?: string | null;
  avatarInitials: string;
  isActive?: boolean;
  organizationId: string;
  organization?: Organization;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  colorHex: string;
  icon: string;
  isDefault: boolean;
  sortOrder: number;
  _count?: { projects: number; clients: number; enquiries: number };
}

export interface Client {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone?: string | null;
  website?: string | null;
  industry?: string | null;
  address?: string | null;
  serviceRequirements?: string | null;
  notes?: string | null;
  isArchived: boolean;
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  serviceCategories: ServiceCategory[];
  activeProjectsCount?: number;
  _count?: {
    projects: number;
    followUps: number;
    documents: number;
    convertedEnquiries: number;
  };
}

export interface ClientDetail extends Client {
  projects: Project[];
  followUps: FollowUp[];
  documents: DocumentRecord[];
  convertedEnquiries: Enquiry[];
}

export interface Enquiry {
  id: string;
  enquiryCode: string;
  title: string;
  companyName: string;
  contactName: string;
  email: string;
  phone?: string | null;
  website?: string | null;
  source: EnquirySource;
  status: EnquiryStatus;
  enquiryDate: string;
  estimatedValue?: number | null;
  description?: string | null;
  convertedClientId?: string | null;
  convertedClient?: { id: string; companyName: string } | null;
  assignedToId?: string | null;
  assignedTo?: { id: string; name: string; avatarInitials: string } | null;
  serviceCategories: ServiceCategory[];
  _count?: { followUps: number };
}

export interface FollowUp {
  id: string;
  clientId?: string | null;
  enquiryId?: string | null;
  channel: FollowUpChannel;
  followUpDate: string;
  nextActionDate?: string | null;
  discussionNotes: string;
  nextAction?: string | null;
  isCompleted: boolean;
  completedAt?: string | null;
  isOverdue?: boolean;
  client?: { id: string; companyName: string; contactName?: string } | null;
  enquiry?: {
    id: string;
    enquiryCode: string;
    title?: string;
    companyName: string;
  } | null;
  createdBy?: { id: string; name: string; avatarInitials: string };
}

export interface Milestone {
  id: string;
  projectId: string;
  title: string;
  description?: string | null;
  dueDate: string;
  status: MilestoneStatus;
  sortOrder: number;
  completedAt?: string | null;
  tasks?: TaskItem[];
}

export interface TaskItem {
  id: string;
  projectId: string;
  milestoneId?: string | null;
  milestone?: { id: string; title: string } | null;
  assigneeId?: string | null;
  assignee?: { id: string; name: string; avatarInitials: string } | null;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  priority: ProjectPriority;
  isCompleted: boolean;
  completedAt?: string | null;
}

export interface DocumentRecord {
  id: string;
  projectId?: string | null;
  project?: { id: string; projectCode: string; title: string } | null;
  clientId?: string | null;
  client?: { id: string; companyName: string } | null;
  uploadedBy?: { id: string; name: string; avatarInitials?: string };
  title: string;
  originalName: string;
  storageKey: string;
  storageUrl: string;
  storageProvider: 'LOCAL' | 'S3';
  mimeType: string;
  sizeBytes: number;
  category: DocumentCategory;
  notes?: string | null;
  uploadedAt: string;
}

export interface Project {
  id: string;
  projectCode: string;
  title: string;
  scope: string;
  description?: string | null;
  clientId: string;
  client?: { id: string; companyName: string; isArchived?: boolean; followUps?: FollowUp[] };
  serviceCategoryId: string;
  serviceCategory?: ServiceCategory;
  ownerId?: string | null;
  owner?: { id: string; name: string; email?: string; avatarInitials: string } | null;
  startDate: string;
  deadline: string;
  completedAt?: string | null;
  priority: ProjectPriority;
  status: ProjectStatus;
  budget?: number | null;
  progressPercent: number;
  isOverdue?: boolean;
  isUpcoming?: boolean;
  tasksCompleted?: number;
  tasksTotal?: number;
  milestones?: Milestone[];
  tasks?: TaskItem[];
  documents?: DocumentRecord[];
  _count?: { milestones: number; tasks: number; documents: number };
}

export interface DashboardData {
  kpis: {
    totalClients: number;
    archivedClients: number;
    clientDelta: number;
    activeProjects: number;
    completedProjects: number;
    completedDelta: number;
    newEnquiries: number;
    totalEnquiries: number;
    enquiryDelta: number;
    upcomingDeadlines: number;
    overdueProjects: number;
    overdueFollowUps: number;
    documentsCount: number;
    pipelineValue: number;
  };
  milestones: {
    completedTasks: number;
    totalTasks: number;
    completionRate: number;
  };
  trends: Array<{
    month: string;
    enquiries: number;
    projects: number;
    completed: number;
  }>;
  servicePipelines: Array<{
    id: string;
    name: string;
    shortName: string;
    colorHex: string;
    activeProjects: number;
    totalProjects: number;
    enquiriesCount: number;
    health: 'Active' | 'At Risk';
  }>;
  spotlightProjects: Array<{
    id: string;
    projectCode: string;
    title: string;
    clientName: string;
    serviceName: string;
    status: ProjectStatus;
    priority: ProjectPriority;
    deadline: string;
    progressPercent: number;
    isOverdue: boolean;
  }>;
  recentProjects: Array<{
    id: string;
    projectCode: string;
    title: string;
    clientId: string;
    clientName: string;
    serviceCategoryId: string;
    serviceName: string;
    serviceIcon: string;
    serviceColor: string;
    status: ProjectStatus;
    priority: ProjectPriority;
    deadline: string;
    progressPercent: number;
    budget: number | null;
    owner?: { id: string; name: string; avatarInitials: string } | null;
    isOverdue: boolean;
    isUpcoming: boolean;
  }>;
  alerts: {
    overdueFollowUps: FollowUp[];
    upcomingFollowUps: FollowUp[];
    upcomingDeadlineProjects: Array<{
      id: string;
      projectCode: string;
      title: string;
      clientName: string;
      deadline: string;
    }>;
    overdueProjects: Array<{
      id: string;
      projectCode: string;
      title: string;
      clientName: string;
      deadline: string;
    }>;
  };
}

export interface ReportsData {
  summary: {
    totalProjects: number;
    completedCount: number;
    overdueCount: number;
    totalBudget: number;
    totalEnquiries: number;
    convertedEnquiries: number;
    conversionRate: number;
    onTimeRate: number;
    pendingFollowUps: number;
    overdueFollowUps: number;
  };
  byService: Array<{
    id: string;
    name: string;
    colorHex: string;
    count: number;
    percentage: number;
    value: number;
  }>;
  byStatus: Array<{
    status: ProjectStatus;
    count: number;
  }>;
  timeline: Array<{
    month: string;
    enquiries: number;
    completed: number;
    started: number;
  }>;
  projects: Project[];
}
