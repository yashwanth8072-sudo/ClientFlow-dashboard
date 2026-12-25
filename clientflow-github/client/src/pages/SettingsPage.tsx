import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Monitor, Moon, Plus, Sun, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme, type ThemeMode } from '../lib/theme';
import type { ServiceCategory, User, UserRole } from '../types';
import { Button } from '../components/ui/Button';
import { FieldLabel, Input, Select } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';

type Tab = 'profile' | 'appearance' | 'categories' | 'team';

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { mode, setMode } = useTheme();
  const toast = useToast();
  const [params] = useSearchParams();

  const [tab, setTab] = useState<Tab>(
    (params.get('tab') as Tab) || 'profile'
  );
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [team, setTeam] = useState<User[]>([]);

  const [name, setName] = useState(user?.name || '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [orgName, setOrgName] = useState(user?.organization?.name || '');
  const [orgWebsite, setOrgWebsite] = useState(
    user?.organization?.website || ''
  );

  const [catModal, setCatModal] = useState(false);
  const [catForm, setCatForm] = useState({
    name: '',
    description: '',
    colorHex: '#16A34A',
  });

  const [memberModal, setMemberModal] = useState(false);
  const [memberForm, setMemberForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'STAFF' as UserRole,
    jobTitle: '',
  });

  const isAdmin = user?.role === 'ADMIN';
  const canEditCats = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const loadData = useCallback(async () => {
    try {
      const [cRes, uRes] = await Promise.all([
        apiRequest<{ categories: ServiceCategory[] }>('/categories'),
        apiRequest<{ users: User[] }>('/users'),
      ]);
      setCategories(cRes.categories);
      setTeam(uRes.users);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, jobTitle }),
      });
      await refreshUser();
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Password changed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const saveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/users/organization/current', {
        method: 'PUT',
        body: JSON.stringify({ name: orgName, website: orgWebsite }),
      });
      await refreshUser();
      toast.success('Workspace updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/categories', {
        method: 'POST',
        body: JSON.stringify(catForm),
      });
      setCatModal(false);
      setCatForm({ name: '', description: '', colorHex: '#16A34A' });
      toast.success('Service category added.');
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed.');
    }
  };

  const deleteCategory = async (id: string) => {
    try {
      await apiRequest(`/categories/${id}`, { method: 'DELETE' });
      toast.success('Category deleted.');
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cannot delete category.');
    }
  };

  const addMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/users', {
        method: 'POST',
        body: JSON.stringify(memberForm),
      });
      setMemberModal(false);
      setMemberForm({
        name: '',
        email: '',
        password: '',
        role: 'STAFF',
        jobTitle: '',
      });
      toast.success('Team member added.');
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to invite member.');
    }
  };

  return (
    <div className="space-y-4 xl:space-y-5">
      <div>
        <h1 className="h-display text-[28px] font-medium leading-[1.1] text-ink sm:text-[34px]">
          Settings
        </h1>
        <p className="mt-1 text-[14.5px] text-sub">
          Manage your account, appearance, service categories, and team access.
        </p>
      </div>

      {/* Horizontal Pill Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-full bg-surface p-1.5 ring-1 ring-inset ring-line w-fit">
        {(
          [
            { key: 'profile', label: 'Profile & Security' },
            { key: 'appearance', label: 'Appearance' },
            { key: 'categories', label: 'Service Categories' },
            { key: 'team', label: 'Team & Workspace' },
          ] as Array<{ key: Tab; label: string }>
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
              tab === t.key
                ? 'bg-inverse text-on-inverse'
                : 'text-sub hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <form onSubmit={saveProfile} className="card space-y-4 p-5">
            <h2 className="h-display text-[17px] font-medium text-ink">
              Personal Profile
            </h2>
            <div>
              <FieldLabel required>Full Name</FieldLabel>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <FieldLabel>Job Title</FieldLabel>
              <Input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel>Email (read-only)</FieldLabel>
              <Input value={user?.email || ''} disabled className="opacity-70" />
            </div>
            <Button type="submit">Save Profile</Button>
          </form>

          <form onSubmit={changePassword} className="card space-y-4 p-5">
            <h2 className="h-display text-[17px] font-medium text-ink">
              Change Password
            </h2>
            <div>
              <FieldLabel required>Current Password</FieldLabel>
              <Input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div>
              <FieldLabel required>New Password (min 8 characters)</FieldLabel>
              <Input
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" variant="secondary">
              Update Password
            </Button>
          </form>
        </div>
      )}

      {tab === 'appearance' && (
        <section className="card max-w-2xl p-5">
          <h2 className="h-display text-[17px] font-medium text-ink">
            Appearance
          </h2>
          <p className="mt-1 text-[13px] text-sub">
            Switch between Finexy Light, Dark, or follow your operating system.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {(
              [
                { key: 'light', label: 'Light', icon: Sun },
                { key: 'dark', label: 'Dark', icon: Moon },
                { key: 'system', label: 'System', icon: Monitor },
              ] as Array<{ key: ThemeMode; label: string; icon: typeof Sun }>
            ).map((opt) => {
              const Icon = opt.icon;
              const active = mode === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setMode(opt.key)}
                  className={`flex flex-col items-center gap-2 rounded-2xl p-5 ring-1 ring-inset transition-all ${
                    active
                      ? 'bg-inverse text-on-inverse ring-inverse'
                      : 'bg-muted text-ink ring-line hover:bg-line/70'
                  }`}
                >
                  <Icon className="size-5" />
                  <span className="text-[13.5px] font-medium">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {tab === 'categories' && (
        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="h-display text-[17px] font-medium text-ink">
                Service Categories
              </h2>
              <p className="text-[12.5px] text-sub">
                Seeded from BASIXERA TECH's 4 core service lines; extend anytime.
              </p>
            </div>
            {canEditCats && (
              <Button size="sm" onClick={() => setCatModal(true)}>
                <Plus className="size-3.5" /> Add Category
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-start justify-between gap-3 rounded-2xl bg-muted p-4 ring-1 ring-inset ring-line"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="size-3 rounded-full"
                      style={{ backgroundColor: cat.colorHex }}
                    />
                    <h3 className="text-[14.5px] font-medium text-ink">
                      {cat.name}
                    </h3>
                  </div>
                  <p className="mt-1 text-[12.5px] text-sub">
                    {cat.description || 'Custom service line'}
                  </p>
                  <p className="tnum mt-2 text-[11.5px] text-faint">
                    {cat._count?.projects ?? 0} projects ·{' '}
                    {cat._count?.clients ?? 0} clients ·{' '}
                    {cat._count?.enquiries ?? 0} enquiries
                  </p>
                </div>
                {isAdmin && (cat._count?.projects ?? 0) === 0 && (
                  <button
                    type="button"
                    onClick={() => deleteCategory(cat.id)}
                    aria-label={`Delete ${cat.name}`}
                    className="flex size-8 items-center justify-center rounded-full bg-surface text-sub ring-1 ring-line hover:text-danger"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'team' && (
        <div className="space-y-4">
          {isAdmin && (
            <form onSubmit={saveOrg} className="card p-5">
              <h2 className="h-display mb-3 text-[17px] font-medium text-ink">
                Organization Workspace (SaaS-ready Tenant)
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Organization Name"
                />
                <Input
                  value={orgWebsite}
                  onChange={(e) => setOrgWebsite(e.target.value)}
                  placeholder="https://basixeratech.com"
                />
                <Button type="submit">Save Workspace</Button>
              </div>
            </form>
          )}

          <section className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="h-display text-[17px] font-medium text-ink">
                  Authorised Team Members ({team.length})
                </h2>
                <p className="text-[12.5px] text-sub">
                  JWT-authenticated internal users with role-based permissions.
                </p>
              </div>
              {isAdmin && (
                <Button size="sm" onClick={() => setMemberModal(true)}>
                  <Plus className="size-3.5" /> Add Member
                </Button>
              )}
            </div>

            <div className="divide-y divide-line overflow-hidden rounded-2xl ring-1 ring-inset ring-line">
              {team.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 bg-surface px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="brand-mark-bg flex size-9 items-center justify-center rounded-full text-[12px] font-semibold text-white">
                      {m.avatarInitials}
                    </span>
                    <div>
                      <p className="text-[13.5px] font-medium text-ink">
                        {m.name}
                      </p>
                      <p className="text-[12px] text-sub">
                        {m.email}
                        {m.jobTitle ? ` · ${m.jobTitle}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-muted px-3 py-1 text-[11.5px] font-semibold text-ink ring-1 ring-inset ring-line">
                    {m.role}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <Modal
        open={catModal}
        onClose={() => setCatModal(false)}
        title="Add Service Category"
      >
        <form onSubmit={addCategory} className="space-y-4">
          <div>
            <FieldLabel required>Name</FieldLabel>
            <Input
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              placeholder="e.g. Cloud & DevOps"
              required
            />
          </div>
          <div>
            <FieldLabel>Description</FieldLabel>
            <Input
              value={catForm.description}
              onChange={(e) =>
                setCatForm({ ...catForm, description: e.target.value })
              }
            />
          </div>
          <div>
            <FieldLabel>Accent Color</FieldLabel>
            <Input
              type="color"
              value={catForm.colorHex}
              onChange={(e) =>
                setCatForm({ ...catForm, colorHex: e.target.value })
              }
              className="h-10 w-24 p-1"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCatModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Create Category</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={memberModal}
        onClose={() => setMemberModal(false)}
        title="Add Authorised Team Member"
      >
        <form onSubmit={addMember} className="space-y-4">
          <div>
            <FieldLabel required>Full Name</FieldLabel>
            <Input
              value={memberForm.name}
              onChange={(e) =>
                setMemberForm({ ...memberForm, name: e.target.value })
              }
              required
            />
          </div>
          <div>
            <FieldLabel required>Email</FieldLabel>
            <Input
              type="email"
              value={memberForm.email}
              onChange={(e) =>
                setMemberForm({ ...memberForm, email: e.target.value })
              }
              required
            />
          </div>
          <div>
            <FieldLabel required>Temporary Password (min 8 chars)</FieldLabel>
            <Input
              type="password"
              minLength={8}
              value={memberForm.password}
              onChange={(e) =>
                setMemberForm({ ...memberForm, password: e.target.value })
              }
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Role</FieldLabel>
              <Select
                value={memberForm.role}
                onChange={(e) =>
                  setMemberForm({
                    ...memberForm,
                    role: e.target.value as UserRole,
                  })
                }
              >
                <option value="STAFF">Staff</option>
                <option value="MANAGER">Manager</option>
                <option value="ADMIN">Admin</option>
              </Select>
            </div>
            <div>
              <FieldLabel>Job Title</FieldLabel>
              <Input
                value={memberForm.jobTitle}
                onChange={(e) =>
                  setMemberForm({ ...memberForm, jobTitle: e.target.value })
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setMemberModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Add Member</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
