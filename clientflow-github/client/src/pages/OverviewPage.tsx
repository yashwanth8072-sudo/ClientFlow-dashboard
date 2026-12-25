import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Code2,
  FolderKanban,
  Globe,
  Inbox,
  MoreHorizontal,
  Palette,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../lib/auth';
import { daysUntil, formatCurrency, formatDate } from '../lib/format';
import type { DashboardData, ProjectStatus } from '../types';
import { DeltaPill, ProjectStatusBadge } from '../components/ui/Badge';
import { SkeletonCard } from '../components/ui/EmptyState';
import { TrendStackedChart } from '../components/charts/TrendStackedChart';

function serviceIcon(iconName: string) {
  switch (iconName) {
    case 'globe':
      return Globe;
    case 'palette':
      return Palette;
    case 'code':
      return Code2;
    case 'sparkles':
      return Sparkles;
    default:
      return FolderKanban;
  }
}

export function OverviewPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [months, setMonths] = useState(8);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tableSearch, setTableSearch] = useState('');
  const [tableStatus, setTableStatus] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const loadDashboard = useCallback(async (m: number) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<DashboardData>(`/dashboard?months=${m}`);
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load dashboard metrics.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(months);
  }, [months, loadDashboard]);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const firstName = user?.name.split(' ')[0] || 'Team';

  const filteredRows = useMemo(() => {
    if (!data) return [];
    return data.recentProjects.filter((row) => {
      const matchesStatus = tableStatus === 'ALL' || row.status === tableStatus;
      const q = tableSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        row.title.toLowerCase().includes(q) ||
        row.clientName.toLowerCase().includes(q) ||
        row.projectCode.toLowerCase().includes(q) ||
        row.serviceName.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [data, tableSearch, tableStatus]);

  const toggleAllRows = () => {
    if (selectedIds.length === filteredRows.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredRows.map((r) => r.id));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="h-14 w-64 animate-pulse rounded-2xl bg-surface" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <SkeletonCard className="h-[296px]" />
          <SkeletonCard className="h-[296px]" />
          <SkeletonCard className="h-[296px]" />
        </div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <SkeletonCard className="h-[340px]" />
          <SkeletonCard className="h-[340px] xl:col-span-2" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="card p-8 text-center">
        <p className="text-[15px] font-medium text-danger">
          {error || 'Dashboard unavailable.'}
        </p>
        <button
          type="button"
          onClick={() => loadDashboard(months)}
          className="mt-4 rounded-2xl bg-inverse px-4 py-2 text-[13.5px] font-medium text-on-inverse"
        >
          Retry
        </button>
      </div>
    );
  }

  const { kpis, milestones, trends, servicePipelines, spotlightProjects } = data;

  return (
    <div className="space-y-4 xl:space-y-5">
      {/* Greeting Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-display text-[28px] font-medium leading-[1.1] text-ink sm:text-[34px]">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1.5 text-[14.5px] text-sub">
            Stay on top of clients, monitor project delivery, and track upcoming
            deadlines at {user?.organization?.name || 'BASIXERA TECH'}.
          </p>
        </div>

        {(kpis.overdueFollowUps > 0 || kpis.overdueProjects > 0) && (
          <button
            type="button"
            onClick={() =>
              navigate(
                kpis.overdueFollowUps > 0
                  ? '/follow-ups?filter=overdue'
                  : '/projects?due=overdue'
              )
            }
            className="inline-flex items-center gap-2 rounded-full bg-danger/10 px-4 py-2 text-[13px] font-medium text-danger ring-1 ring-inset ring-danger/20 transition-colors hover:bg-danger/15"
          >
            <AlertTriangle className="size-4" />
            <span>
              {kpis.overdueProjects > 0 && `${kpis.overdueProjects} overdue project${kpis.overdueProjects > 1 ? 's' : ''}`}
              {kpis.overdueProjects > 0 && kpis.overdueFollowUps > 0 && ' · '}
              {kpis.overdueFollowUps > 0 && `${kpis.overdueFollowUps} overdue follow-up${kpis.overdueFollowUps > 1 ? 's' : ''}`}
            </span>
            <ArrowRight className="size-3.5" />
          </button>
        )}
      </div>

      {/* Bento Row 1: 3 Equal Columns (Exact Finexy Proportions) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* Col 1: Total Clients & Active Service Pipelines (Finexy Total Balance + Wallets) */}
        <section className="card flex flex-col justify-between p-4 sm:p-[18px]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] text-sub">Active Clients</p>
              <button
                type="button"
                onClick={() => navigate('/clients')}
                className="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted px-3 text-[12px] font-medium text-ink ring-1 ring-inset ring-line hover:bg-line/60"
              >
                <Users className="size-3.5 text-brand-600 dark:text-emerald-400" />
                {kpis.archivedClients} archived
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
              <span className="h-display tnum text-[34px] font-medium leading-none text-ink">
                {kpis.totalClients}
              </span>
              <span className="text-[14px] font-medium text-sub">
                · {formatCurrency(kpis.pipelineValue)} value
              </span>
            </div>

            <div className="mt-2.5 flex items-center gap-2 text-[12.5px] text-sub">
              <DeltaPill value={kpis.clientDelta} />
              <span>than last month</span>
            </div>

            {/* 2-Column Quick Actions (Inverse + Muted) */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/enquiries?new=1')}
                className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-inverse text-[13.5px] font-medium text-on-inverse transition-opacity hover:opacity-90"
              >
                <Plus className="size-4" />
                New Enquiry
              </button>
              <button
                type="button"
                onClick={() => navigate('/projects?new=1')}
                className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-muted text-[13.5px] font-medium text-ink ring-1 ring-inset ring-line transition-colors hover:bg-line/70"
              >
                <Plus className="size-4" />
                New Project
              </button>
            </div>
          </div>

          {/* Service Pipelines Sub-Cards Tray (Finexy Wallets Tray) */}
          <div className="inset mt-4 p-2.5">
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="text-[12px] font-medium text-ink">
                Services{' '}
                <span className="font-normal text-sub">
                  | {servicePipelines.length} core lines
                </span>
              </p>
              <button
                type="button"
                onClick={() => navigate('/settings?tab=categories')}
                className="text-[11.5px] font-medium text-sub hover:text-ink"
              >
                Manage
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {servicePipelines.slice(0, 3).map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() =>
                    navigate(`/projects?serviceCategoryId=${svc.id}`)
                  }
                  className="flex flex-col rounded-[14px] bg-surface p-2.5 text-left ring-1 ring-inset ring-line transition-colors hover:ring-brand-500/40"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="size-2.5 rounded-full ring-1 ring-black/5 dark:ring-white/20"
                      style={{
                        backgroundColor:
                          svc.colorHex === '#1F2937' ? '#64748B' : svc.colorHex,
                      }}
                    />
                    <span className="text-[10px] font-medium text-faint">
                      {svc.enquiriesCount} enq
                    </span>
                  </div>
                  <p className="mt-2 truncate text-[12px] font-semibold text-ink">
                    {svc.shortName}
                  </p>
                  <p className="tnum text-[11px] text-sub">
                    {svc.activeProjects} active
                  </p>
                  <span
                    className={`mt-1.5 text-[10.5px] font-medium ${
                      svc.health === 'Active' ? 'text-success' : 'text-danger'
                    }`}
                  >
                    {svc.health}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Col 2: 2×2 KPI Mini-Grid Card — TOP-LEFT USES USER'S GREEN GRADIENT IMAGE! */}
        <section className="card grid grid-cols-2 gap-2.5 p-2.5">
          {/* HERO TILE: Replaces Finexy's orange gradient box with the attached green gradient picture */}
          <button
            type="button"
            onClick={() => navigate('/projects')}
            className="hero-image-card flex min-h-[132px] flex-col justify-between overflow-hidden rounded-[18px] p-4 text-left text-white transition-transform hover:scale-[1.01]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13.5px] font-medium text-white/92">
                Active Projects
              </span>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/20 text-white ring-1 ring-inset ring-white/25 backdrop-blur-xs">
                <FolderKanban className="size-4" />
              </span>
            </div>
            <div>
              <p className="h-display tnum text-[32px] font-medium leading-none text-white">
                {kpis.activeProjects}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <DeltaPill value={kpis.completedDelta} onDark />
                <span className="text-[11.5px] text-white/85">In delivery</span>
              </div>
            </div>
          </button>

          {/* Top-Right KPI */}
          <button
            type="button"
            onClick={() => navigate('/enquiries?status=NEW')}
            className="flex min-h-[132px] flex-col justify-between rounded-[18px] bg-muted p-4 text-left transition-colors hover:bg-line/70"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13.5px] text-sub">New Enquiries</span>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface text-ink ring-1 ring-inset ring-line">
                <Inbox className="size-4" />
              </span>
            </div>
            <div>
              <p className="h-display tnum text-[32px] font-medium leading-none text-ink">
                {kpis.newEnquiries}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <DeltaPill value={kpis.enquiryDelta} />
                <span className="text-[11.5px] text-sub">
                  {kpis.totalEnquiries} total
                </span>
              </div>
            </div>
          </button>

          {/* Bottom-Left KPI */}
          <button
            type="button"
            onClick={() => navigate('/projects?status=COMPLETED')}
            className="flex min-h-[132px] flex-col justify-between rounded-[18px] bg-muted p-4 text-left transition-colors hover:bg-line/70"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13.5px] text-sub">Completed</span>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface text-ink ring-1 ring-inset ring-line">
                <CheckCircle2 className="size-4" />
              </span>
            </div>
            <div>
              <p className="h-display tnum text-[32px] font-medium leading-none text-ink">
                {kpis.completedProjects}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <DeltaPill value={kpis.completedDelta} />
                <span className="text-[11.5px] text-sub">Delivered</span>
              </div>
            </div>
          </button>

          {/* Bottom-Right KPI */}
          <button
            type="button"
            onClick={() => navigate('/projects?due=upcoming')}
            className="flex min-h-[132px] flex-col justify-between rounded-[18px] bg-muted p-4 text-left transition-colors hover:bg-line/70"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13.5px] text-sub">Due in 7 Days</span>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface text-ink ring-1 ring-inset ring-line">
                <CalendarClock className="size-4" />
              </span>
            </div>
            <div>
              <p className="h-display tnum text-[32px] font-medium leading-none text-ink">
                {kpis.upcomingDeadlines}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex h-[22px] items-center rounded-full px-2 text-[11px] font-semibold tnum ${
                    kpis.overdueProjects > 0
                      ? 'bg-danger/[0.12] text-danger'
                      : 'bg-success/[0.12] text-success'
                  }`}
                >
                  {kpis.overdueProjects > 0
                    ? `${kpis.overdueProjects} overdue`
                    : 'On track'}
                </span>
              </div>
            </div>
          </button>
        </section>

        {/* Col 3: Delivery & Enquiry Trends (Finexy Total Income / Hatched Stacked Pill-Bar Chart) */}
        <section className="card flex flex-col justify-between p-4 sm:p-[18px] md:col-span-2 xl:col-span-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="h-display text-[17px] font-medium text-ink">
                Project & Enquiry Flow
              </h3>
              <p className="mt-0.5 text-[12.5px] text-sub">
                Live monthly intake and delivery volume
              </p>
            </div>
            <select
              aria-label="Trend period"
              value={months}
              onChange={(e) => setMonths(Number(e.target.value))}
              className="h-8 shrink-0 whitespace-nowrap rounded-full bg-muted px-3 text-[12px] font-medium leading-[32px] text-ink ring-1 ring-inset ring-line focus:outline-none"
            >
              <option value={6}>6 months</option>
              <option value={8}>8 months</option>
              <option value={12}>12 months</option>
            </select>
          </div>

          <div className="inset mt-4 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[12.5px] font-medium text-ink">
                Enquiries vs Projects
              </span>
              <div className="flex items-center gap-3 text-[11.5px] text-sub">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px] bg-brand-500" />
                  Enquiries
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-[3px] bg-inverse" />
                  Projects
                </span>
              </div>
            </div>
            <TrendStackedChart data={trends} height={198} />
          </div>
        </section>
      </div>

      {/* Bento Row 2: Left Column Stacked (Completion + Spotlight) | Right 2 Columns (Recent Projects Table) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Left Stacked Column */}
        <div className="flex flex-col gap-4">
          {/* Task & Milestone Completion (Finexy Monthly Spending Limit) */}
          <section className="card p-4 sm:p-[18px]">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-medium text-ink">
                Task Completion Rate
              </h3>
              <span className="tnum text-[14px] font-semibold text-ink">
                {milestones.completionRate}%
              </span>
            </div>

            <div className="hatch-track mt-5 h-[11px] w-full overflow-hidden rounded-full">
              <div
                className="h-full rounded-full bg-brand-500 transition-all duration-500"
                style={{ width: `${Math.max(milestones.completionRate, 3)}%` }}
              />
            </div>

            <div className="mt-3 flex items-center justify-between text-[12.5px]">
              <span className="text-sub">
                <strong className="tnum font-semibold text-ink">
                  {milestones.completedTasks}
                </strong>{' '}
                tasks completed out of
              </span>
              <span className="tnum font-medium text-ink">
                {milestones.totalTasks} tasks
              </span>
            </div>
          </section>

          {/* Priority Projects Spotlight Carousel (Finexy My Cards) */}
          <section className="card overflow-hidden p-4 pr-0 sm:p-[18px] sm:pr-0">
            <div className="mb-3.5 flex items-center justify-between pr-4 sm:pr-[18px]">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-full bg-muted text-ink ring-1 ring-inset ring-line">
                  <FolderKanban className="size-4" />
                </span>
                <h3 className="text-[15px] font-medium text-ink">
                  Priority Projects
                </h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('/projects?new=1')}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-muted px-3 text-[12px] font-medium text-ink ring-1 ring-inset ring-line hover:bg-line/70"
              >
                <Plus className="size-3.5" /> Add new
              </button>
            </div>

            <div className="clean-scroll flex snap-x gap-2.5 overflow-x-auto pb-2 pr-4">
              {spotlightProjects.map((proj, idx) => {
                const isGreenCard = idx === 1;
                const isDarkCard = idx === 0;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => navigate(`/projects/${proj.id}`)}
                    className={`flex aspect-[1.6/1] w-[224px] shrink-0 snap-start flex-col justify-between rounded-[18px] p-4 text-left transition-transform hover:scale-[1.01] ${
                      isGreenCard
                        ? 'gradient-box-spotlight text-white'
                        : isDarkCard
                          ? 'spotlight-dark-card text-white'
                          : 'bg-muted text-ink ring-1 ring-inset ring-line'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                          isGreenCard || isDarkCard
                            ? 'bg-white/20 text-white'
                            : 'bg-surface text-ink ring-1 ring-line'
                        }`}
                      >
                        {proj.isOverdue ? 'Overdue' : proj.priority}
                      </span>
                      <span
                        className={`tnum text-[11px] ${
                          isGreenCard || isDarkCard ? 'text-white/75' : 'text-sub'
                        }`}
                      >
                        {proj.projectCode}
                      </span>
                    </div>

                    <div>
                      <p className="line-clamp-1 text-[14px] font-medium">
                        {proj.title}
                      </p>
                      <p
                        className={`truncate text-[11.5px] ${
                          isGreenCard || isDarkCard ? 'text-white/75' : 'text-sub'
                        }`}
                      >
                        {proj.clientName}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        <span className="tnum font-medium">
                          {proj.progressPercent}% done
                        </span>
                        <span
                          className={
                            isGreenCard || isDarkCard ? 'text-white/80' : 'text-sub'
                          }
                        >
                          {daysUntil(proj.deadline)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right 2 Columns: Recent Projects & Deadlines Table (Finexy Recent Activities) */}
        <section className="card p-4 sm:p-[18px] xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="h-display text-[17px] font-medium text-ink">
                Recent Projects
              </h3>
              <p className="text-[12.5px] text-sub">
                Live status and deadlines across all BASIXERA TECH engagements
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                <input
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Search projects..."
                  className="h-10 w-[180px] rounded-[14px] bg-muted pl-9 pr-3 text-[13px] text-ink placeholder:text-faint ring-1 ring-inset ring-line focus:bg-surface focus:ring-brand-500 focus:outline-none sm:w-[200px]"
                />
              </div>
              <select
                aria-label="Filter by project status"
                value={tableStatus}
                onChange={(e) => setTableStatus(e.target.value)}
                className="h-10 shrink-0 whitespace-nowrap rounded-[14px] bg-muted px-3 text-[13px] font-medium leading-[40px] text-ink ring-1 ring-inset ring-line focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                {(
                  [
                    'PLANNING',
                    'IN_PROGRESS',
                    'UNDER_REVIEW',
                    'COMPLETED',
                    'ON_HOLD',
                  ] as ProjectStatus[]
                ).map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="clean-scroll overflow-x-auto rounded-2xl ring-1 ring-inset ring-line">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="bg-muted text-[12px] font-medium text-sub">
                  <th className="w-9 py-2.5 pl-3.5 pr-1">
                    <input
                      type="checkbox"
                      aria-label="Select all projects"
                      checked={
                        filteredRows.length > 0 &&
                        selectedIds.length === filteredRows.length
                      }
                      onChange={toggleAllRows}
                      className="size-4 rounded accent-emerald-600"
                    />
                  </th>
                  <th className="px-2 py-2.5">ID</th>
                  <th className="px-2.5 py-2.5">Project</th>
                  <th className="px-2.5 py-2.5">Client</th>
                  <th className="px-2.5 py-2.5">Status</th>
                  <th className="px-2.5 py-2.5">Deadline</th>
                  <th className="px-2.5 py-2.5 text-right">Progress</th>
                  <th className="w-9 py-2.5 pr-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-[13px]">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sub">
                      No projects match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => {
                    const Icon = serviceIcon(row.serviceIcon);
                    const iconColor =
                      row.serviceColor === '#1F2937' ? '#64748B' : row.serviceColor;
                    return (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-muted/55"
                      >
                        <td className="py-2.5 pl-3.5 pr-1">
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.title}`}
                            checked={selectedIds.includes(row.id)}
                            onChange={() => toggleRow(row.id)}
                            className="size-4 rounded accent-emerald-600"
                          />
                        </td>
                        <td className="tnum whitespace-nowrap px-2 py-2.5 text-[12px] font-medium text-sub">
                          {row.projectCode}
                        </td>
                        <td className="max-w-[205px] px-2.5 py-2.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/projects/${row.id}`)}
                            className="flex w-full items-center gap-2 text-left hover:underline"
                          >
                            <span
                              className="flex size-7 shrink-0 items-center justify-center rounded-lg"
                              style={{
                                backgroundColor: `${iconColor}20`,
                                color: iconColor,
                              }}
                            >
                              <Icon className="size-3.5" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-ink">
                                {row.title}
                              </p>
                              <p className="truncate text-[11px] text-sub">
                                {row.serviceName}
                              </p>
                            </div>
                          </button>
                        </td>
                        <td className="max-w-[130px] truncate px-2.5 py-2.5 text-sub">
                          {row.clientName}
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-2.5">
                          <ProjectStatusBadge status={row.status} />
                        </td>
                        <td className="tnum whitespace-nowrap px-2.5 py-2.5">
                          <p className="text-[12.5px] text-ink">
                            {formatDate(row.deadline)}
                          </p>
                          {row.isOverdue && (
                            <p className="text-[10.5px] font-medium text-danger">
                              {daysUntil(row.deadline)}
                            </p>
                          )}
                          {!row.isOverdue && row.isUpcoming && (
                            <p className="text-[10.5px] font-medium text-amber-600 dark:text-amber-400">
                              {daysUntil(row.deadline)}
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 text-right">
                          <div className="ml-auto flex w-[76px] items-center justify-end gap-1.5">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-brand-500"
                                style={{ width: `${row.progressPercent}%` }}
                              />
                            </div>
                            <span className="tnum w-7 text-[11.5px] font-medium text-ink">
                              {row.progressPercent}%
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 pr-2 text-right">
                          <button
                            type="button"
                            onClick={() => navigate(`/projects/${row.id}`)}
                            aria-label={`Open ${row.title}`}
                            className="flex size-7 items-center justify-center rounded-full text-sub hover:bg-muted hover:text-ink"
                          >
                            <MoreHorizontal className="size-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex items-center justify-between text-[12.5px] text-sub">
            <span>
              Showing {filteredRows.length} of {data.recentProjects.length} recent
              projects
            </span>
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="inline-flex items-center gap-1 font-medium text-ink hover:underline"
            >
              View all projects <ArrowRight className="size-3.5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
