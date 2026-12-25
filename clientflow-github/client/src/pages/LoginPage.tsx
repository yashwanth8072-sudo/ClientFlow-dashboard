import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FolderKanban,
  Moon,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { Button } from '../components/ui/Button';
import { FieldLabel, Input } from '../components/ui/Field';

export function LoginPage() {
  const { login, register, allowSelfRegistration } = useAuth();
  const { resolved, toggle } = useTheme();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('admin@basixeratech.com');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({ name, email, password, organizationName });
      }
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  return (
    <div className="min-h-screen bg-canvas p-3 sm:p-5 lg:p-6">
      <div className="mx-auto grid min-h-[calc(100vh-48px)] max-w-[1280px] grid-cols-1 gap-4 rounded-[30px] bg-shell p-3 sm:p-4 lg:grid-cols-12 lg:p-5">
        {/* Left Visual Showcase Panel (unique animated cypress/emerald multi-bloom gradient + CF logo) */}
        <section className="gradient-box-login relative flex flex-col justify-between overflow-hidden rounded-[24px] p-7 text-white sm:p-9 lg:col-span-6">
          {/* Ambient drifting gradient orbs */}
          <div aria-hidden="true" className="login-orb login-orb-1" />
          <div aria-hidden="true" className="login-orb login-orb-2" />
          <div aria-hidden="true" className="login-orb login-orb-3" />

          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <img
                src="/clientflow-logo.jpg"
                alt="ClientFlow CF monogram logo"
                className="size-12 rounded-[16px] object-cover shadow-lg ring-1 ring-inset ring-white/25"
              />
              <div>
                <p className="text-[19px] font-semibold leading-tight tracking-[-0.025em]">
                  ClientFlow
                </p>
                <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-white/75">
                  BASIXERA TECH
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={toggle}
              aria-label="Toggle light or dark mode"
              className="flex size-10 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-inset ring-white/25 backdrop-blur-sm transition-colors hover:bg-white/25"
            >
              {resolved === 'dark' ? (
                <Sun className="size-4" />
              ) : (
                <Moon className="size-4" />
              )}
            </button>
          </div>

          <div className="relative z-10 my-10 max-w-md space-y-5 lg:my-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[12px] font-medium text-white ring-1 ring-inset ring-white/20 backdrop-blur-sm">
              <Sparkles className="size-3.5" />
              Unified Operations Platform
            </span>
            <h1 className="h-display text-[32px] font-medium leading-[1.1] sm:text-[40px]">
              Every client, enquiry, and project deadline in one calm workspace.
            </h1>
            <p className="text-[14.5px] leading-relaxed text-white/80">
              Built for BASIXERA TECH across Website Development, UI/UX Design,
              Software Development, and AI-Powered Solutions — powered by live
              PostgreSQL records.
            </p>

            <div className="grid grid-cols-3 gap-2.5 pt-2">
              {[
                { icon: Users, label: 'Client 360°', sub: 'Full history' },
                { icon: FolderKanban, label: 'Milestones', sub: 'Live progress' },
                { icon: CheckCircle2, label: 'Reports', sub: 'CSV & PDF' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="rounded-2xl bg-white/12 p-3 ring-1 ring-inset ring-white/18 backdrop-blur-sm"
                  >
                    <Icon className="size-4 text-white" />
                    <p className="mt-2 text-[13px] font-medium">{item.label}</p>
                    <p className="text-[11px] text-white/70">{item.sub}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[12px] text-white/65">
            <span>
              New Enquiry → Follow-ups → Confirmation → Delivery & Reporting
            </span>
          </div>
        </section>

        {/* Right Sign-in Form Card */}
        <section className="flex items-center justify-center p-2 sm:p-6 lg:col-span-6">
          <div className="card w-full max-w-[440px] p-6 sm:p-8">
            <div className="mb-6">
              <img
                src="/clientflow-logo.jpg"
                alt="ClientFlow CF logo"
                className="mb-4 size-14 rounded-[18px] object-cover shadow-md ring-1 ring-inset ring-black/10 dark:ring-white/15"
              />
              <h2 className="h-display text-[26px] font-medium text-ink">
                {mode === 'login' ? 'Sign in to ClientFlow' : 'Create workspace'}
              </h2>
              <p className="mt-1 text-[13.5px] text-sub">
                {mode === 'login'
                  ? 'Enter your authorised BASIXERA TECH credentials to continue.'
                  : 'Register a new organization workspace.'}
              </p>
            </div>

            {allowSelfRegistration && (
              <div className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className={`rounded-full py-2 text-[13px] font-medium transition-colors ${
                    mode === 'login' ? 'bg-inverse text-on-inverse' : 'text-sub'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                  className={`rounded-full py-2 text-[13px] font-medium transition-colors ${
                    mode === 'register' ? 'bg-inverse text-on-inverse' : 'text-sub'
                  }`}
                >
                  Register
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <FieldLabel htmlFor="reg-name" required>
                      Full Name
                    </FieldLabel>
                    <Input
                      id="reg-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Verma"
                      required
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="reg-org">Workspace Name</FieldLabel>
                    <Input
                      id="reg-org"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      placeholder="Acme Digital Agency"
                    />
                  </div>
                </>
              )}

              <div>
                <FieldLabel htmlFor="auth-email" required>
                  Work Email
                </FieldLabel>
                <Input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@basixeratech.com"
                  required
                />
              </div>

              <div>
                <FieldLabel htmlFor="auth-password" required>
                  Password
                </FieldLabel>
                <div className="relative">
                  <Input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      mode === 'login' ? 'current-password' : 'new-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-sub hover:bg-line/70 hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-[14px] bg-danger/10 px-3.5 py-2.5 text-[13px] font-medium text-danger ring-1 ring-inset ring-danger/20">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                loading={loading}
                className="w-full"
              >
                {mode === 'login' ? 'Sign in to ClientFlow' : 'Create Account'}
              </Button>
            </form>

            {/* Quick demo accounts for reviewers */}
            {mode === 'login' && (
              <div className="mt-6 rounded-2xl bg-muted p-3.5 ring-1 ring-inset ring-line">
                <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wider text-faint">
                  Seeded Demo Accounts (click to autofill)
                </p>
                <div className="space-y-1.5">
                  {[
                    {
                      role: 'Admin',
                      email: 'admin@basixeratech.com',
                      pass: 'Basixera@2026',
                    },
                    {
                      role: 'Manager',
                      email: 'priya.menon@basixeratech.com',
                      pass: 'Manager@2026',
                    },
                    {
                      role: 'Staff',
                      email: 'rohan.das@basixeratech.com',
                      pass: 'Staff@2026',
                    },
                  ].map((acct) => (
                    <button
                      key={acct.email}
                      type="button"
                      onClick={() => fillDemo(acct.email, acct.pass)}
                      className="flex w-full items-center justify-between rounded-xl bg-surface px-3 py-2 text-left text-[12px] transition-colors hover:bg-brand-soft"
                    >
                      <span className="truncate font-medium text-ink">
                        {acct.email}
                      </span>
                      <span className="ml-2 shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-semibold text-sub">
                        {acct.role}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="mt-5 text-center text-[11.5px] text-faint">
              JWT-secured internal access · SaaS multi-workspace ready
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
