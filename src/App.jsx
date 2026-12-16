import React, { useState, useEffect, useCallback } from 'react';
import {
  Compass,
  Sparkles,
  History,
  KeyRound,
  Activity,
  Loader2,
  Lock,
  LogOut,
} from 'lucide-react';
import { api, setStudioToken } from './api.js';
import StudioWorkspace from './components/StudioWorkspace.jsx';
import JobHistory from './components/JobHistory.jsx';
import ApiKeyPool from './components/ApiKeyPool.jsx';

export default function App() {
  const [activeTab, setActiveTab] = useState('studio'); // 'studio' | 'history' | 'keys'
  const [authState, setAuthState] = useState({
    loading: true,
    protected: false,
    authenticated: true,
  });
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [bots, setBots] = useState([]);
  const [settings, setSettings] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const auth = await api.getAuthStatus();
      setAuthState({
        loading: false,
        protected: Boolean(auth.protected),
        authenticated: Boolean(auth.authenticated),
      });
      if (!auth.authenticated) return;

      const [botsRes, settingsRes, jobsRes] = await Promise.all([
        api.getBots(),
        api.getSettings(),
        api.getJobs(),
      ]);
      setBots(botsRes.bots || []);
      setSettings(settingsRes);
      setJobs(jobsRes.jobs || []);
    } catch (err) {
      console.error('Failed to initialize studio:', err);
      setAuthState((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await api.login(passwordInput);
      setStudioToken(res.token);
      setPasswordInput('');
      await loadAll();
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setStudioToken('');
    setAuthState((prev) => ({ ...prev, authenticated: false }));
  };

  const refreshJobs = useCallback(async () => {
    try {
      const res = await api.getJobs();
      setJobs(res.jobs || []);
    } catch {
      // ignore transient poll error
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await api.getSettings();
      setSettings(res);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Poll jobs while any bot is running
  const runningCount = jobs.filter((j) => j.status === 'running').length;
  useEffect(() => {
    if (runningCount === 0) return;
    const timer = setInterval(() => {
      refreshJobs();
      refreshSettings();
    }, 2000);
    if (authState.loading) {
    return (
      <div className="min-h-screen bg-[#090B0F] text-[#F1F3F7] arch-grid flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#E2B86B]" />
      </div>
    );
  }

  if (authState.protected && !authState.authenticated) {
    return (
      <div className="min-h-screen bg-[#090B0F] text-[#F1F3F7] arch-grid flex items-center justify-center p-5">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-2xl bg-[#11141C] border border-white/10 p-6 space-y-5 shadow-2xl"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#E2B86B] to-[#B6893E] flex items-center justify-center text-[#0B0D11]">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white">ArchiBot Studio</h1>
              <p className="text-xs text-zinc-400">Enter Studio Password to continue</p>
            </div>
          </div>

          {loginError && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/35 px-3.5 py-2.5 text-xs text-red-300">
              {loginError}
            </div>
          )}

          <input
            type="password"
            autoFocus
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            placeholder="Studio Password"
            className="w-full rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E2B86B]/60"
          />

          <button
            type="submit"
            disabled={loggingIn || !passwordInput}
            className="w-full py-3 rounded-xl bg-[#E2B86B] hover:bg-[#ECC882] disabled:opacity-50 text-[#0B0D11] font-semibold text-sm transition cursor-pointer"
          >
            {loggingIn ? 'Unlocking...' : 'Unlock Studio'}
          </button>
        </form>
      </div>
    );
  }

  return () => clearInterval(timer);
  }, [runningCount, refreshJobs, refreshSettings]);

  const activeKeyCount = (settings?.keys || []).filter((k) => k.enabled).length;

  const handleJobsCreated = (newJobs) => {
    setJobs((prev) => [...newJobs, ...prev]);
  };

  const handleInspectFromHistory = (jobId) => {
    setSelectedJobId(jobId);
    setActiveTab('studio');
  };

  const navItems = [
    { id: 'studio', label: 'Bot Studio', icon: Sparkles },
    {
      id: 'history',
      label: 'Automation Queue',
      icon: History,
      badge: jobs.length > 0 ? jobs.length : null,
    },
    {
      id: 'keys',
      label: 'API Key Pool',
      icon: KeyRound,
      badge: activeKeyCount,
      badgeTone: activeKeyCount > 0 ? 'emerald' : 'amber',
    },
  ];

  if (authState.loading) {
    return (
      <div className="min-h-screen bg-[#090B0F] text-[#F1F3F7] arch-grid flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#E2B86B]" />
      </div>
    );
  }

  if (authState.protected && !authState.authenticated) {
    return (
      <div className="min-h-screen bg-[#090B0F] text-[#F1F3F7] arch-grid flex items-center justify-center p-5">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-2xl bg-[#11141C] border border-white/10 p-6 space-y-5 shadow-2xl"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#E2B86B] to-[#B6893E] flex items-center justify-center text-[#0B0D11]">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white">ArchiBot Studio</h1>
              <p className="text-xs text-zinc-400">Enter Studio Password to continue</p>
            </div>
          </div>

          {loginError && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/35 px-3.5 py-2.5 text-xs text-red-300">
              {loginError}
            </div>
          )}

          <input
            type="password"
            autoFocus
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            placeholder="Studio Password"
            className="w-full rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E2B86B]/60"
          />

          <button
            type="submit"
            disabled={loggingIn || !passwordInput}
            className="w-full py-3 rounded-xl bg-[#E2B86B] hover:bg-[#ECC882] disabled:opacity-50 text-[#0B0D11] font-semibold text-sm transition cursor-pointer"
          >
            {loggingIn ? 'Unlocking...' : 'Unlock Studio'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090B0F] text-[#F1F3F7] arch-grid flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 shrink-0 bg-[#0D1017]/95 backdrop-blur-xl border-b lg:border-b-0 lg:border-r border-white/8 flex flex-col">
        <div className="p-5 flex items-center gap-3 border-b border-white/8">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E2B86B] to-[#B6893E] flex items-center justify-center text-[#0B0D11] shadow-lg shadow-[#E2B86B]/20">
            <Compass className="w-5 h-5 stroke-[2.3]" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white">ArchiBot Studio</h1>
            <p className="text-[11px] font-mono text-zinc-400">House Design AI Bots</p>
          </div>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            if (authState.loading) {
    return (
      <div className="min-h-screen bg-[#090B0F] text-[#F1F3F7] arch-grid flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#E2B86B]" />
      </div>
    );
  }

  if (authState.protected && !authState.authenticated) {
    return (
      <div className="min-h-screen bg-[#090B0F] text-[#F1F3F7] arch-grid flex items-center justify-center p-5">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-2xl bg-[#11141C] border border-white/10 p-6 space-y-5 shadow-2xl"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#E2B86B] to-[#B6893E] flex items-center justify-center text-[#0B0D11]">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white">ArchiBot Studio</h1>
              <p className="text-xs text-zinc-400">Enter Studio Password to continue</p>
            </div>
          </div>

          {loginError && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/35 px-3.5 py-2.5 text-xs text-red-300">
              {loginError}
            </div>
          )}

          <input
            type="password"
            autoFocus
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            placeholder="Studio Password"
            className="w-full rounded-xl bg-[#0A0C11] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E2B86B]/60"
          />

          <button
            type="submit"
            disabled={loggingIn || !passwordInput}
            className="w-full py-3 rounded-xl bg-[#E2B86B] hover:bg-[#ECC882] disabled:opacity-50 text-[#0B0D11] font-semibold text-sm transition cursor-pointer"
          >
            {loggingIn ? 'Unlocking...' : 'Unlock Studio'}
          </button>
        </form>
      </div>
    );
  }

  return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#E2B86B]/14 text-[#F8E2B4] border border-[#E2B86B]/35'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge !== null && item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                      item.badgeTone === 'emerald'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : item.badgeTone === 'amber'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-white/10 text-zinc-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Live Status */}
        <div className="mt-auto p-4 border-t border-white/8 hidden lg:block space-y-2.5">
          <div className="rounded-xl bg-[#090B0F] border border-white/8 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-400 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#E2B86B]" />
                Engine Status
              </span>
              {runningCount > 0 ? (
                <span className="text-amber-300 font-mono inline-flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  {runningCount} active
                </span>
              ) : (
                <span className="text-emerald-400 font-mono">Idle</span>
              )}
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-500">Gemini Keys</span>
              <span className="font-mono text-zinc-300">{activeKeyCount} active</span>
            </div>
          </div>
          {authState.protected && (
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/8 text-xs text-zinc-300 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Lock Studio
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-5 lg:p-8 max-w-[1600px] w-full mx-auto">
        <header className="mb-6 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">
              {activeTab === 'studio' && 'Designer Automation Workspace'}
              {activeTab === 'history' && 'Automation Queue & Project History'}
              {activeTab === 'keys' && 'Multi-Gemini API Key Pool'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {activeTab === 'studio' &&
                'Upload a raw client house image and dispatch specialized AI bots automatically.'}
              {activeTab === 'history' &&
                'Browse, compare, and download all completed modern renders, floor plans, and staged rooms.'}
              {activeTab === 'keys' &&
                'Manage multiple Gemini API keys with per-bot routing and automatic failover.'}
            </p>
          </div>
        </header>

        {activeTab === 'studio' && (
          <StudioWorkspace
            bots={bots}
            jobs={jobs}
            activeKeyCount={activeKeyCount}
            selectedJobId={selectedJobId}
            onSelectJob={setSelectedJobId}
            onJobsCreated={handleJobsCreated}
            onOpenSettings={() => setActiveTab('keys')}
          />
        )}

        {activeTab === 'history' && (
          <JobHistory
            jobs={jobs}
            bots={bots}
            onInspectJob={handleInspectFromHistory}
            onRefreshJobs={refreshJobs}
          />
        )}

        {activeTab === 'keys' && (
          <ApiKeyPool
            settings={settings}
            bots={bots}
            onSettingsChanged={refreshSettings}
          />
        )}
      </main>
    </div>
  );
}
