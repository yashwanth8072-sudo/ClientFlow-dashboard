import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  FolderKanban,
  Inbox,
  Search,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, buildQuery } from '../../lib/api';

interface SearchResults {
  clients: Array<{ id: string; companyName: string; contactName: string; isArchived: boolean }>;
  enquiries: Array<{ id: string; enquiryCode: string; title: string; companyName: string; status: string }>;
  projects: Array<{ id: string; projectCode: string; title: string; status: string; client: { companyName: string } }>;
  documents: Array<{ id: string; title: string; category: string; projectId: string | null }>;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>({
    clients: [],
    enquiries: [],
    projects: [],
    documents: [],
  });

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults({ clients: [], enquiries: [], projects: [], documents: [] });
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults({ clients: [], enquiries: [], projects: [], documents: [] });
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await apiRequest<SearchResults>(
          `/search${buildQuery({ q: trimmed })}`
        );
        setResults(data);
      } catch {
        // ignore transient search errors
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [open, query]);

  if (!open) return null;

  const go = (path: string) => {
    navigate(path);
    onClose();
  };

  const hasAny =
    results.clients.length +
      results.enquiries.length +
      results.projects.length +
      results.documents.length >
    0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-4 pt-[12vh] backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onClick={onClose}
    >
      <div
        className="card w-full max-w-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
          <Search className="size-4.5 shrink-0 text-sub" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clients, enquiries, projects, documents..."
            className="flex-1 bg-transparent text-[14.5px] text-ink placeholder:text-faint focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex size-7 items-center justify-center rounded-full bg-muted text-sub hover:text-ink"
          >
            <X className="size-3.5" />
          </button>
        </div>

        <div className="clean-scroll max-h-[55vh] overflow-y-auto p-2">
          {query.trim().length < 2 ? (
            <div className="space-y-1 p-2">
              <p className="px-2 pb-1 text-[11.5px] font-medium uppercase tracking-wider text-faint">
                Quick Jump
              </p>
              {[
                { label: 'Overview Dashboard', path: '/' },
                { label: 'Enquiries Pipeline', path: '/enquiries' },
                { label: 'Clients Directory', path: '/clients' },
                { label: 'Follow-ups & Reminders', path: '/follow-ups' },
                { label: 'Projects Board', path: '/projects' },
                { label: 'Documents Library', path: '/documents' },
                { label: 'Reports & Export', path: '/reports' },
              ].map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => go(item.path)}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[13.5px] text-ink hover:bg-muted"
                >
                  <span>{item.label}</span>
                  <span className="text-[11.5px] text-faint">Go</span>
                </button>
              ))}
            </div>
          ) : loading ? (
            <p className="p-6 text-center text-[13px] text-sub">Searching...</p>
          ) : !hasAny ? (
            <p className="p-6 text-center text-[13px] text-sub">
              No records matching "{query}".
            </p>
          ) : (
            <div className="space-y-3 p-1.5">
              {results.projects.length > 0 && (
                <div>
                  <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-faint">
                    Projects
                  </p>
                  {results.projects.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => go(`/projects/${p.id}`)}
                      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-muted"
                    >
                      <FolderKanban className="size-4 shrink-0 text-brand-600" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium text-ink">
                          {p.title}
                        </p>
                        <p className="truncate text-[12px] text-sub">
                          {p.projectCode} · {p.client.companyName}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results.clients.length > 0 && (
                <div>
                  <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-faint">
                    Clients
                  </p>
                  {results.clients.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => go(`/clients?open=${c.id}`)}
                      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-muted"
                    >
                      <Users className="size-4 shrink-0 text-sky-500" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium text-ink">
                          {c.companyName}
                        </p>
                        <p className="truncate text-[12px] text-sub">
                          {c.contactName}
                          {c.isArchived ? ' · Archived' : ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results.enquiries.length > 0 && (
                <div>
                  <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-faint">
                    Enquiries
                  </p>
                  {results.enquiries.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => go(`/enquiries`)}
                      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-muted"
                    >
                      <Inbox className="size-4 shrink-0 text-amber-500" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium text-ink">
                          {e.title}
                        </p>
                        <p className="truncate text-[12px] text-sub">
                          {e.enquiryCode} · {e.companyName}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results.documents.length > 0 && (
                <div>
                  <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-faint">
                    Documents
                  </p>
                  {results.documents.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() =>
                        go(d.projectId ? `/projects/${d.projectId}` : '/documents')
                      }
                      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-muted"
                    >
                      <FileText className="size-4 shrink-0 text-violet-500" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium text-ink">
                          {d.title}
                        </p>
                        <p className="truncate text-[12px] text-sub">{d.category}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
