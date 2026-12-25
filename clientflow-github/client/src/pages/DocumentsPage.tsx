import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  FileText,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiDownload, apiRequest, buildQuery } from '../lib/api';
import {
  DOC_CATEGORY_LABELS,
  formatBytes,
  formatDate,
  triggerBlobDownload,
} from '../lib/format';
import type {
  Client,
  DocumentCategory,
  DocumentRecord,
  Project,
} from '../types';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { FieldLabel, Input, Select, Textarea } from '../components/ui/Field';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';

export function DocumentsPage() {
  const toast = useToast();

  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState('');
  const [clientId, setClientId] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('PROPOSAL');
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DocumentRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, pRes, cRes] = await Promise.all([
        apiRequest<{ documents: DocumentRecord[] }>(
          `/documents${buildQuery({ search, category: categoryFilter })}`
        ),
        apiRequest<{ projects: Project[] }>('/projects'),
        apiRequest<{ clients: Client[] }>('/clients?archived=all'),
      ]);
      setDocs(dRes.documents);
      setProjects(pRes.projects);
      setClients(cRes.clients);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load documents.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', title || file.name);
      fd.append('category', category);
      if (projectId) fd.append('projectId', projectId);
      if (clientId) fd.append('clientId', clientId);
      if (notes) fd.append('notes', notes);

      await apiRequest('/documents/upload', { method: 'POST', body: fd });
      toast.success('Document uploaded and stored.');
      setUploadOpen(false);
      setFile(null);
      setTitle('');
      setProjectId('');
      setClientId('');
      setNotes('');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: DocumentRecord) => {
    try {
      const blob = await apiDownload(`/documents/${doc.id}/download`);
      triggerBlobDownload(blob, doc.originalName);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/documents/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success('Document deleted.');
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
            Documents
          </h1>
          <p className="mt-1 text-[14.5px] text-sub">
            Centralised proposals, signed contracts, design specs, and project
            deliverables with S3-compatible storage adapter.
          </p>
        </div>
        <Button onClick={() => setUploadOpen(true)}>
          <Upload className="size-4" /> Upload Document
        </Button>
      </div>

      <section className="card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-full bg-muted p-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('')}
              className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium ${
                categoryFilter === ''
                  ? 'bg-inverse text-on-inverse'
                  : 'text-sub hover:text-ink'
              }`}
            >
              All
            </button>
            {(Object.keys(DOC_CATEGORY_LABELS) as DocumentCategory[])
              .slice(0, 5)
              .map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-full px-3 py-1.5 text-[12.5px] font-medium ${
                    categoryFilter === cat
                      ? 'bg-inverse text-on-inverse'
                      : 'text-sub hover:text-ink'
                  }`}
                >
                  {DOC_CATEGORY_LABELS[cat]}
                </button>
              ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents..."
              className="w-[220px] pl-9"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-[13.5px] text-sub">
            Loading documents...
          </div>
        ) : docs.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No documents uploaded"
            description="Upload proposals, SOW contracts, Figma exports, or reference files linked to projects."
            actionLabel="Upload Document"
            onAction={() => setUploadOpen(true)}
          />
        ) : (
          <div className="clean-scroll overflow-x-auto rounded-2xl ring-1 ring-inset ring-line">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="bg-muted text-[12.5px] font-medium text-sub">
                  <th className="px-4 py-3">Document</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Linked Project / Client</th>
                  <th className="px-3 py-3">Size</th>
                  <th className="px-3 py-3">Uploaded</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-[13.5px]">
                {docs.map((d) => (
                  <tr key={d.id} className="hover:bg-muted/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-600 dark:text-emerald-300">
                          <FileText className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">
                            {d.title}
                          </p>
                          <p className="truncate text-[11.5px] text-sub">
                            {d.originalName}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-muted px-2.5 py-1 text-[12px] font-medium text-ink ring-1 ring-inset ring-line">
                        {DOC_CATEGORY_LABELS[d.category]}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-sub">
                      <p className="text-ink">
                        {d.project
                          ? `${d.project.projectCode} · ${d.project.title}`
                          : '—'}
                      </p>
                      <p className="text-[12px]">
                        {d.client?.companyName || ''}
                      </p>
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-3 text-sub">
                      {formatBytes(d.sizeBytes)}
                    </td>
                    <td className="tnum whitespace-nowrap px-3 py-3 text-sub">
                      <p>{formatDate(d.uploadedAt)}</p>
                      <p className="text-[11.5px]">
                        {d.uploadedBy?.name || ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleDownload(d)}
                        >
                          <Download className="size-3.5" /> Download
                        </Button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(d)}
                          aria-label={`Delete ${d.title}`}
                          className="flex size-9 items-center justify-center rounded-xl bg-muted text-sub hover:bg-danger/10 hover:text-danger"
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

      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Document"
        subtitle="Supported: PDF, Office docs, CSV, TXT, MD, JSON, images, ZIP (max 10 MB)."
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-muted/60 px-6 py-8 text-center transition-colors hover:border-brand-500">
            <Upload className="size-6 text-sub" />
            <span className="mt-2 text-[13.5px] font-medium text-ink">
              {file ? file.name : 'Choose a file to upload'}
            </span>
            <span className="mt-0.5 text-[12px] text-sub">
              {file
                ? formatBytes(file.size)
                : 'Metadata is persisted in PostgreSQL'}
            </span>
            <input
              type="file"
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0] || null;
                setFile(picked);
                if (picked && !title) setTitle(picked.name);
              }}
              required
            />
          </label>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FieldLabel>Display Title</FieldLabel>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Approved Scope & Proposal v2"
              />
            </div>
            <div>
              <FieldLabel>Category</FieldLabel>
              <Select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as DocumentCategory)
                }
              >
                {Object.entries(DOC_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Link to Project</FieldLabel>
              <Select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
              >
                <option value="">None</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectCode} — {p.title}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Link to Client (auto-filled from project)</FieldLabel>
              <Select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
              >
                <option value="">Auto / None</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <FieldLabel>Notes</FieldLabel>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Revision notes or document summary..."
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setUploadOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={uploading} disabled={!file}>
              Upload File
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Document"
        message={`Delete "${deleteTarget?.title}" from storage and the database?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
