import React, { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  Activity, ArrowLeft, Images, LayoutDashboard, LogOut, Menu, MessageSquare, Package, Settings, ShieldCheck, Shirt, Users, X,
} from 'lucide-react';
import { supabase, isSupabaseConfigured, NOT_CONFIGURED_MESSAGE, getAuthLinkIntent, clearAuthLinkIntent, beginRecovery } from '../lib/supabase';
import { getCurrentAdmin, signOut, verifyRecoveryLink } from '../services/admin';
import { purgeInsecureLegacyKeys } from '../services/legacyImport';
import type { AdminUser } from '../types';
import { Button, ErrorBanner, FeedbackProvider, Spinner, useFeedback } from './ui';
import { LoginPage, SetNewPasswordPage, ConfirmResetPage } from './LoginPage';
import { DashboardPage } from './DashboardPage';
import { ProductsPage } from './ProductsPage';
import { ReviewsPage } from './ReviewsPage';
import { LooksPage } from './LooksPage';
import { HeroPage } from './HeroPage';
import { AdminsPage } from './AdminsPage';
import { ActivityPage } from './ActivityPage';
import { SettingsPage } from './SettingsPage';

export type AdminSection = 'dashboard' | 'products' | 'hero' | 'reviews' | 'looks' | 'admins' | 'activity' | 'settings';
const SECTIONS: AdminSection[] = ['dashboard', 'products', 'hero', 'reviews', 'looks', 'admins', 'activity', 'settings'];

function sectionFromHash(): AdminSection {
  const part = window.location.hash.replace(/^#admin\/?/, '').split('?')[0] as AdminSection;
  return SECTIONS.includes(part) ? part : 'dashboard';
}

export interface AdminContext {
  admin: AdminUser;
  session: Session;
  navigate: (s: AdminSection) => void;
  refreshAdmin: () => Promise<void>;
}

type AuthState =
  | { kind: 'loading' }
  | { kind: 'signed_out'; linkError?: string }
  | { kind: 'verify'; tokenHash: string }
  | { kind: 'recovery'; session: Session }
  | { kind: 'denied'; session: Session; reason: string }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; session: Session; admin: AdminUser };

export default function AdminApp({ onExit }: { onExit: () => void }) {
  return (
    <FeedbackProvider>
      <AdminRoot onExit={onExit} />
    </FeedbackProvider>
  );
}

