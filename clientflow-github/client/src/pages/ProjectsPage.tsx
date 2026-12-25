import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Columns3,
  FolderKanban,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { apiRequest, buildQuery } from '../lib/api';
import {
  daysUntil,
  formatCurrency,
  formatDate,
  formatDateInput,
  PROJECT_STATUS_META,
} from '../lib/format';
import type {
  Client,
  Project,
  ProjectPriority,
  ProjectStatus,
  ServiceCategory,
  User,
} from '../types';
import {
  PriorityBadge,
  ProjectStatusBadge,
  ServiceChip,
} from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { FieldLabel, Input, Select, Textarea } from '../components/ui/Field';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';

const STAGES: ProjectStatus[] = [
  'PLANNING',
  'IN_PROGRESS',
  'UNDER_REVIEW',
  'COMPLETED',
  'ON_HOLD',
];

export function ProjectsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const toast = useToast();

  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [team, setTeam] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [view, setView] = useState<'table' | 'board'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(params.get('status') || '');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(
    params.get('serviceCategoryId') || ''
  );
  const [dueFilter, setDueFilter] = useState(params.get('due') || '');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);

  const [form, setForm] = useState({
    title: '',
    scope: '',
    description: '',
    clientId: '',
    serviceCategoryId: '',
    ownerId: '',
    startDate: new Date().toISOString().slice(0, 10),
    deadline: '',
    priority: 'MEDIUM' as ProjectPriority,
    status: 'PLANNING' as ProjectStatus,
    budget: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, cRes, catRes, uRes] = await Promise.all([
        apiRequest<{ projects: Project[] }>(
          `/projects${buildQuery({
            search,
            status: statusFilter,
            priority: priorityFilter,
            serviceCategoryId: categoryFilter,
            due: dueFilter,
          })}`
        ),
        apiRequest<{ clients: Client[] }>('/clients?archived=active'),
        apiRequest<{ categories: ServiceCategory[] }>('/categories'),
        apiRequest<{ users: User[] }>('/users'),
      ]);
      setProjects(pRes.projects);
      setClients(cRes.clients);
      setCategories(catRes.categories);
      setTeam(uRes.users);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load projects.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter, categoryFilter, dueFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (params.get('new') === '1' && clients.length > 0 && categories.length > 0) {
      openCreate(params.get('clientId') || undefined);
      params.delete('new');
      params.delete('clientId');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients.length, categories.length]);

  const openCreate = (defaultClientId?: string) => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    setEditing(null);
    setForm({
      title: '',
      scope: '',
      description: '',
      clientId: defaultClientId || clients[0]?.id || '',
      serviceCategoryId: categories[0]?.id || '',
      ownerId: team[0]?.id || '',
      startDate: new Date().toISOString().slice(0, 10),
      deadline: d.toISOString().slice(0, 10),
      priority: 'MEDIUM',
      status: 'PLANNING',
      budget: '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    setForm({
      title: p.title,
      scope: p.scope,
      description: p.description || '',
      clientId: p.clientId,
      serviceCategoryId: p.serviceCategoryId,
      ownerId: p.ownerId || '',
      startDate: formatDateInput(p.startDate),
      deadline: formatDateInput(p.deadline),
      priority: p.priority,
      status: p.status,
      budget: p.budget ? String(p.budget) : '',
    });
    setModalOpen(true);
  };

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        ownerId: form.ownerId || null,
        budget: form.budget ? Number(form.budget) : null,
      };
      if (editing) {
        await apiRequest(`/projects/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Project updated.');
      } else {
        const res = await apiRequest<{ project: Project }>('/projects', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(`Created ${res.project.projectCode}.`);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const quickStatusChange = async (id: string, status: ProjectStatus) => {
    try {
      await apiRequest(`/projects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      toast.success(`Moved to ${PROJECT_STATUS_META[status].label}.`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/projects/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success('Project deleted.');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-4 xl:space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-display text-[28px] font-medium leading-[1.1] text-ink sm:text-[34px]">
            Projects
          </h1>
          <p className="mt-1 text-[14.5px] text-sub">
            Track lifecycle stages, milestones, deadlines, and priority across
            active client deliveries.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-full bg-surface p-1 ring-1 ring-inset ring-line">
            <button
              type="button"
              onClick={() => setView('table')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium ${
                view === 'table' ? 'bg-inverse text-on-inverse' : 'text-sub'
              }`}
            >
              <List className="size-3.5" /> Table
            </button>
            <button
              type="button"
              onClick={() => setView('board')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium ${
                view === 'board' ? 'bg-inverse text-on-inverse' : 'text-sub'
              }`}
            >
              <Columns3 className="size-3.5" /> Board
            </button>
          </div>
          <Button onClick={() => openCreate()}>
            <Plus className="size-4" /> New Project
          </Button>
        </div>
      </div>

      {/* Filters Card */}
      <section className="card p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, title, client..."
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-[155px]"
          >
            <option value="">All Stages</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {PROJECT_STATUS_META[s].label}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter service"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-[180px]"
          >
            <option value="">All Services</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="w-[140px]"
          >
            <option value="">All Priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </Select>
          <Select
            aria-label="Filter deadlines"
            value={dueFilter}
            onChange={(e) => setDueFilter(e.target.value)}
            className="w-[150px]"
          >
            <option value="">All Deadlines</option>
            <option value="overdue">Overdue</option>
            <option value="upcoming">Due in 7 Days</option>
          </Select>
        </div>
      </section>

      {loading ? (
        <div className="card py-14 text-center text-[13.5px] text-sub">
          Loading projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="card p-6">
          <EmptyState
            icon={FolderKanban}
            title="No projects match your filters"
            description="Create a new project or convert an enquiry to start tracking milestones and files."
            actionLabel="New Project"
            onAction={() => openCreate()}
          />
        </div>
      ) : view === 'table' ? (
        <section className="card p-4 sm:p-5">
          <div className="clean-scroll overflow-x-auto rounded-2xl ring-1 ring-inset ring-line">
            <table className="w-full min-w-[920px] border-collapse text-left">
              <thead>
                <tr className="bg-muted text-[12.5px] font-medium text-sub">
                  <th className="px-4 py-3">ID</th>
                  <th className="px-3 py-3">Project</th>
                  <th className="px-3 py-3">Client</th>
                  <th className="px-3 py-3">Service</th>
                  <th className="px-3 py-3">Priority</th>
                  <th className="px-3 py-3">Stage</th>
                  <th className="px-3 py-3">Deadline</th>
                  <th className="px-3 py-3">Progress</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-[13.5px]">
                {projects.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/50">
                    <td className="tnum whitespace-nowrap px-4 py-3 text-[12.5px] font-medium text-sub">
                      {p.projectCode}
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/projects/${p.id}`)}
                        className="text-left font-medium text-ink hover:underline"
                      >
                        {p.title}
                      </button>
                      <p className="tnum text-[11.5px] text-sub">
                        {p._count?.milestones ?? 0} milestones ·{' '}
                        {p._count?.tasks ?? 0} tasks ·{' '}
                        {formatCurrency(p.budget)}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-sub">
                      {p.client?.companyName}
                    </td>
                    <td className="px-3 py-3">
                      {p.serviceCategory && (
                        <ServiceChip
                          name={p.serviceCategory.name}
                          colorHex={p.serviceCategory.colorHex}
                        />
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <PriorityBadge priority={p.priority} />
                    </td>
                    <td className="px-3 py-3">
                      <select
                        aria-label={`Change status for ${p.title}`}
                        value={p.status}
                        onChange={(e) =>
                          quickStatusChange(p.id, e.target.value as ProjectStatus)
                        }
                        className="h-8 whitespace-nowrap rounded-full bg-muted px-3 text-[12px] font-medium leading-[32px] text-ink ring-1 ring-inset ring-line focus:outline-none"
                      >
                        {STAGES.map((s) => (
                          <option key={s} value={s}>
                            {PROJECT_STATUS_META[s].label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-3">
                      <p className="text-[13px] text-ink">
                        {formatDate(p.deadline)}
                      </p>
                      {(p.isOverdue || p.isUpcoming) && (
                        <p
                          className={`text-[11px] font-medium ${
                            p.isOverdue
                              ? 'text-danger'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {daysUntil(p.deadline)}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex w-24 items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-brand-500"
                            style={{ width: `${p.progressPercent}%` }}
                          />
                        </div>
                        <span className="tnum text-[12px] font-medium text-ink">
                          {p.progressPercent}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          aria-label="Edit project"
                          className="flex size-8 items-center justify-center rounded-full bg-muted text-sub hover:text-ink"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          aria-label="Delete project"
                          className="flex size-8 items-center justify-center rounded-full bg-muted text-sub hover:bg-danger/10 hover:text-danger"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        /* Kanban Status Board */
        <div className="clean-scroll grid grid-cols-1 gap-3.5 overflow-x-auto pb-2 md:grid-cols-2 xl:grid-cols-5">
          {STAGES.map((stage) => {
            const colProjects = projects.filter((p) => p.status === stage);
            const meta = PROJECT_STATUS_META[stage];
            return (
              <div
                key={stage}
                className="flex min-w-[230px] flex-col rounded-[20px] bg-surface p-3 ring-1 ring-inset ring-line"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${meta.dot}`} />
                    <h3 className="text-[13.5px] font-medium text-ink">
                      {meta.label}
                    </h3>
                  </div>
                  <span className="tnum rounded-full bg-muted px-2 py-0.5 text-[11.5px] font-semibold text-sub">
                    {colProjects.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colProjects.length === 0 ? (
                    <p className="rounded-xl bg-muted/60 px-3 py-6 text-center text-[12px] text-faint">
                      No projects
                    </p>
                  ) : (
                    colProjects.map((p) => (
                      <article
                        key={p.id}
                        className="rounded-2xl bg-muted p-3.5 ring-1 ring-inset ring-line transition-colors hover:ring-brand-500/40"
                      >
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <PriorityBadge priority={p.priority} />
                          <span className="tnum text-[11px] text-sub">
                            {p.projectCode}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate(`/projects/${p.id}`)}
                          className="text-left text-[13.5px] font-medium leading-snug text-ink hover:underline"
                        >
                          {p.title}
                        </button>
                        <p className="mt-0.5 truncate text-[12px] text-sub">
                          {p.client?.companyName}
                        </p>

                        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface">
                          <div
                            className="h-full rounded-full bg-brand-500"
                            style={{ width: `${p.progressPercent}%` }}
                          />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11.5px]">
                          <span className="tnum text-sub">
                            {p.progressPercent}% · {formatDate(p.deadline)}
                          </span>
                          {p.isOverdue && (
                            <span className="font-semibold text-danger">
                              Late
                            </span>
                          )}
                        </div>
                        <select
                          aria-label={`Move ${p.title} stage`}
                          value={p.status}
                          onChange={(e) =>
                            quickStatusChange(p.id, e.target.value as ProjectStatus)
                          }
                          className="mt-2.5 h-7 w-full rounded-lg bg-surface px-2 text-[11.5px] font-medium text-ink ring-1 ring-line"
                        >
                          {STAGES.map((s) => (
                            <option key={s} value={s}>
                              {PROJECT_STATUS_META[s].label}
                            </option>
                          ))}
                        </select>
                      </article>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Project Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.projectCode}` : 'Create New Project'}
        subtitle="Link to a client, set scope, dates, priority, and lifecycle stage."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FieldLabel required>Project Title</FieldLabel>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Client Portal Redesign"
                required
              />
            </div>
            <div>
              <FieldLabel required>Client</FieldLabel>
              <Select
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                required
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Service Category</FieldLabel>
              <Select
                value={form.serviceCategoryId}
                onChange={(e) =>
                  setForm({ ...form, serviceCategoryId: e.target.value })
                }
                required
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel required>Start Date</FieldLabel>
              <Input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel required>Deadline</FieldLabel>
              <Input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel>Priority</FieldLabel>
              <Select
                value={form.priority}
                onChange={(e) =>
                  setForm({ ...form, priority: e.target.value as ProjectPriority })
                }
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Lifecycle Stage</FieldLabel>
              <Select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as ProjectStatus })
                }
              >
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {PROJECT_STATUS_META[s].label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Project Lead</FieldLabel>
              <Select
                value={form.ownerId}
                onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
              >
                <option value="">Unassigned</option>
                {team.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Budget (USD)</FieldLabel>
              <Input
                type="number"
                min={0}
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
                placeholder="25000"
              />
            </div>
          </div>

          <div>
            <FieldLabel required>Project Scope</FieldLabel>
            <Textarea
              value={form.scope}
              onChange={(e) => setForm({ ...form, scope: e.target.value })}
              placeholder="Core deliverables, modules, and acceptance criteria..."
              required
            />
          </div>

          <div>
            <FieldLabel>Detailed Description</FieldLabel>
            <Textarea
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Background context, integrations, dependencies..."
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Changes' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project"
        message={`Delete "${deleteTarget?.title}" and all its milestones, tasks, and document references?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
