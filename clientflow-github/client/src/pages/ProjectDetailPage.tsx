import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Circle,
  Download,
  FileText,
  Flag,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiDownload, apiRequest } from '../lib/api';
import {
  daysUntil,
  DOC_CATEGORY_LABELS,
  formatBytes,
  formatCurrency,
  formatDate,
  PROJECT_STATUS_META,
  triggerBlobDownload,
} from '../lib/format';
import type {
  DocumentCategory,
  MilestoneStatus,
  Project,
  ProjectPriority,
  ProjectStatus,
  User,
} from '../types';
import {
  PriorityBadge,
  ProjectStatusBadge,
  ServiceChip,
} from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { FieldLabel, Input, Select, Textarea } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';

export function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [team, setTeam] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [milestoneModal, setMilestoneModal] = useState(false);
  const [mForm, setMForm] = useState({
    title: '',
    description: '',
    dueDate: new Date().toISOString().slice(0, 10),
  });

  const [taskModal, setTaskModal] = useState(false);
  const [tForm, setTForm] = useState({
    title: '',
    milestoneId: '',
    assigneeId: '',
    dueDate: '',
    priority: 'MEDIUM' as ProjectPriority,
  });

  const [uploadModal, setUploadModal] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] =
    useState<DocumentCategory>('REFERENCE');
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [pRes, uRes] = await Promise.all([
        apiRequest<{ project: Project }>(`/projects/${id}`),
        apiRequest<{ users: User[] }>('/users'),
      ]);
      setProject(pRes.project);
      setTeam(uRes.users);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Project could not be loaded.'
      );
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !project) {
    return (
      <div className="card py-16 text-center text-[13.5px] text-sub">
        Loading project hub...
      </div>
    );
  }

  if (!project) {
    return (
      <div className="card p-10 text-center">
        <p className="text-[15px] font-medium text-ink">Project not found.</p>
        <Button className="mt-4" onClick={() => navigate('/projects')}>
          Back to Projects
        </Button>
      </div>
    );
  }

  const updateStatus = async (status: ProjectStatus) => {
    try {
      await apiRequest(`/projects/${project.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      toast.success(`Stage updated to ${PROJECT_STATUS_META[status].label}.`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const addMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/projects/${project.id}/milestones`, {
        method: 'POST',
        body: JSON.stringify(mForm),
      });
      toast.success('Milestone added.');
      setMilestoneModal(false);
      setMForm({
        title: '',
        description: '',
        dueDate: new Date().toISOString().slice(0, 10),
      });
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add milestone.');
    }
  };

  const toggleMilestone = async (mId: string, current: MilestoneStatus) => {
    const next: MilestoneStatus =
      current === 'COMPLETED' ? 'IN_PROGRESS' : 'COMPLETED';
    try {
      await apiRequest(`/projects/${project.id}/milestones/${mId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const deleteMilestone = async (mId: string) => {
    try {
      await apiRequest(`/projects/${project.id}/milestones/${mId}`, {
        method: 'DELETE',
      });
      toast.success('Milestone deleted.');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(`/projects/${project.id}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          ...tForm,
          milestoneId: tForm.milestoneId || null,
          assigneeId: tForm.assigneeId || null,
          dueDate: tForm.dueDate || null,
        }),
      });
      toast.success('Task added & progress recalculated.');
      setTaskModal(false);
      setTForm({
        title: '',
        milestoneId: '',
        assigneeId: '',
        dueDate: '',
        priority: 'MEDIUM',
      });
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add task.');
    }
  };

  const toggleTask = async (taskId: string, isCompleted: boolean) => {
    try {
      await apiRequest(`/projects/${project.id}/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ isCompleted: !isCompleted }),
      });
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const deleteTask = async (taskId: string) => {
    try {
      await apiRequest(`/projects/${project.id}/tasks/${taskId}`, {
        method: 'DELETE',
      });
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('title', uploadTitle || uploadFile.name);
      fd.append('projectId', project.id);
      fd.append('clientId', project.clientId);
      fd.append('category', uploadCategory);
      if (uploadNotes) fd.append('notes', uploadNotes);
      await apiRequest('/documents/upload', { method: 'POST', body: fd });
      toast.success('Document uploaded.');
      setUploadModal(false);
      setUploadFile(null);
      setUploadTitle('');
      setUploadNotes('');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const downloadDoc = async (docId: string, filename: string) => {
    try {
      const blob = await apiDownload(`/documents/${docId}/download`);
      triggerBlobDownload(blob, filename);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const deleteDoc = async (docId: string) => {
    try {
      await apiRequest(`/documents/${docId}`, { method: 'DELETE' });
      toast.success('Document deleted.');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const milestones = project.milestones || [];
  const tasks = project.tasks || [];
  const docs = project.documents || [];
  const completedCount = tasks.filter((t) => t.isCompleted).length;

  return (
    <div className="space-y-4 xl:space-y-5">
      <button
        type="button"
        onClick={() => navigate('/projects')}
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-sub hover:text-ink"
      >
        <ArrowLeft className="size-4" /> Back to Projects
      </button>

      {/* Hero Summary Card */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="tnum rounded-full bg-muted px-2.5 py-0.5 text-[12px] font-semibold text-sub ring-1 ring-line">
                {project.projectCode}
              </span>
              <PriorityBadge priority={project.priority} />
              {project.serviceCategory && (
                <ServiceChip
                  name={project.serviceCategory.name}
                  colorHex={project.serviceCategory.colorHex}
                />
              )}
              <ProjectStatusBadge status={project.status} />
            </div>
            <h1 className="h-display mt-3 text-[26px] font-medium leading-tight text-ink sm:text-[32px]">
              {project.title}
            </h1>
            <p className="mt-1 text-[14px] text-sub">
              Client:{' '}
              <button
                type="button"
                onClick={() => navigate(`/clients?open=${project.clientId}`)}
                className="font-medium text-ink hover:underline"
              >
                {project.client?.companyName}
              </button>
              {project.owner && ` · Lead: ${project.owner.name}`}
            </p>
            <p className="mt-3 text-[13.5px] leading-relaxed text-sub">
              {project.scope}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <label className="text-[11.5px] font-medium text-sub">
              Update Stage
            </label>
            <Select
              aria-label="Update project lifecycle stage"
              value={project.status}
              onChange={(e) => updateStatus(e.target.value as ProjectStatus)}
              className="w-[170px]"
            >
              {Object.entries(PROJECT_STATUS_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-5 sm:grid-cols-4">
          <div className="inset p-3.5">
            <p className="text-[11.5px] text-sub">Start Date</p>
            <p className="tnum mt-1 text-[14.5px] font-medium text-ink">
              {formatDate(project.startDate)}
            </p>
          </div>
          <div className="inset p-3.5">
            <p className="text-[11.5px] text-sub">Deadline</p>
            <p className="tnum mt-1 text-[14.5px] font-medium text-ink">
              {formatDate(project.deadline)}
            </p>
            <p
              className={`text-[11px] font-medium ${
                project.isOverdue ? 'text-danger' : 'text-sub'
              }`}
            >
              {daysUntil(project.deadline)}
            </p>
          </div>
          <div className="inset p-3.5">
            <p className="text-[11.5px] text-sub">Budget</p>
            <p className="tnum mt-1 text-[14.5px] font-medium text-ink">
              {formatCurrency(project.budget)}
            </p>
          </div>
          <div className="gradient-box-completion rounded-2xl p-3.5 text-white">
            <p className="text-[11.5px] text-white/85">Completion</p>
            <p className="h-display tnum mt-0.5 text-[24px] font-medium leading-none">
              {project.progressPercent}%
            </p>
            <p className="tnum mt-1 text-[11px] text-white/80">
              {completedCount}/{tasks.length} tasks done
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Left 2 cols: Milestones + Tasks */}
        <div className="space-y-4 xl:col-span-2">
          {/* Milestones */}
          <section className="card p-5">
            <div className="mb-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flag className="size-4 text-brand-600" />
                <h2 className="h-display text-[17px] font-medium text-ink">
                  Milestones ({milestones.length})
                </h2>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setMilestoneModal(true)}
              >
                <Plus className="size-3.5" /> Add Milestone
              </Button>
            </div>

            {milestones.length === 0 ? (
              <p className="inset p-5 text-center text-[13px] text-sub">
                No milestones yet. Break the project into major delivery phases.
              </p>
            ) : (
              <div className="space-y-2.5">
                {milestones.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-start gap-3 rounded-2xl bg-muted/70 p-3.5 ring-1 ring-inset ring-line"
                  >
                    <button
                      type="button"
                      onClick={() => toggleMilestone(m.id, m.status)}
                      aria-label="Toggle milestone completion"
                      className="mt-0.5 shrink-0"
                    >
                      {m.status === 'COMPLETED' ? (
                        <CheckCircle2 className="size-5 text-success" />
                      ) : (
                        <Circle className="size-5 text-sub" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[14px] font-medium ${
                          m.status === 'COMPLETED'
                            ? 'text-sub line-through'
                            : 'text-ink'
                        }`}
                      >
                        {m.title}
                      </p>
                      {m.description && (
                        <p className="mt-0.5 text-[12.5px] text-sub">
                          {m.description}
                        </p>
                      )}
                      <div className="mt-1.5 flex items-center gap-3 text-[11.5px] text-sub">
                        <span className="tnum inline-flex items-center gap-1">
                          <Calendar className="size-3" /> Due{' '}
                          {formatDate(m.dueDate)}
                        </span>
                        <span>{m.status.replace('_', ' ')}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteMilestone(m.id)}
                      aria-label="Delete milestone"
                      className="flex size-7 items-center justify-center rounded-full text-sub hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Tasks Checklist */}
          <section className="card p-5">
            <div className="mb-3.5 flex items-center justify-between">
              <div>
                <h2 className="h-display text-[17px] font-medium text-ink">
                  Tasks ({completedCount}/{tasks.length})
                </h2>
                <p className="text-[12px] text-sub">
                  Checking tasks automatically recalculates project completion
                  in PostgreSQL.
                </p>
              </div>
              <Button size="sm" onClick={() => setTaskModal(true)}>
                <Plus className="size-3.5" /> Add Task
              </Button>
            </div>

            {tasks.length === 0 ? (
              <p className="inset p-5 text-center text-[13px] text-sub">
                No tasks added yet.
              </p>
            ) : (
              <div className="divide-y divide-line overflow-hidden rounded-2xl ring-1 ring-inset ring-line">
                {tasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center gap-3 bg-surface px-4 py-3 hover:bg-muted/45"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(t.id, t.isCompleted)}
                      aria-label={`Mark ${t.title} complete`}
                    >
                      {t.isCompleted ? (
                        <CheckCircle2 className="size-5 text-success" />
                      ) : (
                        <Circle className="size-5 text-sub" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[13.5px] font-medium ${
                          t.isCompleted ? 'text-sub line-through' : 'text-ink'
                        }`}
                      >
                        {t.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-sub">
                        {t.milestone && <span>{t.milestone.title}</span>}
                        {t.dueDate && (
                          <span className="tnum">
                            Due {formatDate(t.dueDate)}
                          </span>
                        )}
                        {t.assignee && <span>· {t.assignee.name}</span>}
                      </div>
                    </div>
                    <PriorityBadge priority={t.priority} />
                    <button
                      type="button"
                      onClick={() => deleteTask(t.id)}
                      aria-label="Delete task"
                      className="flex size-7 items-center justify-center rounded-full text-sub hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Col: Project Documents */}
        <section className="card h-fit p-5">
          <div className="mb-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="size-4 text-brand-600" />
              <h2 className="h-display text-[17px] font-medium text-ink">
                Documents ({docs.length})
              </h2>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setUploadModal(true)}
            >
              <Upload className="size-3.5" /> Upload
            </Button>
          </div>

          {docs.length === 0 ? (
            <p className="inset p-5 text-center text-[13px] text-sub">
              Upload contracts, specs, designs, or deliverables.
            </p>
          ) : (
            <div className="space-y-2.5">
              {docs.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-2.5 rounded-2xl bg-muted/70 p-3 ring-1 ring-inset ring-line"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-medium text-ink">
                      {d.title}
                    </p>
                    <p className="tnum text-[11.5px] text-sub">
                      {DOC_CATEGORY_LABELS[d.category]} ·{' '}
                      {formatBytes(d.sizeBytes)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => downloadDoc(d.id, d.originalName)}
                      aria-label={`Download ${d.title}`}
                      className="flex size-8 items-center justify-center rounded-full bg-surface text-ink ring-1 ring-line hover:bg-brand-soft"
                    >
                      <Download className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDoc(d.id)}
                      aria-label={`Delete ${d.title}`}
                      className="flex size-8 items-center justify-center rounded-full bg-surface text-sub ring-1 ring-line hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Add Milestone Modal */}
      <Modal
        open={milestoneModal}
        onClose={() => setMilestoneModal(false)}
        title="Add Milestone"
      >
        <form onSubmit={addMilestone} className="space-y-4">
          <div>
            <FieldLabel required>Title</FieldLabel>
            <Input
              value={mForm.title}
              onChange={(e) => setMForm({ ...mForm, title: e.target.value })}
              required
            />
          </div>
          <div>
            <FieldLabel required>Target Due Date</FieldLabel>
            <Input
              type="date"
              value={mForm.dueDate}
              onChange={(e) => setMForm({ ...mForm, dueDate: e.target.value })}
              required
            />
          </div>
          <div>
            <FieldLabel>Description</FieldLabel>
            <Textarea
              value={mForm.description}
              onChange={(e) =>
                setMForm({ ...mForm, description: e.target.value })
              }
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setMilestoneModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Add Milestone</Button>
          </div>
        </form>
      </Modal>

      {/* Add Task Modal */}
      <Modal
        open={taskModal}
        onClose={() => setTaskModal(false)}
        title="Add Task"
      >
        <form onSubmit={addTask} className="space-y-4">
          <div>
            <FieldLabel required>Task Title</FieldLabel>
            <Input
              value={tForm.title}
              onChange={(e) => setTForm({ ...tForm, title: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel>Milestone (optional)</FieldLabel>
              <Select
                value={tForm.milestoneId}
                onChange={(e) =>
                  setTForm({ ...tForm, milestoneId: e.target.value })
                }
              >
                <option value="">No milestone</option>
                {milestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel>Assignee</FieldLabel>
              <Select
                value={tForm.assigneeId}
                onChange={(e) =>
                  setTForm({ ...tForm, assigneeId: e.target.value })
                }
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
              <FieldLabel>Due Date</FieldLabel>
              <Input
                type="date"
                value={tForm.dueDate}
                onChange={(e) =>
                  setTForm({ ...tForm, dueDate: e.target.value })
                }
              />
            </div>
            <div>
              <FieldLabel>Priority</FieldLabel>
              <Select
                value={tForm.priority}
                onChange={(e) =>
                  setTForm({
                    ...tForm,
                    priority: e.target.value as ProjectPriority,
                  })
                }
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setTaskModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Add Task</Button>
          </div>
        </form>
      </Modal>

      {/* Upload Document Modal */}
      <Modal
        open={uploadModal}
        onClose={() => setUploadModal(false)}
        title="Upload Project Document"
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <div>
            <FieldLabel required>Select File</FieldLabel>
            <input
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                setUploadFile(file);
                if (file && !uploadTitle) setUploadTitle(file.name);
              }}
              required
              className="block w-full rounded-[14px] bg-muted p-2.5 text-[13px] text-ink ring-1 ring-inset ring-line"
            />
          </div>
          <div>
            <FieldLabel>Document Title</FieldLabel>
            <Input
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel>Category</FieldLabel>
            <Select
              value={uploadCategory}
              onChange={(e) =>
                setUploadCategory(e.target.value as DocumentCategory)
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
            <FieldLabel>Notes</FieldLabel>
            <Textarea
              value={uploadNotes}
              onChange={(e) => setUploadNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setUploadModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={uploading}>
              Upload File
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
