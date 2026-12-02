import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Radio,
  Mic2,
  LayoutDashboard,
  CalendarDays,
  LogIn,
  LogOut,
  Menu,
  X,
  AlertTriangle,
  Wifi,
  Smartphone,
  Download,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BroadcastRecord, InfraHealth } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  activeBroadcast: BroadcastRecord | null;
  liveListeners: number;
  health: InfraHealth | null;
}

export function Layout({ children, activeBroadcast, liveListeners, health }: LayoutProps) {
  const location = useLocation();
  const { profile, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const playStoreUrl = (import.meta.env.VITE_PLAY_STORE_URL || '').trim();
  const appStoreUrl = (import.meta.env.VITE_APP_STORE_URL || '').trim();

  const isOnAir = activeBroadcast?.status === 'live';

  const navItems = [
    { to: '/', label: 'Listen Live', icon: Radio, show: true },
    { to: '/programmes', label: 'Programmes', icon: CalendarDays, show: true },
    {
      to: '/broadcaster',
      label: 'Broadcaster Studio',
      icon: Mic2,
      show: !profile || profile.role === 'broadcaster' || profile.role === 'admin',
    },
    {
      to: '/admin',
      label: 'Admin Dashboard',
      icon: LayoutDashboard,
      show: !profile || profile.role === 'admin',
    },
  ].filter((item) => item.show);

  const supabaseMissing = health && !health.infrastructure.supabase.configured;

  return (
    <div className="min-h-screen bg-navy-950 text-white flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-navy-900/95 border-b border-white/10 sticky top-0 z-40">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-purple to-brand-blue flex items-center justify-center shadow-lg">
            <Radio className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-bold tracking-wide text-base leading-none">DC LIVE</div>
            <div className="text-[10px] text-sky-300">dclive.in</div>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {isOnAir && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-live/20 border border-brand-live/50 text-brand-live text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-brand-live animate-ping" />
              ON AIR
            </span>
          )}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-lg bg-navy-800 border border-white/10 text-slate-200"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          mobileOpen ? 'fixed inset-0 z-50 flex' : 'hidden'
        } lg:flex lg:w-72 lg:flex-shrink-0 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto flex-col bg-navy-900 border-r border-white/10 p-5 justify-between`}
      >
        <div>
          <div className="flex items-center justify-between mb-6">
            <Link to="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-brand-purple via-brand-blue to-brand-electric flex items-center justify-center shadow-lg purple-glow">
                <Radio className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight">DC LIVE</h1>
                <p className="text-xs text-brand-electric font-medium">DesiCrew Online Radio</p>
              </div>
            </Link>
            <button
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-2 rounded-lg bg-navy-800 text-slate-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Live Status Pill */}
          <div
            className={`mb-6 p-3.5 rounded-xl border ${
              isOnAir
                ? 'bg-brand-live/10 border-brand-live/40 on-air-glow'
                : 'bg-navy-800/70 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isOnAir ? 'bg-brand-live animate-pulse' : 'bg-slate-500'
                  }`}
                />
                <span className="text-xs font-bold tracking-wider uppercase">
                  {isOnAir ? 'ON AIR NOW' : activeBroadcast?.status === 'paused' ? 'PAUSED' : 'OFF AIR'}
                </span>
              </div>
              <span className="text-xs text-slate-300 flex items-center gap-1">
                <Wifi className="w-3.5 h-3.5 text-brand-electric" />
                {liveListeners} listening
              </span>
            </div>
            {activeBroadcast && (
              <p className="mt-2 text-xs text-slate-200 truncate font-medium">
                {activeBroadcast.programmeName}
              </p>
            )}
          </div>

          {/* Navigation */}
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? 'bg-gradient-to-r from-brand-purple to-brand-blue text-white shadow-lg'
                      : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Auth & Tagline */}
        <div className="space-y-4 pt-6 border-t border-white/10">
          {profile ? (
            <div className="p-3 rounded-xl bg-navy-800/80 border border-white/10">
              <div className="text-xs text-slate-400 uppercase font-semibold">{profile.role}</div>
              <div className="text-sm font-semibold truncate">{profile.displayName}</div>
              <div className="text-xs text-slate-400 truncate mb-2">{profile.email}</div>
              <button
                onClick={() => void signOut()}
                className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 border border-white/10 text-sm font-medium transition"
            >
              <LogIn className="w-4 h-4 text-brand-electric" />
              Broadcaster / Admin Login
            </Link>
          )}

          {/* Mobile Store Download Buttons */}
          <div className="p-3 rounded-xl bg-navy-800/60 border border-white/10 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-brand-electric" />
              Mobile Apps
            </div>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setDownloadNotice(null);
                  if (playStoreUrl) {
                    window.open(playStoreUrl, '_blank', 'noopener,noreferrer');
                  } else {
                    setDownloadNotice('Play Store link pending store submission');
                  }
                }}
                className="w-full flex items-center justify-between py-2 px-3 rounded-lg bg-black/60 hover:bg-black/80 border border-white/15 text-white transition"
              >
                <div className="text-left">
                  <div className="text-[9px] uppercase tracking-wider text-slate-400 leading-none">
                    Get it on
                  </div>
                  <div className="text-xs font-bold leading-tight">Google Play</div>
                </div>
                <Download className="w-4 h-4 text-brand-live flex-shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDownloadNotice(null);
                  if (appStoreUrl) {
                    window.open(appStoreUrl, '_blank', 'noopener,noreferrer');
                  } else {
                    setDownloadNotice('App Store link pending store submission');
                  }
                }}
                className="w-full flex items-center justify-between py-2 px-3 rounded-lg bg-black/60 hover:bg-black/80 border border-white/15 text-white transition"
              >
                <div className="text-left">
                  <div className="text-[9px] uppercase tracking-wider text-slate-400 leading-none">
                    Download on the
                  </div>
                  <div className="text-xs font-bold leading-tight">App Store</div>
                </div>
                <Download className="w-4 h-4 text-brand-electric flex-shrink-0" />
              </button>
              {downloadNotice && (
                <div className="text-[11px] text-amber-300 text-center pt-1">
                  {downloadNotice}
                </div>
              )}
            </div>
          </div>

          <p className="text-[11px] text-center text-slate-400 italic">
            "We Care... We Share... &amp; We Are on Air!"
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col">
        {supabaseMissing && (
          <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-2.5 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span>
              <strong>Configuration required:</strong> Supabase backend credentials are not set yet
              (`SUPABASE_URL` &amp; `SUPABASE_SERVICE_ROLE_KEY`). See{' '}
              <code className="bg-black/30 px-1.5 py-0.5 rounded">README.md</code>.
            </span>
          </div>
        )}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</div>
      </main>
    </div>
  );
}
