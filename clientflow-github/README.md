# ClientFlow — BASIXERA TECH

**ClientFlow** is a centralised full-stack web application built for **BASIXERA TECH** to unify client relationships, incoming enquiries, structured follow-ups, projects, milestones & tasks, documents, live KPI dashboards, and exportable reports.

> **Lifecycle covered end-to-end:**
> `New Enquiry → Follow-ups & Discussions → One-Click Convert to Client & Project → Milestones, Tasks & Documents → Progress Tracking → Final Delivery & Reporting`

Designed to operate immediately as an internal tool for authorised BASIXERA TECH staff while keeping a clean `Organization`-scoped relational schema ready to evolve into a multi-tenant SaaS product.

---

## Product Tour

| Secure Login | Live Dashboard |
| :---: | :---: |
| ![Authorised Workspace Login](docs/previews/01-login.png) | ![Live Command Dashboard](docs/previews/02-overview-dashboard.png) |

| Enquiries & Conversion | Client 360° Profiles |
| :---: | :---: |
| ![Enquiries Pipeline](docs/previews/03-enquiries-pipeline.png) | ![Client 360 Drawer](docs/previews/04-clients-360.png) |

| Projects Kanban Board | Milestones & Documents |
| :---: | :---: |
| ![Projects Kanban](docs/previews/05-projects-board.png) | ![Milestones and Documents](docs/previews/06-milestones-documents.png) |

![Reports & CSV/PDF Export](docs/previews/07-reports-exports.png)

---

## Tech Stack

| Layer | Technology | Role |
|---|---|---|
| Frontend | React 18 + TypeScript + Vite | Responsive SPA with type-safe API handling |
| Styling / UI | Tailwind CSS v4 | Finexy-inspired shell, Light & Dark modes, print CSS |
| Charts | Recharts | Stacked pill-bar trend chart, sparklines, area & status charts |
| Backend | Node.js + Express.js + TypeScript | REST API, Zod validation, Multer uploads, CSV export |
| Database | PostgreSQL 16/17 | Relational storage with enums, indexes, and FKs |
| ORM | Prisma 6 | Schema definition, SQL migrations, type-safe queries |
| Auth | JWT + bcryptjs | Stateless API auth with `ADMIN` / `MANAGER` / `STAFF` roles |
| Storage | Local Disk (dev) / S3-compatible (prod) | Adapter supporting Cloudflare R2, AWS S3, Supabase Storage |
| Deployment | Vercel (frontend) + Render (API & DB) | Included `client/vercel.json`, `render.yaml`, `docker-compose.yml` |

---

## Modules Implemented

1. **Client Management (`/clients`)** — Full CRUD, multi-service tagging, **soft-archiving & restore** (preserving linked projects/history), and a **Client 360° drawer** unifying projects, follow-ups, enquiries, and documents.
2. **Enquiry Management (`/enquiries`)** — Capture requested services, source, date, estimated value, and status (`New`, `Contacted`, `Proposal Sent`, `Converted`, `Lost`), plus **one-click conversion to Client (+ optional Project)** inside an atomic PostgreSQL transaction.
3. **Follow-up Records (`/follow-ups`)** — Log calls, meetings, emails, and WhatsApp discussions tied to either an Enquiry or Client, with next-action dates and automatic **overdue / next 7 days** surfacing.
4. **Project Creation (`/projects`)** — Create projects linked to a Client and Service Category with title, scope, description, start date, deadline, priority (`Low`/`Medium`/`High`/`Urgent`), lead, and budget.
5. **Project Status Tracking (`/projects` & `/projects/:id`)** — Table and **Kanban board** across `Planning`, `In Progress`, `Under Review`, `Completed`, and `On Hold`.
6. **Milestones & Tasks (`/projects/:id`)** — Break projects into dated milestones and checklist tasks. Completing or deleting tasks automatically recalculates the project's completion `%` in PostgreSQL.
7. **Document Management (`/documents` & `/projects/:id`)** — Real file uploads (allowlisted extensions/MIME, max 10 MB), metadata stored in PostgreSQL, authenticated downloads, and a swappable local/S3 object storage adapter.
8. **Live Dashboard (`/`)** — Real PostgreSQL KPIs (`Active Clients`, `Active Projects`, `New Enquiries`, `Completed`, `Due in 7 Days`), stacked monthly enquiry/project trend chart, task completion bar, priority project spotlight carousel, recent projects table, and live overdue alerts popover.
9. **Reports & Search (`/reports` & `⌘K` palette)** — Filter by client, status, service category, deadline date range, and search query. Exports filtered or selected records to **CSV** (RFC-4180 + formula-injection hardened) or **Printable PDF** via browser print styles.
10. **Settings & Auth (`/login`, `/settings`)** — JWT login, profile/password management, Light/Dark/System theme switch, extensible Service Categories (seeded with the 4 BASIXERA TECH services), Organization settings, and Admin team management.

