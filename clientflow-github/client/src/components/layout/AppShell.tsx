import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarClock,
  ChevronDown,
  FileText,
  FolderKanban,
  HelpCircle,
  Inbox,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useTheme } from '../../lib/theme';
import { CommandPalette } from './CommandPalette';
import { NotificationsPopover } from './NotificationsPopover';
import { Modal } from '../ui/Modal';

const TOP_NAV = [
  { label: 'Overview', to: '/' },
  { label: 'Enquiries', to: '/enquiries' },
  { label: 'Clients', to: '/clients' },
  { label: 'Projects', to: '/projects' },
  { label: 'Documents', to: '/documents' },
  { label: 'Reports', to: '/reports' },
];

const RAIL_NAV = [
  { label: 'Overview', to: '/', icon: LayoutGrid },
  { label: 'Enquiries', to: '/enquiries', icon: Inbox },
  { label: 'Clients', to: '/clients', icon: Users },
  { label: 'Follow-ups', to: '/follow-ups', icon: CalendarClock },
  { label: 'Projects', to: '/projects', icon: FolderKanban },
  { label: 'Documents', to: '/documents', icon: FileText },
  { label: 'Reports', to: '/reports', icon: BarChart3 },
];

/** Compute smooth macOS Dock magnification curve for a vertical dock */
function dockTransform(
  index: number,
  hoveredIndex: number | null,
  isActive: boolean,
  isDark: boolean
): React.CSSProperties {
  if (hoveredIndex !== null) {
    const dist = Math.abs(index - hoveredIndex);
    if (dist === 0) {
      return {
        transform: 'translateX(12px) scale(1.26)',
        zIndex: 30,
        boxShadow: isDark
          ? '0 16px 34px -6px rgba(0, 0, 0, 0.72), 0 6px 14px -3px rgba(0, 0, 0, 0.5)'
          : '0 16px 32px -6px rgba(0, 0, 0, 0.34), 0 6px 14px -3px rgba(0, 0, 0, 0.16)',
      };
    }
    if (dist === 1) {
      return {
        transform: `translateX(${isActive ? 10 : 5}px) scale(1.12)`,
        zIndex: 20,
        boxShadow: isDark
          ? '0 10px 22px -6px rgba(0, 0, 0, 0.55)'
          : '0 10px 20px -6px rgba(0, 0, 0, 0.22)',
      };
    }
    if (dist === 2) {
      return {
        transform: `translateX(${isActive ? 8 : 2}px) scale(1.04)`,
        zIndex: 10,
        boxShadow: isDark
          ? '0 6px 14px -5px rgba(0, 0, 0, 0.42)'
          : '0 6px 14px -5px rgba(0, 0, 0, 0.14)',
      };
    }
  }
  if (isActive) {
    return {
      transform: 'translateX(8px) scale(1.06)',
      zIndex: 15,
      boxShadow: isDark
        ? '0 14px 28px -6px rgba(0, 0, 0, 0.68), 0 5px 12px -3px rgba(0, 0, 0, 0.42)'
        : '0 14px 26px -6px rgba(0, 0, 0, 0.32), 0 5px 12px -3px rgba(0, 0, 0, 0.15)',
    };
  }
  return {
    transform: 'translateX(0px) scale(1)',
    zIndex: 1,
  };
}