function AdminRoot({ onExit }: { onExit: () => void }) {
  const [state, setState] = useState<AuthState>({ kind: 'loading' });
  const { toast } = useFeedback();

  const resolve = useCallback(async (session: Session | null) => {
    const intent = getAuthLinkIntent();
    // Reset e-mail opened with the scanner-proof link: wait for the person to press Continue.
    if (intent?.kind === 'verify') return setState({ kind: 'verify', tokenHash: intent.tokenHash });
    // Arrived from a password-reset e-mail: always ask for the new password first.
    if (intent?.kind === 'recovery') {
      if (session) return setState({ kind: 'recovery', session });
      clearAuthLinkIntent();
      return setState({ kind: 'signed_out', linkError: 'This password reset link has expired or was already used. Request a new one.' });
    }
    // A dead link (expired, or already used, often by a mail scanner). Say so even if a session exists.
    if (intent?.kind === 'error') {
      clearAuthLinkIntent();
      window.history.replaceState(null, '', window.location.pathname + window.location.search + '#admin');
      if (!session) return setState({ kind: 'signed_out', linkError: intent.message });
      toast(`${intent.message} You are still signed in. To change your password, open Account.`, 'error');
    }
    if (!session) return setState({ kind: 'signed_out' });    const res = await getCurrentAdmin(session.user.id);
    if (!res.ok) return setState({ kind: 'error', message: res.error });
    if (!res.data) return setState({ kind: 'denied', session, reason: 'This account does not have administrator access.' });
    if (!res.data.isActive) return setState({ kind: 'denied', session, reason: 'Your administrator access has been deactivated. Contact the store owner.' });
    setState({ kind: 'ready', session, admin: res.data });
  }, [toast]);

  useEffect(() => {
    // The old client-side login stored credentials in localStorage; remove them.
    purgeInsecureLegacyKeys();
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) void resolve(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' && session) setState({ kind: 'recovery', session });
      else if (event === 'SIGNED_OUT') {
        clearAuthLinkIntent();
        setState({ kind: 'signed_out' });
      }
      else if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        // Defer: calling Supabase inside this callback can deadlock the auth lock.
        setTimeout(() => active && resolve(session), 0);
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [resolve]);

  if (!isSupabaseConfigured) {
    return (
      <CenteredShell onExit={onExit}>
        <ErrorBanner message={NOT_CONFIGURED_MESSAGE} />
      </CenteredShell>
    );
  }

  switch (state.kind) {
    case 'loading':
      return <Spinner label="Checking session…" />;
    case 'signed_out':
      return <LoginPage onExit={onExit} linkError={state.linkError} />;
    case 'verify':
      return (
        <ConfirmResetPage
          onConfirm={async () => {
            const res = await verifyRecoveryLink(state.tokenHash);
            window.history.replaceState(null, '', window.location.pathname + '#admin');
            if (!res.ok) {
              clearAuthLinkIntent();
              return setState({ kind: 'signed_out', linkError: res.error });
            }
            beginRecovery();
            setState({ kind: 'recovery', session: res.data });
          }}
          onCancel={() => {
            clearAuthLinkIntent();
            window.history.replaceState(null, '', window.location.pathname + '#admin');
            void supabase?.auth.getSession().then(({ data }) => resolve(data.session));
          }}
        />
      );    case 'recovery':
      return (
        <SetNewPasswordPage
          session={state.session}
          onDone={() => {
            clearAuthLinkIntent();
            window.location.hash = 'admin';
            void resolve(state.session);
          }}
          onCancel={() => signOut()}
        />
      );
    case 'error':
      return (
        <CenteredShell onExit={onExit}>
          <ErrorBanner message={state.message} onRetry={() => supabase!.auth.getSession().then(({ data }) => resolve(data.session))} />
          <Button className="mt-4" onClick={() => signOut()}>Sign out</Button>
        </CenteredShell>
      );
    case 'denied':
      return (
        <CenteredShell onExit={onExit}>
          <div className="rounded-lg border border-stone-200 bg-white p-6 text-sm">
            <p className="font-medium text-stone-900">Access denied</p>
            <p className="mt-1 text-stone-600">{state.reason}</p>
            <p className="mt-1 text-stone-500">Signed in as {state.session.user.email}</p>
            <Button className="mt-4" onClick={() => signOut()} icon={<LogOut className="w-4 h-4" />}>Sign out</Button>
          </div>
        </CenteredShell>
      );
    case 'ready':
      return <AdminLayout session={state.session} admin={state.admin} onExit={onExit} refreshAdmin={() => resolve(state.session)} />;
  }
}

function CenteredShell({ children, onExit }: { children: React.ReactNode; onExit: () => void }) {
  return (
    <div className="min-h-screen bg-stone-50 font-sans flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md">
        {children}
        <button type="button" onClick={onExit} className="mt-6 inline-flex items-center gap-1.5 text-sm text-stone-600 hover:text-stone-900 cursor-pointer">
          <ArrowLeft className="w-4 h-4" /> Back to store
        </button>
      </div>
    </div>
  );
}

const NAV: { id: AdminSection; label: string; icon: React.ElementType; ownerOnly?: boolean }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'hero', label: 'Home banner', icon: Images },
  { id: 'reviews', label: 'Reviews', icon: MessageSquare },
  { id: 'looks', label: 'Look requests', icon: Shirt },
  { id: 'admins', label: 'Administrators', icon: Users, ownerOnly: true },
  { id: 'activity', label: 'Activity log', icon: Activity },
  { id: 'settings', label: 'Account', icon: Settings },
];

