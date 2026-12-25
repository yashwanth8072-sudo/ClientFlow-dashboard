import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Bell, CalendarClock, Clock } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { daysUntil, formatDate } from '../../lib/format';
import type { DashboardData } from '../../types';

export function NotificationsPopover() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState<DashboardData['alerts'] | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const load = () => {
    apiRequest<DashboardData>('/dashboard?months=6')
      .then((d) => setAlerts(d.alerts))
      .catch(() => {});
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [open]);

  const totalCount =
    (alerts?.overdueFollowUps.length || 0) +
    (alerts?.overdueProjects.length || 0) +
    (alerts?.upcomingDeadlineProjects.length || 0);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) load();
        }}
        aria-label="Notifications and deadlines"
        className="relative flex size-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-muted"
      >
        <Bell className="size-[18px]" strokeWidth={1.9} />
        {totalCount > 0 && (
          <span className="absolute right-2 top-2 size-2 rounded-full bg-brand-500 ring-2 ring-surface" />
        )}
      </button>

      {open && (
        <div className="card absolute right-0 top-12 z-40 w-[330px] overflow-hidden shadow-2xl sm:w-[360px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-[14px] font-medium text-ink">
              Action Alerts ({totalCount})
            </p>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/follow-ups');
              }}
              className="text-[12px] font-medium text-brand-600 hover:underline dark:text-emerald-400"
            >
              View follow-ups
            </button>
          </div>

          <div className="clean-scroll max-h-[360px] divide-y divide-line overflow-y-auto">
            {totalCount === 0 ? (
              <p className="px-4 py-8 text-center text-[13px] text-sub">
                All follow-ups and deadlines are on track.
              </p>
            ) : (
              <>
                {alerts?.overdueProjects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate(`/projects/${p.id}`);
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted"
                  >
                    <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-danger/12 text-danger">
                      <AlertTriangle className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-ink">
                        {p.title}
                      </p>
                      <p className="text-[12px] text-danger">
                        {p.clientName} · {daysUntil(p.deadline)}
                      </p>
                    </div>
                  </button>
                ))}

                {alerts?.overdueFollowUps.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate('/follow-ups?filter=overdue');
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted"
                  >
                    <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      <CalendarClock className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-ink">
                        {f.client?.companyName || f.enquiry?.companyName || 'Follow-up'}
                      </p>
                      <p className="line-clamp-1 text-[12px] text-sub">
                        {f.nextAction || f.discussionNotes}
                      </p>
                      <p className="text-[11.5px] text-amber-600 dark:text-amber-400">
                        Follow-up overdue ({formatDate(f.nextActionDate)})
                      </p>
                    </div>
                  </button>
                ))}

                {alerts?.upcomingDeadlineProjects.map((p) => (
                  <button
                    key={`up-${p.id}`}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate(`/projects/${p.id}`);
                    }}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted"
                  >
                    <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-500/12 text-brand-600 dark:text-emerald-400">
                      <Clock className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-ink">
                        {p.title}
                      </p>
                      <p className="text-[12px] text-sub">
                        {p.clientName} · {daysUntil(p.deadline)}
                      </p>
                    </div>
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
