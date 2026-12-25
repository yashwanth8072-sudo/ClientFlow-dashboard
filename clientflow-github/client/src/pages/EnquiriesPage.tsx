import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRightLeft,
  Inbox,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { apiRequest, buildQuery } from '../lib/api';
import {
  ENQUIRY_SOURCE_LABELS,
  formatCurrency,
  formatDate,
  formatDateInput,
} from '../lib/format';
import type {
  Enquiry,
  EnquirySource,
  EnquiryStatus,
  ProjectPriority,
  ServiceCategory,
} from '../types';
import { EnquiryStatusBadge, ServiceChip } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { FieldLabel, Input, Select, Textarea } from '../components/ui/Field';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';

const STATUS_TABS: Array<{ key: string; label: string }> = [
  { key: '', label: 'All' },
  { key: 'NEW', label: 'New' },
  { key: 'CONTACTED', label: 'Contacted' },
  { key: 'PROPOSAL_SENT', label: 'Proposal Sent' },
  { key: 'CONVERTED', label: 'Converted' },
  { key: 'LOST', label: 'Lost' },
];

export function EnquiriesPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const toast = useToast();

  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(params.get('status') || '');
  const [sourceFilter, setSourceFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Enquiry | null>(null);
  const [saving, setSaving] = useState(false);

  const [convertTarget, setConvertTarget] = useState<Enquiry | null>(null);
  const [createProjectOnConvert, setCreateProjectOnConvert] = useState(true);
  const [convertDeadline, setConvertDeadline] = useState('');
  const [convertPriority, setConvertPriority] = useState<ProjectPriority>('MEDIUM');
  const [convertCategoryId, setConvertCategoryId] = useState('');
  const [converting, setConverting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Enquiry | null>(null);

  const [form, setForm] = useState({
    title: '',
    companyName: '',
    contactName: '',
    email: '',
    phone: '',
    website: '',
    source: 'WEBSITE' as EnquirySource,
    status: 'NEW' as EnquiryStatus,
    enquiryDate: new Date().toISOString().slice(0, 10),
    estimatedValue: '',
    description: '',
    serviceCategoryIds: [] as string[],
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [enqRes, catRes] = await Promise.all([
        apiRequest<{ enquiries: Enquiry[] }>(
          `/enquiries${buildQuery({
            search,
            status: statusFilter,
            source: sourceFilter,
            serviceCategoryId: categoryFilter,
          })}`
        ),
        apiRequest<{ categories: ServiceCategory[] }>('/categories'),
      ]);
      setEnquiries(enqRes.enquiries);
      setCategories(catRes.categories);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load enquiries.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, sourceFilter, categoryFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (params.get('new') === '1') {
      openCreate();
      params.delete('new');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      companyName: '',
      contactName: '',
      email: '',
      phone: '',
      website: '',
      source: 'WEBSITE',
      status: 'NEW',
      enquiryDate: new Date().toISOString().slice(0, 10),
      estimatedValue: '',
      description: '',
      serviceCategoryIds: [],
    });
    setModalOpen(true);
  };

  const openEdit = (e: Enquiry) => {
    setEditing(e);
    setForm({
      title: e.title,
      companyName: e.companyName,
      contactName: e.contactName,
      email: e.email,
      phone: e.phone || '',
      website: e.website || '',
      source: e.source,
      status: e.status,
      enquiryDate: formatDateInput(e.enquiryDate),
      estimatedValue: e.estimatedValue ? String(e.estimatedValue) : '',
      description: e.description || '',
      serviceCategoryIds: e.serviceCategories.map((c) => c.id),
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
      const payload = {
        ...form,
        estimatedValue: form.estimatedValue ? Number(form.estimatedValue) : null,
      };
      if (editing) {
        await apiRequest(`/enquiries/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Enquiry updated.');
      } else {
        await apiRequest('/enquiries', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Enquiry recorded.');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const openConvert = (e: Enquiry) => {
    const def = new Date();
    def.setDate(def.getDate() + 45);
    setConvertTarget(e);
    setCreateProjectOnConvert(true);
    setConvertDeadline(def.toISOString().slice(0, 10));
    setConvertPriority('HIGH');
    setConvertCategoryId(
      e.serviceCategories[0]?.id || categories[0]?.id || ''
    );
  };

  const handleConvert = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!convertTarget) return;
    setConverting(true);
    try {
      const res = await apiRequest<{
        client: { id: string; companyName: string };
        project: { id: string } | null;
      }>(`/enquiries/${convertTarget.id}/convert`, {
        method: 'POST',
        body: JSON.stringify({
          createProject: createProjectOnConvert,
          serviceCategoryId: convertCategoryId || undefined,
          deadline: convertDeadline || undefined,
          priority: convertPriority,
        }),
      });
      toast.success(
        res.project
          ? `Converted ${res.client.companyName} and created project!`
          : `Converted ${res.client.companyName} to a Client.`
      );
      setConvertTarget(null);
      if (res.project) navigate(`/projects/${res.project.id}`);
      else load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Conversion failed.');
    } finally {
      setConverting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/enquiries/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success('Enquiry deleted.');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const totalPipeline = enquiries
    .filter((e) => e.status !== 'LOST')
    .reduce((sum, e) => sum + (e.estimatedValue || 0), 0);

  return (
    <div className="space-y-4 xl:space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-display text-[28px] font-medium leading-[1.1] text-ink sm:text-[34px]">
            Enquiries
          </h1>
          <p className="mt-1 text-[14.5px] text-sub">
            Capture incoming leads, track status, and convert straight into
            clients and projects.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" /> New Enquiry
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-[12.5px] text-sub">Total Enquiries</p>
          <p className="h-display tnum mt-1.5 text-[28px] font-medium text-ink">
            {enquiries.length}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[12.5px] text-sub">New Leads</p>
          <p className="h-display tnum mt-1.5 text-[28px] font-medium text-brand-600 dark:text-emerald-400">
            {enquiries.filter((e) => e.status === 'NEW').length}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[12.5px] text-sub">Proposals Sent</p>
          <p className="h-display tnum mt-1.5 text-[28px] font-medium text-ink">
            {enquiries.filter((e) => e.status === 'PROPOSAL_SENT').length}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-[12.5px] text-sub">Active Pipeline Value</p>
          <p className="h-display tnum mt-1.5 text-[28px] font-medium text-ink">
            {formatCurrency(totalPipeline)}
          </p>
        </div>
      </div>

      <section className="card p-4 sm:p-5">
        {/* Status Pills + Filters */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 rounded-full bg-muted p-1">
            {STATUS_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setStatusFilter(t.key)}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                  statusFilter === t.key
                    ? 'bg-inverse text-on-inverse'
                    : 'text-sub hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search leads..."
                className="w-[180px] pl-9"
              />
            </div>
            <Select
              aria-label="Filter by source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-[140px]"
            >
              <option value="">All Sources</option>
              {Object.entries(ENQUIRY_SOURCE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by service"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-[170px]"
            >
              <option value="">All Services</option>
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
            Loading enquiries...
          </div>
        ) : enquiries.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No enquiries found"
            description="Record incoming website, referral, or LinkedIn enquiries to kick off your client pipeline."
            actionLabel="New Enquiry"
            onAction={openCreate}
          />
        ) : (
          <div className="clean-scroll overflow-x-auto rounded-2xl ring-1 ring-inset ring-line">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead>
                <tr className="bg-muted text-[12.5px] font-medium text-sub">
                  <th className="px-4 py-3">ID</th>
                  <th className="px-3 py-3">Enquiry & Company</th>
                  <th className="px-3 py-3">Requested Services</th>
                  <th className="px-3 py-3">Source</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Est. Value</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-[13.5px]">
                {enquiries.map((e) => (
                  <tr key={e.id} className="hover:bg-muted/50">
                    <td className="tnum whitespace-nowrap px-4 py-3 text-[12.5px] font-medium text-sub">
                      {e.enquiryCode}
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-ink">{e.title}</p>
                      <p className="text-[12px] text-sub">
                        {e.companyName} · {e.contactName}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {e.serviceCategories.length === 0 ? (
                          <span className="text-[12px] text-faint">—</span>
                        ) : (
                          e.serviceCategories.map((c) => (
                            <ServiceChip
                              key={c.id}
                              name={c.name}
                              colorHex={c.colorHex}
                            />
                          ))
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-sub">
                      {ENQUIRY_SOURCE_LABELS[e.source]}
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-3 text-sub">
                      {formatDate(e.enquiryDate)}
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-3 font-medium text-ink">
                      {formatCurrency(e.estimatedValue)}
                    </td>
                    <td className="px-3 py-3">
                      <EnquiryStatusBadge status={e.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {e.status !== 'CONVERTED' && e.status !== 'LOST' && (
                          <Button
                            size="sm"
                            variant="brand"
                            onClick={() => openConvert(e)}
                          >
                            <ArrowRightLeft className="size-3.5" />
                            Convert
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(e)}
                          aria-label="Edit enquiry"
                          className="flex size-8 items-center justify-center rounded-full bg-muted text-sub hover:text-ink"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(e)}
                          aria-label="Delete enquiry"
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
        )}
      </section>

      {/* Create / Edit Enquiry Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.enquiryCode}` : 'Record New Enquiry'}
        subtitle="Track incoming client requirements before confirmation."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FieldLabel required>Enquiry Title</FieldLabel>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Custom Dealer Ordering Portal"
                required
              />
            </div>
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
              <FieldLabel required>Contact Person</FieldLabel>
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
              <FieldLabel>Enquiry Source</FieldLabel>
              <Select
                value={form.source}
                onChange={(e) =>
                  setForm({ ...form, source: e.target.value as EnquirySource })
                }
              >
                {Object.entries(ENQUIRY_SOURCE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Status</FieldLabel>
              <Select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as EnquiryStatus })
                }
              >
                {STATUS_TABS.filter((t) => t.key).map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Enquiry Date</FieldLabel>
              <Input
                type="date"
                value={form.enquiryDate}
                onChange={(e) =>
                  setForm({ ...form, enquiryDate: e.target.value })
                }
              />
            </div>
            <div>
              <FieldLabel>Estimated Value (USD)</FieldLabel>
              <Input
                type="number"
                min={0}
                value={form.estimatedValue}
                onChange={(e) =>
                  setForm({ ...form, estimatedValue: e.target.value })
                }
                placeholder="15000"
              />
            </div>
          </div>

          <div>
            <FieldLabel>Requested Services</FieldLabel>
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
            <FieldLabel>Requirements & Notes</FieldLabel>
            <Textarea
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Summarize client goals, timeline expectations, and initial scope..."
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
              {editing ? 'Save Changes' : 'Record Enquiry'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* One-Click Convert Modal */}
      <Modal
        open={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title="Convert Enquiry"
        subtitle={
          convertTarget
            ? `Promote "${convertTarget.companyName}" into an active Client record (preserving follow-up history).`
            : undefined
        }
      >
        <form onSubmit={handleConvert} className="space-y-4">
          <label className="inset flex cursor-pointer items-center gap-3 p-3.5">
            <input
              type="checkbox"
              checked={createProjectOnConvert}
              onChange={(e) => setCreateProjectOnConvert(e.target.checked)}
              className="size-4 accent-emerald-600"
            />
            <div>
              <p className="text-[13.5px] font-medium text-ink">
                Also create a linked Project immediately
              </p>
              <p className="text-[12px] text-sub">
                Starts in Planning stage with scope and budget carried over.
              </p>
            </div>
          </label>

          {createProjectOnConvert && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <FieldLabel>Primary Service Category</FieldLabel>
                <Select
                  value={convertCategoryId}
                  onChange={(e) => setConvertCategoryId(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <FieldLabel>Target Deadline</FieldLabel>
                <Input
                  type="date"
                  value={convertDeadline}
                  onChange={(e) => setConvertDeadline(e.target.value)}
                  required
                />
              </div>
              <div>
                <FieldLabel>Priority</FieldLabel>
                <Select
                  value={convertPriority}
                  onChange={(e) =>
                    setConvertPriority(e.target.value as ProjectPriority)
                  }
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </Select>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConvertTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="brand" loading={converting}>
              <ArrowRightLeft className="size-4" />
              Confirm Conversion
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Enquiry"
        message={`Delete enquiry ${deleteTarget?.enquiryCode} (${deleteTarget?.companyName})? Linked follow-ups will also be removed.`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