function DockLabel({ text }: { text: string }) {
  return (
    <span className="dock-label-pop pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-40 whitespace-nowrap rounded-full bg-inverse px-3 py-1.5 text-[12px] font-medium text-on-inverse shadow-[0_14px_28px_-6px_rgba(0,0,0,0.36),0_4px_10px_-2px_rgba(0,0,0,0.18)] ring-1 ring-inset ring-white/10">
      {text}
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { resolved, setMode } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // macOS Dock hover & click-jump states
  const [hoveredTheme, setHoveredTheme] = useState<number | null>(null);
  const [hoveredRail, setHoveredRail] = useState<number | null>(null);
  const [hoveredUtil, setHoveredUtil] = useState<number | null>(null);
  const [flashLabel, setFlashLabel] = useState<string | null>(null);
  const [jumpingTo, setJumpingTo] = useState<string | null>(null);
  const flashTimer = useRef<number | null>(null);
  const jumpTimer = useRef<number | null>(null);

  const triggerDockClick = (to: string) => {
    setJumpingTo(to);
    setFlashLabel(to);
    if (jumpTimer.current) window.clearTimeout(jumpTimer.current);
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    jumpTimer.current = window.setTimeout(() => setJumpingTo(null), 460);
    flashTimer.current = window.setTimeout(() => setFlashLabel(null), 2200);
  };

  useEffect(() => {
    return () => {
      if (flashTimer.current) window.clearTimeout(flashTimer.current);
      if (jumpTimer.current) window.clearTimeout(jumpTimer.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!profileOpen) return;
    const onClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [profileOpen]);

  const isNavActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  return (
    <div className="min-h-screen bg-canvas p-2 sm:p-3.5 xl:p-5">
      <div className="shell-outer mx-auto min-h-[calc(100vh-40px)] max-w-[1600px] rounded-[26px] bg-shell p-3 sm:rounded-[30px] sm:p-4 xl:px-5 xl:py-5">
        {/* Top Floating Pill Bar (exact Finexy 52px pill rhythm) */}
        <header className="no-print mb-4 flex items-center justify-between gap-3 xl:mb-5">
          {/* Left: Hamburger (mobile) + Brand Pill */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="flex size-[52px] items-center justify-center rounded-full bg-surface text-ink ring-1 ring-inset ring-line lg:hidden"
            >
              <Menu className="size-5" />
            </button>

            <NavLink
              to="/"
              onClick={() => triggerDockClick('/')}
              className="flex h-[52px] items-center gap-2.5 rounded-full bg-surface pl-2 pr-4 ring-1 ring-inset ring-line transition-opacity hover:opacity-90"
            >
              <img
                src="/clientflow-logo.jpg"
                alt="ClientFlow CF logo"
                className="size-[36px] rounded-full object-cover shadow-sm ring-1 ring-inset ring-black/10 dark:ring-white/15"
              />
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
                ClientFlow
              </span>
            </NavLink>
          </div>

          {/* Center: Floating Horizontal Pill Tabs */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-full bg-surface p-1.5 ring-1 ring-inset ring-line lg:flex"
          >
            {TOP_NAV.map((item) => {
              const active = isNavActive(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => triggerDockClick(item.to)}
                  className={`rounded-full px-4 py-2 text-[13.5px] font-medium transition-colors ${
                    active
                      ? 'bg-inverse text-on-inverse'
                      : 'text-sub hover:text-ink'
                  }`}
                >
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          {/* Right: Utility Pill + Profile Dropdown Pill */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-[52px] items-center gap-0.5 rounded-full bg-surface px-2 ring-1 ring-inset ring-line">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Global search (Cmd+K)"
                title="Search (⌘K)"
                className="flex size-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-muted"
              >
                <Search className="size-[18px]" strokeWidth={1.9} />
              </button>
              <NotificationsPopover />
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                aria-label="Help and metric definitions"
                title="Help & Metric Definitions"
                className="hidden size-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-muted sm:flex"
              >
                <HelpCircle className="size-[18px]" strokeWidth={1.9} />
              </button>
            </div>

            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="flex h-[52px] items-center gap-2.5 rounded-full bg-surface pl-2 pr-3 ring-1 ring-inset ring-line transition-colors hover:bg-muted/40"
              >
                <span className="brand-mark-bg flex size-[36px] shrink-0 items-center justify-center rounded-full text-[13px] font-semibold text-white ring-1 ring-inset ring-white/20">
                  {user?.avatarInitials || 'CF'}
                </span>
                <div className="hidden max-w-[140px] text-left xl:block">
                  <p className="truncate text-[13px] font-semibold leading-tight text-ink">
                    {user?.name || 'User'}
                  </p>
                  <p className="truncate text-[11.5px] leading-tight text-sub">
                    {user?.email || ''}
                  </p>
                </div>
                <ChevronDown className="hidden size-3.5 text-sub sm:block" />
              </button>

              {profileOpen && (
                <div className="card absolute right-0 top-14 z-40 w-60 overflow-hidden p-1.5 shadow-2xl">
                  <div className="border-b border-line px-3 py-2.5">
                    <p className="truncate text-[13.5px] font-semibold text-ink">
                      {user?.name}
                    </p>
                    <p className="truncate text-[12px] text-sub">{user?.email}</p>
                    <span className="mt-1.5 inline-block rounded-full bg-brand-soft px-2 py-0.5 text-[10.5px] font-semibold text-brand-600 dark:text-emerald-300">
                      {user?.role} · {user?.organization?.name || 'BASIXERA TECH'}
                    </span>
                  </div>
                  <div className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        triggerDockClick('/settings');
                        navigate('/settings');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] text-ink hover:bg-muted"
                    >
                      <Settings className="size-4 text-sub" />
                      Workspace & Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        navigate('/login');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] text-danger hover:bg-danger/10"
                    >
                      <LogOut className="size-4" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Body Layout: macOS Dock-style 3-Pill Left Vertical Rail + Main Canvas */}
        <div className="flex gap-4 xl:gap-5">
          <aside
            aria-label="Sidebar quick navigation"
            className="no-print sticky top-5 z-30 hidden w-12 shrink-0 flex-col items-center gap-3 self-start overflow-visible lg:flex"
          >
            {/* Pill 1: Light / Dark Theme Toggle (macOS dock wave) */}
            <div
              onMouseLeave={() => setHoveredTheme(null)}
              className="flex flex-col items-center gap-1 overflow-visible rounded-full bg-surface p-1 ring-1 ring-inset ring-line"
            >
              {(
                [
                  { key: 'light', label: 'Light Mode', icon: Sun },
                  { key: 'dark', label: 'Dark Mode', icon: Moon },
                ] as const
              ).map((item, idx) => {
                const Icon = item.icon;
                const active = resolved === item.key;
                const isHovered = hoveredTheme === idx;
                return (
                  <div key={item.key} className="relative">
                    <button
                      type="button"
                      onMouseEnter={() => setHoveredTheme(idx)}
                      onClick={() => {
                        setMode(item.key);
                        triggerDockClick(`theme-${item.key}`);
                      }}
                      aria-label={item.label}
                      style={dockTransform(idx, hoveredTheme, false, resolved === 'dark')}
                      className={`flex size-10 items-center justify-center rounded-full transition-[transform,box-shadow,background-color,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        active
                          ? item.key === 'dark'
                            ? 'bg-muted text-emerald-400 ring-1 ring-emerald-500/35'
                            : 'bg-muted text-ink ring-1 ring-inset ring-line'
                          : 'bg-transparent text-sub hover:bg-muted hover:text-ink'
                      }`}
                    >
                      <Icon className="size-[17px]" strokeWidth={1.9} />
                    </button>
                    {isHovered && <DockLabel text={item.label} />}
                  </div>
                );
              })}
            </div>

            {/* Pill 2: Main 7 Module Icons (macOS Dock wave + click jump right + name pill) */}
            <div
              onMouseLeave={() => setHoveredRail(null)}
              className="flex flex-col items-center gap-1 overflow-visible rounded-full bg-surface p-1 ring-1 ring-inset ring-line"
            >
              {RAIL_NAV.map((item, idx) => {
                const active = isNavActive(item.to);
                const isHovered = hoveredRail === idx;
                const showName = isHovered || flashLabel === item.to;
                const Icon = item.icon;
                return (
                  <div key={item.to} className="relative">
                    <NavLink
                      to={item.to}
                      onMouseEnter={() => setHoveredRail(idx)}
                      onClick={() => triggerDockClick(item.to)}
                      aria-label={item.label}
                      style={dockTransform(idx, hoveredRail, active, resolved === 'dark')}
                      className={`flex size-10 items-center justify-center rounded-full transition-[transform,box-shadow,background-color,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        active
                          ? `${jumpingTo === item.to ? 'dock-jump-active ' : ''}bg-inverse text-on-inverse`
                          : 'bg-transparent text-sub hover:bg-muted hover:text-ink'
                      }`}
                    >
                      <Icon className="size-[18px]" strokeWidth={1.9} />
                    </NavLink>
                    {showName && <DockLabel text={item.label} />}
                  </div>
                );
              })}
            </div>

            {/* Pill 3: Settings & Sign Out (macOS Dock wave) */}
            <div
              onMouseLeave={() => setHoveredUtil(null)}
              className="flex flex-col items-center gap-1 overflow-visible rounded-full bg-surface p-1 ring-1 ring-inset ring-line"
            >
              <div className="relative">
                <NavLink
                  to="/settings"
                  onMouseEnter={() => setHoveredUtil(0)}
                  onClick={() => triggerDockClick('/settings')}
                  aria-label="Settings"
                  style={dockTransform(0, hoveredUtil, isNavActive('/settings'), resolved === 'dark')}
                  className={`flex size-10 items-center justify-center rounded-full transition-[transform,box-shadow,background-color,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isNavActive('/settings')
                      ? `${jumpingTo === '/settings' ? 'dock-jump-active ' : ''}bg-inverse text-on-inverse`
                      : 'bg-transparent text-sub hover:bg-muted hover:text-ink'
                  }`}
                >
                  <Settings className="size-[18px]" strokeWidth={1.9} />
                </NavLink>
                {(hoveredUtil === 0 || flashLabel === '/settings') && (
                  <DockLabel text="Settings" />
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onMouseEnter={() => setHoveredUtil(1)}
                  onClick={() => {
                    logout();
                    navigate('/login');
                  }}
                  aria-label="Sign out"
                  style={dockTransform(1, hoveredUtil, false, resolved === 'dark')}
                  className="flex size-10 items-center justify-center rounded-full bg-transparent text-sub transition-[transform,box-shadow,background-color,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-danger/10 hover:text-danger"
                >
                  <LogOut className="size-[18px]" strokeWidth={1.9} />
                </button>
                {hoveredUtil === 1 && <DockLabel text="Sign out" />}
              </div>
            </div>
          </aside>

          {/* Main Content */}
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/45 lg:hidden"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="flex h-full w-72 flex-col justify-between bg-surface p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/clientflow-logo.jpg"
                    alt="ClientFlow CF logo"
                    className="size-9 rounded-full object-cover ring-1 ring-inset ring-black/10 dark:ring-white/15"
                  />
                  <div>
                    <p className="text-[15px] font-semibold text-ink">ClientFlow</p>
                    <p className="text-[11px] text-sub">
                      {user?.organization?.name || 'BASIXERA TECH'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="flex size-8 items-center justify-center rounded-full bg-muted text-sub"
                >
                  <X className="size-4" />
                </button>
              </div>

              <nav className="space-y-1">
                {RAIL_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = isNavActive(item.to);
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] font-medium ${
                        active
                          ? 'bg-inverse text-on-inverse'
                          : 'text-sub hover:bg-muted hover:text-ink'
                      }`}
                    >
                      <Icon className="size-[18px]" />
                      {item.label}
                    </NavLink>
                  );
                })}
                <NavLink
                  to="/settings"
                  className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] font-medium ${
                    isNavActive('/settings')
                      ? 'bg-inverse text-on-inverse'
                      : 'text-sub hover:bg-muted hover:text-ink'
                  }`}
                >
                  <Settings className="size-[18px]" />
                  Settings
                </NavLink>
              </nav>
            </div>

            <div className="space-y-3 border-t border-line pt-4">
              <div className="flex gap-1.5 rounded-full bg-muted p-1">
                <button
                  type="button"
                  onClick={() => setMode('light')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[12.5px] font-medium ${
                    resolved === 'light' ? 'bg-surface text-ink shadow-xs' : 'text-sub'
                  }`}
                >
                  <Sun className="size-3.5" /> Light
                </button>
                <button
                  type="button"
                  onClick={() => setMode('dark')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[12.5px] font-medium ${
                    resolved === 'dark' ? 'bg-surface text-ink shadow-xs' : 'text-sub'
                  }`}
                >
                  <Moon className="size-3.5" /> Dark
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-danger/12 py-2.5 text-[13.5px] font-medium text-danger"
              >
                <LogOut className="size-4" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />

      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="ClientFlow Guide & Metric Definitions"
        subtitle="BASIXERA TECH internal operations workflow"
      >
        <div className="space-y-4 text-[13.5px] leading-relaxed text-sub">
          <div className="inset p-3.5">
            <p className="font-medium text-ink">Lifecycle Workflow</p>
            <p className="mt-1">
              New Enquiry → Follow-ups & Discussions → One-click Convert to Client & Project → Milestones, Tasks & Documents → Delivery & Reporting.
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-medium text-ink">How KPIs are calculated from PostgreSQL:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong className="text-ink">Active Projects:</strong> Planning, In Progress, or Under Review (excludes Completed and On Hold).
              </li>
              <li>
                <strong className="text-ink">Upcoming Deadlines:</strong> Active projects due within the next 7 days.
              </li>
              <li>
                <strong className="text-ink">Overdue Work:</strong> Unfinished follow-ups or active projects whose target date has passed today.
              </li>
              <li>
                <strong className="text-ink">Task Progress %:</strong> Automatically recalculated in PostgreSQL whenever a task is completed or added.
              </li>
              <li>
                <strong className="text-ink">Archive Rule:</strong> Archiving a client preserves all linked projects, follow-ups, and historical reports.
              </li>
            </ul>
          </div>
          <p className="text-[12px] text-faint">
            Tip: Press <kbd className="rounded bg-muted px-1.5 py-0.5 text-ink">⌘K</kbd> or <kbd className="rounded bg-muted px-1.5 py-0.5 text-ink">Ctrl+K</kbd> anytime to search across all records.
          </p>
        </div>
      </Modal>
    </div>
  );
}
