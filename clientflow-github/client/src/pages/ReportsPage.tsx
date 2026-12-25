import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  FolderKanban,
  Printer,
  RotateCcw,
  Search,
  TrendingUp,
} from 'lucide-react';
import { apiDownload, apiRequest, buildQuery } from '../lib/api';
import {
  formatCurrency,
  formatDate,
  PROJECT_STATUS_META,
  triggerBlobDownload,
} from '../lib/format';
import type {
  Client,
  ProjectStatus,
  ReportsData,
  ServiceCategory,
} from '../types';
import { DeltaPill, PriorityBadge, ProjectStatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Field';
import { SparklineChart } from '../components/charts/SparklineChart';
import {
  EnquiriesCompletedAreaChart,
  StatusBreakdownChart,
} from '../components/charts/ServiceBreakdownChart';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../lib/auth';

export function ReportsPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [months, setMonths] = useState(6);
  const [clientId, setClientId] = useState('');
  const [status, setStatus] = useState('');
  const [serviceCategoryId, setServiceCategoryId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [data, setData] = useState<ReportsData | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rep, cRes, catRes] = await Promise.all([
        apiRequest<ReportsData>(
          `/reports${buildQuery({
            months,
            clientId,
            status,
            serviceCategoryId,
            from,
            to,
            search,
          })}`
        ),
        apiRequest<{ clients: Client[] }>('/clients?archived=all'),
        apiRequest<{ categories: ServiceCategory[] }>('/categories'),
      ]);
      setData(rep);
      setClients(cRes.clients);
      setCategories(catRes.categories);
      setSelectedIds([]);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not load reports.'
      );
    } finally {
      setLoading(false);
    }
  }, [months, clientId, status, serviceCategoryId, from, to, search, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const resetFilters = () => {
    setClientId('');
    setStatus('');
    setServiceCategoryId('');
    setFrom('');
    setTo('');
    setSearch('');
  };

  const handleExportCsv = async (type: 'projects' | 'clients' | 'enquiries' | 'followups') => {
    setExporting(true);
    try {
      const qs = buildQuery({
        type,
        clientId,
        status,
        serviceCategoryId,
        from,
        to,
        search,
        ids:
          type === 'projects' && selectedIds.length > 0
            ? selectedIds.join(',')
            : undefined,
      });
      const blob = await apiDownload(`/reports/export${qs}`);
      const stamp = new Date().toISOString().slice(0, 10);
      triggerBlobDownload(blob, `clientflow-${type}-report-${stamp}.csv`);
      toast.success(`Exported ${type} report as CSV.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const toggleAll = () => {
    if (!data) return;
    if (selectedIds.length === data.projects.length) setSelectedIds([]);
    else setSelectedIds(data.projects.map((p) => p.id));
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const sparkEnquiries = (data?.timeline || []).map((t) => ({ value: t.enquiries }));
  const sparkCompleted = (data?.timeline || []).map((t) => ({ value: t.completed }));
  const sparkStarted = (data?.timeline || []).map((t) => ({ value: t.started }));

  return (
    <div className="space-y-4 xl:space-y-5">
      {/* Print-only Header */}
      <div className="print-only mb-4 border-b border-neutral-300 pb-3">
        <h1 className="text-xl font-bold">
          {user?.organization?.name || 'BASIXERA TECH'} — ClientFlow Report
        </h1>
        <p className="text-xs text-neutral-600">
          Generated on {new Date().toLocaleString()} · Filtered PostgreSQL records
        </p>
      </div>

      {/* Header matching Finexy Reports screenshot */}
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-display text-[28px] font-medium leading-[1.1] text-ink sm:text-[34px]">
            Reports
          </h1>
          <p className="mt-1 text-[14.5px] text-sub">
            Live database analytics, multi-facet search, and exportable client
            delivery summaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => window.print()}
          >
            <Printer className="size-4" /> Print / PDF
          </Button>
          <Button
            onClick={() => handleExportCsv('projects')}
            loading={exporting}
          >
            <Download className="size-4" />
            {selectedIds.length > 0
              ? `Export Selected (${selectedIds.length})`
              : 'Export CSV'}
          </Button>
        </div>
      </div>

      {/* Multi-Facet Filter Bar */}
      <section className="no-print card p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects, scope, client..."
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by client"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
          >
            <option value="">All Clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.companyName}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            {Object.entries(PROJECT_STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by service category"
            value={serviceCategoryId}
            onChange={(e) => setServiceCategoryId(e.target.value)}
          >
            <option value="">All Services</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Button variant="secondary" onClick={resetFilters}>
            <RotateCcw className="size-3.5" /> Reset
          </Button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-sub">
            <span className="shrink-0 whitespace-nowrap">Deadline range:</span>
            <Input
              type="date"
              aria-label="From date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-9 w-[150px]"
            />
            <span className="shrink-0">to</span>
            <Input
              type="date"
              aria-label="To date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-9 w-[150px]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="text-sub">Quick CSV exports:</span>
            {(['clients', 'enquiries', 'followups'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleExportCsv(t)}
                className="rounded-full bg-muted px-3 py-1 font-medium capitalize text-ink ring-1 ring-inset ring-line hover:bg-brand-soft"
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </section>

      {loading && !data ? (
        <div className="card py-14 text-center text-[13.5px] text-sub">
          Calculating report metrics...
        </div>
      ) : data ? (
        <>
          {/* 4-Card Sparkline KPI Grid (exact Finexy Reports layout!) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="card flex flex-col justify-between p-5">
              <div className="flex items-center justify-between">
                <p className="text-[13.5px] text-sub">Filtered Projects</p>
                <span className="flex size-9 items-center justify-center rounded-full bg-muted text-ink ring-1 ring-inset ring-line">
                  <FolderKanban className="size-4" />
                </span>
              </div>
              <p className="h-display tnum mt-3 text-[30px] font-medium leading-none text-ink">
                {data.summary.totalProjects}
              </p>
              <div className="mt-3 flex items-end justify-between gap-2">
                <span className="text-[12.5px] text-sub">
                  {formatCurrency(data.summary.totalBudget)} total
                </span>
                <SparklineChart data={sparkStarted} color="#16A34A" />
              </div>
            </div>

            <div className="card flex flex-col justify-between p-5">
              <div className="flex items-center justify-between">
                <p className="text-[13.5px] text-sub">On-Time Delivery</p>
                <span className="flex size-9 items-center justify-center rounded-full bg-muted text-ink ring-1 ring-inset ring-line">
                  <CheckCircle2 className="size-4" />
                </span>
              </div>
              <p className="h-display tnum mt-3 text-[30px] font-medium leading-none text-ink">
                {data.summary.onTimeRate}%
              </p>
              <div className="mt-3 flex items-end justify-between gap-2">
                <DeltaPill value={data.summary.completedCount} />
                <SparklineChart data={sparkCompleted} color="#181818" />
              </div>
            </div>

            <div className="card flex flex-col justify-between p-5">
              <div className="flex items-center justify-between">
                <p className="text-[13.5px] text-sub">Enquiry Conversion</p>
                <span className="flex size-9 items-center justify-center rounded-full bg-muted text-ink ring-1 ring-inset ring-line">
                  <TrendingUp className="size-4" />
                </span>
              </div>
              <p className="h-display tnum mt-3 text-[30px] font-medium leading-none text-ink">
                {data.summary.conversionRate}%
              </p>
              <div className="mt-3 flex items-end justify-between gap-2">
                <span className="text-[12px] text-sub">
                  {data.summary.convertedEnquiries}/{data.summary.totalEnquiries}{' '}
                  converted
                </span>
                <SparklineChart data={sparkEnquiries} color="#16A34A" />
              </div>
            </div>

            <div className="card flex flex-col justify-between p-5">
              <div className="flex items-center justify-between">
                <p className="text-[13.5px] text-sub">Pending Follow-ups</p>
                <span className="flex size-9 items-center justify-center rounded-full bg-muted text-ink ring-1 ring-inset ring-line">
                  <CalendarClock className="size-4" />
                </span>
              </div>
              <p className="h-display tnum mt-3 text-[30px] font-medium leading-none text-ink">
                {data.summary.pendingFollowUps}
              </p>
              <div className="mt-3 flex items-end justify-between gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold tnum ${
                    data.summary.overdueFollowUps > 0
                      ? 'bg-danger/12 text-danger'
                      : 'bg-success/12 text-success'
                  }`}
                >
                  {data.summary.overdueFollowUps} overdue
                </span>
                <SparklineChart data={sparkEnquiries} color="#0F766E" />
              </div>
            </div>
          </div>

          {/* Main Charts Row */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <section className="card p-5 xl:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="h-display text-[17px] font-medium text-ink">
                    Enquiries vs Completed Projects
                  </h2>
                  <p className="text-[12.5px] text-sub">
                    Monthly intake conversion across all services
                  </p>
                </div>
                <div className="no-print flex rounded-full bg-muted p-1">
                  {[3, 6, 12].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMonths(m)}
                      className={`rounded-full px-3 py-1 text-[12px] font-medium ${
                        months === m
                          ? 'bg-surface text-ink shadow-xs'
                          : 'text-sub'
                      }`}
                    >
                      {m}M
                    </button>
                  ))}
                </div>
              </div>
              <EnquiriesCompletedAreaChart data={data.timeline} height={240} />
            </section>

            {/* Service Breakdown Bars */}
            <section className="card p-5">
              <h2 className="h-display text-[17px] font-medium text-ink">
                Projects by Service
              </h2>
              <p className="text-[12.5px] text-sub">
                Distribution across BASIXERA TECH pillars
              </p>

              <div className="mt-5 space-y-4">
                {data.byService.map((svc) => (
                  <div key={svc.id}>
                    <div className="mb-1.5 flex items-center justify-between text-[13px]">
                      <span className="font-medium text-ink">{svc.name}</span>
                      <span className="tnum text-sub">
                        {svc.count} ({svc.percentage}%)
                      </span>
                    </div>
                    <div className="hatch-track h-2.5 overflow-hidden rounded-full">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${svc.percentage}%`,
                          backgroundColor: svc.colorHex,
                        }}
                      />
                    </div>
                    <p className="tnum mt-1 text-[11.5px] text-faint">
                      Value: {formatCurrency(svc.value)}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Status Chart + Filtered Export Table */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <section className="card p-5">
              <h2 className="h-display text-[17px] font-medium text-ink">
                Status Breakdown
              </h2>
              <p className="mb-3 text-[12.5px] text-sub">
                Active lifecycle distribution
              </p>
              <StatusBreakdownChart data={data.byStatus} height={225} />
            </section>

            <section className="card p-5 xl:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="h-display text-[17px] font-medium text-ink">
                  Filtered Records ({data.projects.length})
                </h2>
                {selectedIds.length > 0 && (
                  <span className="text-[12.5px] font-medium text-brand-600 dark:text-emerald-400">
                    {selectedIds.length} selected for export
                  </span>
                )}
              </div>
              <div className="clean-scroll overflow-x-auto rounded-2xl ring-1 ring-inset ring-line">
                <table className="w-full min-w-[680px] border-collapse text-left">
                  <thead>
                    <tr className="bg-muted text-[12.5px] font-medium text-sub">
                      <th className="no-print w-10 py-2.5 pl-4">
                        <input
                          type="checkbox"
                          aria-label="Select all filtered projects"
                          checked={
                            data.projects.length > 0 &&
                            selectedIds.length === data.projects.length
                          }
                          onChange={toggleAll}
                          className="size-4 accent-emerald-600"
                        />
                      </th>
                      <th className="px-3 py-2.5">Project</th>
                      <th className="px-3 py-2.5">Client</th>
                      <th className="px-3 py-2.5">Service</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Priority</th>
                      <th className="px-3 py-2.5 text-right">Deadline</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-[13px]">
                    {data.projects.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-sub">
                          No projects match these report filters.
                        </td>
                      </tr>
                    ) : (
                      data.projects.map((p) => (
                        <tr key={p.id} className="hover:bg-muted/45">
                          <td className="no-print py-2.5 pl-4">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(p.id)}
                              onChange={() => toggleRow(p.id)}
                              className="size-4 accent-emerald-600"
                            />
                          </td>
                          <td className="px-3 py-2.5 font-medium text-ink">
                            {p.title}
                          </td>
                          <td className="px-3 py-2.5 text-sub">
                            {p.client?.companyName}
                          </td>
                          <td className="px-3 py-2.5 text-sub">
                            {p.serviceCategory?.name}
                          </td>
                          <td className="px-3 py-2.5">
                            <ProjectStatusBadge status={p.status} />
                          </td>
                          <td className="px-3 py-2.5">
                            <PriorityBadge priority={p.priority} />
                          </td>
                          <td className="tnum whitespace-nowrap px-3 py-2.5 text-right text-ink">
                            {formatDate(p.deadline)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