function AdminLayout({ session, admin, onExit, refreshAdmin }: { session: Session; admin: AdminUser; onExit: () => void; refreshAdmin: () => Promise<void> }) {
  const [section, setSection] = useState<AdminSection>(sectionFromHash);
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    const onHash = () => setSection(sectionFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((s: AdminSection) => {
    window.location.hash = s === 'dashboard' ? 'admin' : `admin/${s}`;
    setSection(s);
    setMobileNav(false);
    window.scrollTo({ top: 0 });
  }, []);

  const isOwner = admin.role === 'owner';
  const visibleNav = NAV.filter((n) => !n.ownerOnly || isOwner);
  const current = section === 'admins' && !isOwner ? 'dashboard' : section;
  const ctx: AdminContext = { admin, session, navigate, refreshAdmin };

  const nav = (
    <nav className="flex flex-col gap-0.5 p-3" aria-label="Admin">
      {visibleNav.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => navigate(id)}
          aria-current={current === id ? 'page' : undefined}
          className={`flex items-center gap-2.5 rounded-md px-3 py-2.5 lg:py-2 text-sm text-left cursor-pointer ${
            current === id ? 'bg-stone-100 font-medium text-stone-900' : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
          }`}
        >
          <Icon className="w-4 h-4" aria-hidden />
          {label}
        </button>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-stone-50 font-sans text-stone-900">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r border-stone-200 bg-white lg:flex">
        <div className="flex h-14 items-center gap-2 border-b border-stone-200 px-5">
          <span className="font-serif text-lg tracking-[0.3em] text-stone-900">EKAM</span>
          <span className="text-xs text-stone-500">Admin</span>
        </div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <div className="border-t border-stone-200 p-3">
          <button type="button" onClick={onExit} className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm text-stone-600 hover:bg-stone-50 cursor-pointer">
            <ArrowLeft className="w-4 h-4" /> View store
          </button>
        </div>
      </aside>

      {/* Mobile nav drawer */}
      {mobileNav && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-stone-900/30" onClick={() => setMobileNav(false)} />
          <div className="absolute inset-y-0 left-0 w-[min(16rem,85vw)] overflow-y-auto bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-stone-200 px-4">
              <span className="font-serif text-lg tracking-[0.3em]">EKAM</span>
              <button type="button" onClick={() => setMobileNav(false)} aria-label="Close menu" className="p-2 -mr-2 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            {nav}
            <div className="border-t border-stone-200 p-3">
              <button type="button" onClick={onExit} className="flex items-center gap-2.5 px-3 py-2 text-sm text-stone-600 cursor-pointer"><ArrowLeft className="w-4 h-4" /> View store</button>
            </div>
          </div>
        </div>
      )}

      <div className="lg:pl-56">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-stone-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button type="button" className="lg:hidden p-2 -ml-2 cursor-pointer" onClick={() => setMobileNav(true)} aria-label="Open menu">
            <Menu className="w-5 h-5" />
          </button>
          <div className="hidden lg:block" />
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="min-w-0 text-right leading-tight">
              <p className="max-w-[120px] truncate text-sm font-medium sm:max-w-[240px]">{admin.displayName || admin.email}</p>
              <p className="text-xs text-stone-500 flex items-center justify-end gap-1">
                <ShieldCheck className="w-3 h-3" aria-hidden /> {admin.role === 'owner' ? 'Owner' : 'Editor'}
              </p>
            </div>
            <Button size="sm" onClick={() => signOut()} icon={<LogOut className="w-4 h-4" />}>
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-6">
          {current === 'dashboard' && <DashboardPage ctx={ctx} />}
          {current === 'products' && <ProductsPage ctx={ctx} />}
          {current === 'hero' && <HeroPage ctx={ctx} />}
          {current === 'reviews' && <ReviewsPage ctx={ctx} />}
          {current === 'looks' && <LooksPage ctx={ctx} />}
          {current === 'admins' && isOwner && <AdminsPage ctx={ctx} />}
          {current === 'activity' && <ActivityPage ctx={ctx} />}
          {current === 'settings' && <SettingsPage ctx={ctx} />}
        </main>
      </div>
    </div>
  );
}
