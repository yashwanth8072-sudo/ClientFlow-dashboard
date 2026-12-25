import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  ExternalLink,
  FolderKanban,
  Globe,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { apiRequest, buildQuery } from '../lib/api';
import { CHANNEL_LABELS, formatBytes, formatDate } from '../lib/format';
import type { Client, ClientDetail, ServiceCategory } from '../types';
import { ProjectStatusBadge, ServiceChip } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { FieldLabel, Input, Select, Textarea } from '../components/ui/Field';
import { ConfirmDialog, Modal, SlideOver } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';

export function ClientsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const toast = useToast();

  const [clients, setClients] = useState<Client[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'active' | 'archived' | 'all'>('active');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [saving, setSaving] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<Client | null>(null);

  const [detailClient, setDetailClient] = useState<ClientDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [form, setForm] = useState({
    companyName: '',
    contactName: '',
    email: '',
    phone: '',
    website: '',
    industry: '',
    address: '',
    serviceRequirements: '',
    notes: '',
    serviceCategoryIds: [] as string[],
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, catRes] = await Promise.all([
        apiRequest<{ clients: Client[] }>(
          `/clients${buildQuery({
            archived: tab,
            search,
            serviceCategoryId: categoryFilter,
          })}`
        ),
        apiRequest<{ categories: ServiceCategory[] }>('/categories'),
      ]);
      setClients(cRes.clients);
      setCategories(catRes.categories);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load clients.');
    } finally {
      setLoading(false);
    }
  }, [tab, search, categoryFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = useCallback(
    async (id: string) => {
      setDetailLoading(true);
      try {
        const res = await apiRequest<{ client: ClientDetail }>(`/clients/${id}`);
        setDetailClient(res.client);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : 'Could not load client profile.'
        );
      } finally {
        setDetailLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    const id = params.get('open');
    if (id) {
      openDetail(id);
      params.delete('open');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      companyName: '',
      contactName: '',
      email: '',
      phone: '',
      website: '',
      industry: '',
      address: '',
      serviceRequirements: '',
      notes: '',
      serviceCategoryIds: [],
    });
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setEditing(c);
    setForm({
      companyName: c.companyName,
      contactName: c.contactName,
      email: c.email,
      phone: c.phone || '',
      website: c.website || '',
      industry: c.industry || '',
      address: c.address || '',
      serviceRequirements: c.serviceRequirements || '',
      notes: c.notes || '',
      serviceCategoryIds: c.serviceCategories.map((s) => s.id),
    });
    setModalOpen(true);
  };

  const toggleService = (id: string) => {
    setForm((prev) => ({
      ...prev,
      serviceCategoryIds: prev.serviceCategoryIds.includes(id)
        ? prev.serviceCategoryIds.filter((x) => x !== id)
        : [...prev.serviceCategoryIds, id],
    }));
  };

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiRequest(`/clients/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(form),
        });
        toast.success('Client profile updated.');
        if (detailClient?.id === editing.id) openDetail(editing.id);
      } else {
        await apiRequest('/clients', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        toast.success('Client created.');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveToggle = async () => {
    if (!archiveTarget) return;
    try {
      const endpoint = archiveTarget.isArchived
        ? `/clients/${archiveTarget.id}/restore`
        : `/clients/${archiveTarget.id}/archive`;
      await apiRequest(endpoint, { method: 'PATCH' });
      toast.success(
        archiveTarget.isArchived
          ? `${archiveTarget.companyName} restored.`
          : `${archiveTarget.companyName} archived (all linked projects preserved).`
      );
      setArchiveTarget(null);
      if (detailClient?.id === archiveTarget.id) setDetailClient(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Operation failed.');
    }
  };

  return (
    <div className="space-y-4 xl:space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-display text-[28px] font-medium leading-[1.1] text-ink sm:text-[34px]">
            Clients
          </h1>
          <p className="mt-1 text-[14.5px] text-sub">
            Single 360° relationship view with linked projects, follow-ups, and
            soft-archiving.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" /> Add Client
        </Button>
      </div>

      <section className="card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1 rounded-full bg-muted p-1">
            {(
              [
                { key: 'active', label: 'Active' },
                { key: 'archived', label: 'Archived' },
                { key: 'all', label: 'All Clients' },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                  tab === item.key
                    ? 'bg-inverse text-on-inverse'
                    : 'text-sub hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search companies..."
                className="w-[200px] pl-9"
              />
            </div>
            <Select
              aria-label="Filter by service"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-[180px]"
            >
              <option value="">All Service Lines</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-[13.5px] text-sub">
            Loading clients...
          </div>
        ) : clients.length === 0 ? (
          <EmptyState
            icon={Users}
            title={
              tab === 'archived' ? 'No archived clients' : 'No clients found'
            }
            description={
              tab === 'archived'
                ? 'Archived clients remain safely preserved here with all linked historical records.'
                : 'Add a client manually or convert a confirmed enquiry.'
            }
            actionLabel={tab !== 'archived' ? 'Add Client' : undefined}
            onAction={tab !== 'archived' ? openCreate : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {clients.map((c) => (
              <article
                key={c.id}
                className="flex flex-col justify-between rounded-[20px] bg-muted/65 p-4 ring-1 ring-inset ring-line transition-all hover:bg-muted"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openDetail(c.id)}
                      className="flex min-w-0 items-center gap-3 text-left"
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-inverse text-[13px] font-semibold text-on-inverse">
                        {c.companyName
                          .split(' ')
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join('')
                          .toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-medium text-ink hover:underline">
                          {c.companyName}
                        </p>
                        <p className="truncate text-[12.5px] text-sub">
                          {c.contactName}
                          {c.industry ? ` · ${c.industry}` : ''}
                        </p>
                      </div>
                    </button>
                    {c.isArchived && (
                      <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-sub ring-1 ring-line">
                        Archived
                      </span>
                    )}
                  </div>

                  <div className="mt-3 space-y-1 text-[12.5px] text-sub">
                    <p className="flex items-center gap-2 truncate">
                      <Mail className="size-3.5 shrink-0 text-faint" />
                      {c.email}
                    </p>
                    {c.website && (
                      <p className="flex items-center gap-2 truncate">
                        <Globe className="size-3.5 shrink-0 text-faint" />
                        {c.website.replace(/^https?:\/\//, '')}
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {c.serviceCategories.map((s) => (
                      <ServiceChip
                        key={s.id}
                        name={s.name}
                        colorHex={s.colorHex}
                      />
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                  <div className="tnum flex items-center gap-3 text-[12px] text-sub">
                    <span>
                      <strong className="font-semibold text-ink">
                        {c._count?.projects ?? 0}
                      </strong>{' '}
                      {(c._count?.projects ?? 0) === 1 ? 'project' : 'projects'}
                    </span>
                    <span>
                      <strong className="font-semibold text-ink">
                        {c._count?.followUps ?? 0}
                      </strong>{' '}
                      {(c._count?.followUps ?? 0) === 1 ? 'note' : 'notes'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      aria-label={`Edit ${c.companyName}`}
                      className="flex size-8 items-center justify-center rounded-full bg-surface text-sub ring-1 ring-line hover:text-ink"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setArchiveTarget(c)}
                      aria-label={
                        c.isArchived
                          ? `Restore ${c.companyName}`
                          : `Archive ${c.companyName}`
                      }
                      title={c.isArchived ? 'Restore client' : 'Archive client'}
                      className="flex size-8 items-center justify-center rounded-full bg-surface text-sub ring-1 ring-line hover:text-ink"
                    >
                      {c.isArchived ? (
                        <ArchiveRestore className="size-3.5 text-brand-600" />
                      ) : (
                        <Archive className="size-3.5" />
                      )}
                    </button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openDetail(c.id)}
                      className="ml-1 h-8 px-3 text-[12px]"
                    >
                      View 360°
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Client 360° Relationship SlideOver */}
      <SlideOver
        open={Boolean(detailClient) || detailLoading}
        onClose={() => setDetailClient(null)}
        title={detailClient?.companyName || 'Loading client...'}
        subtitle={
          detailClient
            ? `${detailClient.contactName} · ${detailClient.email}${detailClient.isArchived ? ' · Archived' : ''}`
            : undefined
        }
      >
        {detailLoading || !detailClient ? (
          <p className="py-12 text-center text-[13.5px] text-sub">
            Loading unified client history...
          </p>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => {
                  setDetailClient(null);
                  navigate(`/projects?new=1&clientId=${detailClient.id}`);
                }}
              >
                <Plus className="size-3.5" /> New Project
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => openEdit(detailClient)}
              >
                <Pencil className="size-3.5" /> Edit Profile
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setArchiveTarget(detailClient)}
              >
                {detailClient.isArchived ? (
                  <>
                    <ArchiveRestore className="size-3.5" /> Restore
                  </>
                ) : (
                  <>
                    <Archive className="size-3.5" /> Archive
                  </>
                )}
              </Button>
            </div>

            {/* Profile Card */}
            <div className="inset grid grid-cols-1 gap-3 p-4 text-[13px] sm:grid-cols-2">
              <div>
                <p className="text-[11.5px] text-faint">Phone</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-ink">
                  <Phone className="size-3.5 text-sub" />
                  {detailClient.phone || '—'}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] text-faint">Website</p>
                {detailClient.website ? (
                  <a
                    href={
                      detailClient.website.startsWith('http')
                        ? detailClient.website
                        : `https://${detailClient.website}`
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="mt-0.5 inline-flex items-center gap-1 text-brand-600 hover:underline dark:text-emerald-400"
                  >
                    {detailClient.website}
                    <ExternalLink className="size-3" />
                  </a>
                ) : (
                  <p className="mt-0.5 text-ink">—</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <p className="text-[11.5px] text-faint">Service Requirements</p>
                <p className="mt-0.5 leading-relaxed text-ink">
                  {detailClient.serviceRequirements || '—'}
                </p>
              </div>
              {detailClient.notes && (
                <div className="sm:col-span-2">
                  <p className="text-[11.5px] text-faint">Internal Notes</p>
                  <p className="mt-0.5 leading-relaxed text-sub">
                    {detailClient.notes}
                  </p>
                </div>
              )}
            </div>

            {/* Linked Projects */}
            <div>
              <h3 className="mb-2.5 flex items-center gap-2 text-[15px] font-medium text-ink">
                <FolderKanban className="size-4 text-brand-600" />
                Projects ({detailClient.projects.length})
              </h3>
              {detailClient.projects.length === 0 ? (
                <p className="inset p-4 text-[13px] text-sub">
                  No projects linked yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {detailClient.projects.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => navigate(`/projects/${p.id}`)}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl bg-muted p-3.5 text-left ring-1 ring-inset ring-line hover:ring-brand-500/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-medium text-ink">
                          {p.title}
                        </p>
                        <p className="text-[12px] text-sub">
                          {p.projectCode} · Due {formatDate(p.deadline)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <ProjectStatusBadge status={p.status} />
                        <span className="tnum text-[12px] font-semibold text-ink">
                          {p.progressPercent}%
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Follow-up Timeline */}
            <div>
              <h3 className="mb-2.5 text-[15px] font-medium text-ink">
                Follow-up History ({detailClient.followUps.length})
              </h3>
              {detailClient.followUps.length === 0 ? (
                <p className="inset p-4 text-[13px] text-sub">
                  No discussions logged yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {detailClient.followUps.map((f) => (
                    <div key={f.id} className="inset p-3.5 text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-ink">
                          {CHANNEL_LABELS[f.channel]}
                        </span>
                        <span className="tnum text-[11.5px] text-sub">
                          {formatDate(f.followUpDate)}
                        </span>
                      </div>
                      <p className="mt-1 leading-relaxed text-sub">
                        {f.discussionNotes}
                      </p>
                      {f.nextAction && (
                        <p className="mt-1.5 text-[12px] font-medium text-brand-600 dark:text-emerald-400">
                          Next: {f.nextAction}{' '}
                          {f.nextActionDate
                            ? `(${formatDate(f.nextActionDate)})`
                            : ''}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Linked Documents */}
            <div>
              <h3 className="mb-2.5 text-[15px] font-medium text-ink">
                Documents ({detailClient.documents.length})
              </h3>
              {detailClient.documents.length === 0 ? (
                <p className="inset p-4 text-[13px] text-sub">
                  No documents uploaded for this client yet.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {detailClient.documents.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between rounded-xl bg-muted px-3.5 py-2.5 text-[13px]"
                    >
                      <span className="truncate font-medium text-ink">
                        {d.title}
                      </span>
                      <span className="tnum shrink-0 text-[11.5px] text-sub">
                        {formatBytes(d.sizeBytes)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOver>

      {/* Create / Edit Client Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Client Profile' : 'Add New Client'}
        subtitle="Centralize company details, contact info, and service requirements."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <FieldLabel required>Company Name</FieldLabel>
              <Input
                value={form.companyName}
                onChange={(e) =>
                  setForm({ ...form, companyName: e.target.value })
                }
                required
              />
            </div>
            <div>
              <FieldLabel required>Primary Contact</FieldLabel>
              <Input
                value={form.contactName}
                onChange={(e) =>
                  setForm({ ...form, contactName: e.target.value })
                }
                required
              />
            </div>
            <div>
              <FieldLabel required>Email</FieldLabel>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel>Phone</FieldLabel>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Website</FieldLabel>
              <Input
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://company.com"
              />
            </div>
            <div>
              <FieldLabel>Industry</FieldLabel>
              <Input
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                placeholder="FinTech, Healthcare, Retail..."
              />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Location / Address</FieldLabel>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </div>

          <div>
            <FieldLabel>Service Categories</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const selected = form.serviceCategoryIds.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleService(cat.id)}
                    className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                      selected
                        ? 'bg-inverse text-on-inverse'
                        : 'bg-muted text-sub ring-1 ring-inset ring-line hover:text-ink'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <FieldLabel>Service Requirements</FieldLabel>
            <Textarea
              value={form.serviceRequirements}
              onChange={(e) =>
                setForm({ ...form, serviceRequirements: e.target.value })
              }
              placeholder="Outline core deliverables and business objectives..."
            />
          </div>

          <div>
            <FieldLabel>Internal Notes</FieldLabel>
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Preferred meeting cadence, stakeholder context..."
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
              {editing ? 'Save Changes' : 'Create Client'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={
          archiveTarget?.isArchived ? 'Restore Client' : 'Archive Client'
        }
        message={
          archiveTarget?.isArchived
            ? `Restore ${archiveTarget.companyName} to the active clients list?`
            : `Archive ${archiveTarget?.companyName}? Soft-archiving preserves all linked projects, follow-ups, documents, and historical dashboard metrics.`
        }
        confirmLabel={archiveTarget?.isArchived ? 'Restore' : 'Archive'}
        onConfirm={handleArchiveToggle}
        onCancel={() => setArchiveTarget(null)}
      />
    </div>
  );
}