---

## Core Metric Definitions

Used consistently across the Dashboard, Reports, and API (`server/src/lib/metrics.ts`):

- **Active Projects:** `status` in (`PLANNING`, `IN_PROGRESS`, `UNDER_REVIEW`) — excludes `COMPLETED` and `ON_HOLD`.
- **Completed Projects:** `status === COMPLETED`.
- **Overdue Project:** `deadline < startOfToday` and status not in (`COMPLETED`, `ON_HOLD`).
- **Upcoming Deadlines:** `startOfToday <= deadline <= endOfDay(+7 days)` and status not in (`COMPLETED`, `ON_HOLD`).
- **Overdue Follow-up:** `isCompleted === false` and `nextActionDate < startOfToday`.
- **Project Progress %:** Auto-recalculated from `completedTasks / totalTasks` whenever tasks exist (`COMPLETED` sets `100%`).

---

## Local Setup

### Prerequisites
- Node.js 20+
- npm 9+
- PostgreSQL 16+ **or** Docker **or** the built-in `npm run db:local` embedded PostgreSQL launcher

### 1. Install Dependencies
```bash
npm --prefix server install
npm --prefix client install
```

### 2. Configure Environment
Copy `.env.example` to `server/.env` and set `DATABASE_URL` and `JWT_SECRET`.

### 3. Start PostgreSQL (pick one)
- **Option A — Docker Compose:** `docker compose up -d` (uses `postgresql://clientflow:clientflow_dev_password@localhost:5432/clientflow?schema=public`)
- **Option B — Zero-install Embedded PostgreSQL:** `npm run db:local` (runs real PostgreSQL 17 on port `54329` storing data in `server/.pgdata/`)

### 4. Apply Migrations & Seed
```bash
npm --prefix server exec prisma migrate deploy
npm --prefix server run db:seed
```

### 5. Run Both Servers
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api`
- Health Check: `http://localhost:4000/api/health`

---

## Seeded Demo Accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@basixeratech.com` | `Basixera@2026` |
| Manager | `priya.menon@basixeratech.com` | `Manager@2026` |
| Staff | `rohan.das@basixeratech.com` | `Staff@2026` |

> Public self-registration defaults to `ALLOW_SELF_REGISTRATION=false` (internal BASIXERA TECH mode). Set it to `true` in `.env` to enable SaaS workspace signup.

---

## Database Schema & Migrations

The canonical PostgreSQL schema lives at [`server/prisma/schema.prisma`](server/prisma/schema.prisma) with SQL migrations in [`server/prisma/migrations/`](server/prisma/migrations/).

Core models: `Organization`, `User`, `ServiceCategory`, `Client`, `ClientService`, `Enquiry`, `EnquiryService`, `FollowUp`, `Project`, `Milestone`, `Task`, `Document`.

---

## Production Deployment (Vercel + Render + Persistent Object Storage)

### Backend + PostgreSQL on Render
1. Push this repo to GitHub and create a new **Blueprint** on Render pointing to [`render.yaml`](render.yaml).
2. Render provisions PostgreSQL (`clientflow-db`) and runs `npx prisma migrate deploy` before starting `clientflow-api`.
3. Configure `CLIENT_URL` with your Vercel frontend origin and configure S3-compatible storage (`STORAGE_PROVIDER=s3`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`) so uploaded files persist across redeploys (e.g., Cloudflare R2, AWS S3, or Supabase Storage).

### Frontend on Vercel
1. Import the repo into Vercel with **Root Directory** set to `client`.
2. Add environment variable `VITE_API_URL=https://<your-render-api>.onrender.com/api`.
3. Deploy — [`client/vercel.json`](client/vercel.json) handles SPA client-side routing automatically.

---

## API Endpoint Summary

- `GET /api/health` — Service health probe
- `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/password`
- `GET /api/dashboard?months=8` — Live KPI aggregations, trends, pipelines, alerts
- `GET/POST/PATCH/DELETE /api/clients` + `GET /api/clients/:id` + `PATCH /api/clients/:id/archive` + `PATCH /api/clients/:id/restore`
- `GET/POST/PATCH/DELETE /api/enquiries` + `POST /api/enquiries/:id/convert`
- `GET/POST/PATCH/DELETE /api/followups`
- `GET/POST/PATCH/DELETE /api/projects` + nested `/milestones` and `/tasks`
- `GET /api/documents`, `POST /api/documents/upload`, `GET /api/documents/:id/download`, `DELETE /api/documents/:id`
- `GET /api/reports`, `GET /api/reports/export?type=projects|clients|enquiries|followups`
- `GET /api/search?q=...`
- `GET/POST/PATCH/DELETE /api/categories`
- `GET/POST/PATCH /api/users`, `PUT /api/users/organization/current`
