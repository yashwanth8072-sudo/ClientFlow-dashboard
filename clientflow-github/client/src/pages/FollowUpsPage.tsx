import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Circle,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { apiRequest, buildQuery } from '../lib/api';
import { CHANNEL_LABELS, daysUntil, formatDate, formatDateInput } from '../lib/format';
import type { Client, Enquiry, FollowUp, FollowUpChannel } from '../types';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { FieldLabel, Input, Select, Textarea } from '../components/ui/Field';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'upcoming', label: 'Next 7 Days' },
  { key: 'pending', label: 'Pending' },
  { key: 'completed', label: 'Completed' },
];

export function FollowUpsPage() {
  const [params] = useSearchParams();
  const toast = useToast();

  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [filter, setFilter] = useState(params.get('filter') || 'all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FollowUp | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FollowUp | null>(null);

  const [form, setForm] = useState({
    linkType: 'client' as 'client' | 'enquiry',
    clientId: '',
    enquiryId: '',
    channel: 'CALL' as FollowUpChannel,
    followUpDate: new Date().toISOString().slice(0, 10),
    nextActionDate: '',
    discussionNotes: '',
    nextAction: '',
    isCompleted: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [fuRes, cRes, eRes] = await Promise.all([
        apiRequest<{ followUps: FollowUp[] }>(
          `/followups${buildQuery({ filter, search })}`
        ),
        apiRequest<{ clients: Client[] }>('/clients?archived=all'),
        apiRequest<{ enquiries: Enquiry[] }>('/enquiries'),
      ]);
      setFollowUps(fuRes.followUps);
      setClients(cRes.clients);
      setEnquiries(eRes.enquiries);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load follow-ups.'
      );
    } finally {
      setLoading(false);
    }
  }, [filter, search, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    const next = new Date();
    next.setDate(next.getDate() + 3);
    setForm({
      linkType: 'client',
      clientId: clients[0]?.id || '',
      enquiryId: '',
      channel: 'CALL',
      followUpDate: new Date().toISOString().slice(0, 10),
      nextActionDate: next.toISOString().slice(0, 10),
      discussionNotes: '',
      nextAction: '',
      isCompleted: false,
    });
    setModalOpen(true);
  };

  const openEdit = (f: FollowUp) => {
    setEditing(f);
    setForm({
      linkType: f.clientId ? 'client' : 'enquiry',
      clientId: f.clientId || '',
      enquiryId: f.enquiryId || '',
      channel: f.channel,
      followUpDate: formatDateInput(f.followUpDate),
      nextActionDate: formatDateInput(f.nextActionDate),
      discussionNotes: f.discussionNotes,
      nextAction: f.nextAction || '',
      isCompleted: f.isCompleted,
    });
    setModalOpen(true);
  };

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setSaving(true);
    try {
      const payload = {
        clientId: form.linkType === 'client' ? form.clientId || null : null,
        enquiryId: form.linkType === 'enquiry' ? form.enquiryId || null : null,
        channel: form.channel,
        followUpDate: form.followUpDate,
        nextActionDate: form.nextActionDate || null,
        discussionNotes: form.discussionNotes,
        nextAction: form.nextAction || null,
        isCompleted: form.isCompleted,
      };
      if (editing) {
        await apiRequest(`/followups/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Follow-up updated.');
      } else {
        await apiRequest('/followups', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Follow-up logged.');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const toggleComplete = async (f: FollowUp) => {
    try {
      await apiRequest(`/followups/${f.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isCompleted: !f.isCompleted }),
      });
      toast.success(
        f.isCompleted ? 'Marked pending.' : 'Follow-up completed!'
      );
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/followups/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success('Follow-up removed.');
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
            Follow-ups
          </h1>
          <p className="mt-1 text-[14.5px] text-sub">
            Structured call logs, discussion notes, and next-action reminders so
            nothing slips.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="size-4" /> Log Follow-up
        </Button>
      </div>

      <section className="card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-full bg-muted p-1">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                  filter === f.key
                    ? 'bg-inverse text-on-inverse'
                    : 'text-sub hover:text-ink'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes or clients..."
              className="w-[220px] pl-9"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-[13.5px] text-sub">
            Loading follow-up logs...
          </div>
        ) : followUps.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No follow-ups in this view"
            description="Log client calls, meetings, and next action dates tied to either an enquiry or client."
            actionLabel="Log Follow-up"
            onAction={openCreate}
          />
        ) : (
          <div className="space-y-3">
            {followUps.map((f) => {
              const targetLabel = f.client
                ? f.client.companyName
                : f.enquiry
                  ? `${f.enquiry.enquiryCode} · ${f.enquiry.companyName}`
                  : 'Unlinked';
              return (
                <article
                  key={f.id}
                  className={`flex flex-col gap-3 rounded-[18px] p-4 ring-1 ring-inset transition-colors sm:flex-row sm:items-start ${
                    f.isOverdue
                      ? 'bg-danger/[0.04] ring-danger/25'
                      : 'bg-muted/60 ring-line'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleComplete(f)}
                    aria-label={
                      f.isCompleted ? 'Mark as pending' : 'Mark completed'
                    }
                    className="mt-0.5 shrink-0 text-sub hover:text-brand-600"
                  >
                    {f.isCompleted ? (
                      <CheckCircle2 className="size-5 text-success" />
                    ) : (
                      <Circle className="size-5" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-medium text-ink">
                        {targetLabel}
                      </span>
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11.5px] font-medium text-sub ring-1 ring-line">
                        {CHANNEL_LABELS[f.channel]}
                      </span>
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-sub ring-1 ring-line">
                        {f.client ? 'Client' : 'Enquiry'}
                      </span>
                      {f.isOverdue && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-danger/12 px-2.5 py-0.5 text-[11px] font-semibold text-danger">
                          <AlertTriangle className="size-3" />
                          {daysUntil(f.nextActionDate)}
                        </span>
                      )}
                    </div>

                    <p
                      className={`mt-1.5 text-[13.5px] leading-relaxed ${
                        f.isCompleted ? 'text-sub line-through' : 'text-ink'
                      }`}
                    >
                      {f.discussionNotes}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-sub">
                      <span className="tnum">
                        Logged: {formatDate(f.followUpDate)}
                      </span>
                      {f.nextAction && (
                        <span className="font-medium text-brand-600 dark:text-emerald-400">
                          Next: {f.nextAction}
                        </span>
                      )}
                      {f.nextActionDate && (
                        <span
                          className={`tnum font-medium ${
                            f.isOverdue ? 'text-danger' : 'text-ink'
                          }`}
                        >
                          Action due: {formatDate(f.nextActionDate)}
                        </span>
                      )}
                      {f.createdBy && <span>By {f.createdBy.name}</span>}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(f)}
                      aria-label="Edit follow-up"
                      className="flex size-8 items-center justify-center rounded-full bg-surface text-sub ring-1 ring-line hover:text-ink"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(f)}
                      aria-label="Delete follow-up"
                      className="flex size-8 items-center justify-center rounded-full bg-surface text-sub ring-1 ring-line hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Follow-up Record' : 'Log Follow-up Interaction'}
        subtitle="Tie discussions and next actions to a client or an enquiry."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
            <button
              type="button"
              onClick={() => setForm({ ...form, linkType: 'client' })}
              className={`rounded-full py-2 text-[13px] font-medium ${
                form.linkType === 'client'
                  ? 'bg-inverse text-on-inverse'
                  : 'text-sub'
              }`}
            >
              Link to Client
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, linkType: 'enquiry' })}
              className={`rounded-full py-2 text-[13px] font-medium ${
                form.linkType === 'enquiry'
                  ? 'bg-inverse text-on-inverse'
                  : 'text-sub'
              }`}
            >
              Link to Enquiry
            </button>
          </div>

          {form.linkType === 'client' ? (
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
                    {c.companyName} ({c.contactName})
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <div>
              <FieldLabel required>Enquiry</FieldLabel>
              <Select
                value={form.enquiryId}
                onChange={(e) => setForm({ ...form, enquiryId: e.target.value })}
                required
              >
                <option value="">Select enquiry...</option>
                {enquiries.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.enquiryCode} — {e.companyName} ({e.title})
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <FieldLabel>Channel</FieldLabel>
              <Select
                value={form.channel}
                onChange={(e) =>
                  setForm({ ...form, channel: e.target.value as FollowUpChannel })
                }
              >
                {Object.entries(CHANNEL_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Follow-up Date</FieldLabel>
              <Input
                type="date"
                value={form.followUpDate}
                onChange={(e) =>
                  setForm({ ...form, followUpDate: e.target.value })
                }
                required
              />
            </div>
            <div>
              <FieldLabel>Next Action Date</FieldLabel>
              <Input
                type="date"
                value={form.nextActionDate}
                onChange={(e) =>
                  setForm({ ...form, nextActionDate: e.target.value })
                }
              />
            </div>
          </div>

          <div>
            <FieldLabel required>Discussion Notes</FieldLabel>
            <Textarea
              value={form.discussionNotes}
              onChange={(e) =>
                setForm({ ...form, discussionNotes: e.target.value })
              }
              placeholder="Summarize key decisions, requirements clarified, or feedback..."
              required
            />
          </div>

          <div>
            <FieldLabel>Next Action</FieldLabel>
            <Input
              value={form.nextAction}
              onChange={(e) => setForm({ ...form, nextAction: e.target.value })}
              placeholder="e.g. Send revised proposal PDF and confirm launch window"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink">
            <input
              type="checkbox"
              checked={form.isCompleted}
              onChange={(e) =>
                setForm({ ...form, isCompleted: e.target.checked })
              }
              className="size-4 accent-emerald-600"
            />
            Mark follow-up as completed
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Changes' : 'Log Follow-up'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Follow-up"
        message="Remove this follow-up interaction log permanently?"
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
