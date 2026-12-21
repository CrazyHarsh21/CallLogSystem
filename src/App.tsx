import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  ArrowLeft,
  FileSpreadsheet,
  LayoutDashboard,
  ListChecks,
  Loader2,
  LogOut,
  PhoneCall,
  PlusCircle,
  Shield,
  UserCircle2,
} from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExcelView } from './components/ExcelView';
import { LogCallView } from './components/LogCallView';
import { LoginView } from './components/LoginView';
import { ProfileView } from './components/ProfileView';
import { TicketListView } from './components/TicketListView';
import { ToastContainer, type ToastMessage } from './components/Toast';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  DEFAULT_DEPARTMENTS,
  DEFAULT_ISSUE_TYPES,
  DEFAULT_LOCATIONS,
  DEFAULT_SUPPORT_SETTINGS,
  formatPhoneHref,
} from './lib/constants';
import {
  fetchMasterOptions,
  fetchScopedCallLogs,
  fetchSupportSettings,
  fetchUserProfile,
  fetchUserRole,
} from './lib/dbService';
import { downloadLogsAsExcel } from './lib/excel';
import { auth, parseFriendlyError } from './lib/firebase';
import type {
  AppTab,
  CallLog,
  MasterOption,
  RoleType,
  SupportSettings,
  TicketStatus,
  UserProfile,
  UserRole,
} from './types';

function normalizePath(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned || '/';
}

function CallLogApp() {
  const [pathname, setPathname] = useState<string>(() => normalizePath(window.location.pathname));
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [userRoleDoc, setUserRoleDoc] = useState<UserRole | null>(null);
  const [loadingSession, setLoadingSession] = useState(false);

  const [departmentDocs, setDepartmentDocs] = useState<MasterOption[]>([]);
  const [locationDocs, setLocationDocs] = useState<MasterOption[]>([]);
  const [issueDocs, setIssueDocs] = useState<MasterOption[]>([]);
  const [supportSettings, setSupportSettings] = useState<SupportSettings>(DEFAULT_SUPPORT_SETTINGS);

  const [logs, setLogs] = useState<CallLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [ticketInitialSearch, setTicketInitialSearch] = useState('');
  const [ticketInitialDate, setTicketInitialDate] = useState('');
  const [ticketInitialStatus, setTicketInitialStatus] = useState<'All' | TicketStatus>('All');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const navigate = useCallback((to: string) => {
    const next = normalizePath(to);
    if (normalizePath(window.location.pathname) !== next) {
      window.history.pushState({}, '', next);
    }
    setPathname(next);
  }, []);

  useEffect(() => {
    const onPop = () => setPathname(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const isAdminPortalRoute = pathname.toLowerCase() === '/adminportal';

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        setProfile(null);
        setUserRoleDoc(null);
        setLogs([]);
      }
    });
    return unsubscribe;
  }, []);

  const role: RoleType = useMemo(() => {
    if (!user) return 'user';
    if (user.emailVerified && user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
      return 'admin';
    }
    return userRoleDoc?.role || 'user';
  }, [user, userRoleDoc]);

  const isAdmin = role === 'admin';
  const canSeeAllLogs =
    isAdmin || (role === 'sub_admin' && Boolean(userRoleDoc?.canViewAllLogs));
  const canManageStatus = canSeeAllLogs;

  const loadMasterData = useCallback(async () => {
    try {
      const [depts, locs, issues, support] = await Promise.all([
        fetchMasterOptions('departments'),
        fetchMasterOptions('locations'),
        fetchMasterOptions('issueTypes'),
        fetchSupportSettings(),
      ]);
      setDepartmentDocs(depts);
      setLocationDocs(locs);
      setIssueDocs(issues);
      setSupportSettings(support);
    } catch (err) {
      console.error('Master data load error:', err);
    }
  }, []);

  const loadSession = useCallback(async (fbUser: User) => {
    setLoadingSession(true);
    try {
      const [prof, roleDoc] = await Promise.all([
        fetchUserProfile(fbUser.uid),
        fetchUserRole(fbUser.uid),
      ]);
      setProfile(prof);
      setUserRoleDoc(roleDoc);
      await loadMasterData();
    } catch (err) {
      notify('error', parseFriendlyError(err));
    } finally {
      setLoadingSession(false);
    }
  }, [loadMasterData, notify]);

  useEffect(() => {
    if (authReady && user) {
      loadSession(user);
    }
  }, [authReady, user, loadSession]);

  const loadLogs = useCallback(async () => {
    if (!user || !profile) return;
    setLogsLoading(true);
    try {
      const data = await fetchScopedCallLogs(canSeeAllLogs, user.uid);
      setLogs(data);
    } catch (err) {
      notify('error', parseFriendlyError(err));
    } finally {
      setLogsLoading(false);
    }
  }, [user, profile, canSeeAllLogs, notify]);

  useEffect(() => {
    if (authReady && user && profile) {
      loadLogs();
    }
  }, [authReady, user, profile, canSeeAllLogs, loadLogs]);

  const departments = useMemo(
    () => (departmentDocs.length > 0 ? departmentDocs.map((d) => d.name) : DEFAULT_DEPARTMENTS),
    [departmentDocs]
  );
  const locations = useMemo(
    () => (locationDocs.length > 0 ? locationDocs.map((l) => l.name) : DEFAULT_LOCATIONS),
    [locationDocs]
  );
  const issueTypes = useMemo(
    () => (issueDocs.length > 0 ? issueDocs.map((i) => i.name) : DEFAULT_ISSUE_TYPES),
    [issueDocs]
  );

  const handleExportMonthly = useCallback(
    (monthKey: string) => {
      const subset = logs.filter((l) => l.monthKey === monthKey);
      downloadLogsAsExcel(subset, { scope: 'monthly', monthKey });
      notify('success', `Monthly Excel downloaded (${subset.length} rows).`);
    },
    [logs, notify]
  );

  const handleExportOverall = useCallback(() => {
    downloadLogsAsExcel(logs, { scope: 'overall' });
    notify('success', `Overall Excel downloaded (${logs.length} rows).`);
  }, [logs, notify]);

  const openTicketsWithFilters = (opts?: {
    search?: string;
    dateFilter?: string;
    statusFilter?: 'All' | TicketStatus;
  }) => {
    setTicketInitialSearch(opts?.search || '');
    setTicketInitialDate(opts?.dateFilter || '');
    setTicketInitialStatus(opts?.statusFilter || 'All');
    setActiveTab('tickets');
    if (isAdminPortalRoute) {
      navigate('/');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginView
          isAdminPortal={isAdminPortalRoute}
          departments={departments}
          locations={locations}
          onNavigate={navigate}
          onProfileCreated={(saved) => setProfile(saved)}
          onNotify={notify}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (loadingSession) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex flex-col items-center justify-center gap-3 text-sm text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
        Loading Roop Polymers Call Log System...
      </div>
    );
  }

  // Dedicated /adminportal webpage
  if (isAdminPortalRoute) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex flex-col">
        <header className="sticky top-0 z-30 bg-slate-900 text-white px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display font-bold text-base whitespace-nowrap shrink-0">
              Roop Polymers
            </span>
            <span className="text-slate-500 hidden sm:inline">/</span>
            <span className="text-xs sm:text-sm font-medium text-slate-300 truncate">
              Admin Portal
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Call Logs
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {isAdmin ? (
            <AdminPanelView
              departmentDocs={departmentDocs}
              locationDocs={locationDocs}
              issueDocs={issueDocs}
              departments={departments}
              locations={locations}
              supportSettings={supportSettings}
              onMasterChanged={loadMasterData}
              onNotify={notify}
            />
          ) : role === 'sub_admin' ? (
            <div className="max-w-lg mx-auto mt-12 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
              <div className="mx-auto w-11 h-11 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                <Shield className="w-5 h-5" />
              </div>
              <h1 className="text-xl font-display font-bold text-slate-900">
                Sub-Admin (IT Support) Account
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Signed in as <span className="font-mono text-slate-800">{profile?.employeeId || 'Sub-Admin'}</span>.
                {userRoleDoc?.canViewAllLogs
                  ? ' You have access to view all call logs and use Resolve / Not Resolve on the main Call Logs page.'
                  : ' Your call log viewing access is currently paused by the Admin.'}
              </p>
              <p className="text-xs text-slate-500">
                Only the main Administrator can add, edit, or remove Sub-Admins.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('tickets');
                  navigate('/');
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Open Call Logs
              </button>
            </div>
          ) : (
            <div className="max-w-lg mx-auto mt-12 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
              <div className="mx-auto w-11 h-11 rounded-lg bg-red-50 text-red-700 flex items-center justify-center">
                <Shield className="w-5 h-5" />
              </div>
              <h1 className="text-xl font-display font-bold text-slate-900">
                Admin Access Required
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                The <span className="font-mono">/adminportal</span> page is restricted to Roop Polymers Administrators. You are currently signed in as{' '}
                <span className="font-mono text-slate-800">{profile?.employeeId || 'Employee'}</span>.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Go to My Call Logs
                </button>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="px-4 py-2.5 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Switch Account
                </button>
              </div>
            </div>
          )}
        </main>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  if (!profile) {
    return (
      <>
        <ProfileView
          uid={user.uid}
          email={user.email || ''}
          displayName={user.displayName || ''}
          role={role}
          profile={null}
          departments={departments}
          locations={locations}
          supportSettings={supportSettings}
          isOnboarding
          onSaved={(saved) => setProfile(saved)}
          onNotify={notify}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const navItems: { id: AppTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'log', label: 'Log Call', icon: PlusCircle },
    { id: 'tickets', label: canSeeAllLogs ? 'Call Logs' : 'My Tickets', icon: ListChecks },
    { id: 'excel', label: 'Excel View', icon: FileSpreadsheet },
    { id: 'profile', label: 'Profile', icon: UserCircle2 },
  ];

  const roleText =
    role === 'admin'
      ? 'Administrator'
      : role === 'sub_admin'
      ? userRoleDoc?.canViewAllLogs
        ? 'IT Support (Sub-Admin)'
        : 'Sub-Admin (Paused)'
      : 'Employee';

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-slate-900 text-slate-100 sticky top-0 h-screen">
        <div className="px-6 py-6 border-b border-slate-800">
          <div className="text-lg font-display font-bold tracking-tight text-white whitespace-nowrap">
            Roop Polymers
          </div>
          <div className="text-xs text-slate-400 mt-0.5">IT Call Log System</div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'tickets') {
                    setTicketInitialSearch('');
                    setTicketInitialDate('');
                    setTicketInitialStatus('All');
                  }
                  setActiveTab(item.id);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}

          {isAdmin && (
            <div className="pt-3 mt-3 border-t border-slate-800">
              <a
                href="/adminportal"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/adminportal');
                }}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-blue-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
              >
                <Shield className="w-4 h-4 shrink-0" />
                Admin Portal
              </a>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="text-xs">
            <div className="font-semibold text-white truncate">{profile.name}</div>
            <div className="text-slate-400 font-mono truncate">{profile.employeeId} · {roleText}</div>
          </div>

          <a
            href={formatPhoneHref(supportSettings.supportPhone)}
            className="w-full flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-medium text-blue-300 transition-colors"
          >
            <PhoneCall className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Call {supportSettings.supportName}</span>
          </a>

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Single-Row Top Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="lg:hidden font-display font-bold text-slate-900 text-base whitespace-nowrap shrink-0">
              Roop Polymers
            </span>
            <span className="hidden lg:inline text-sm font-medium text-slate-600 whitespace-nowrap">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href={formatPhoneHref(supportSettings.supportPhone)}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              <PhoneCall className="w-3.5 h-3.5 text-blue-700" />
              <span className="font-mono">{supportSettings.supportPhone}</span>
            </a>

            {isAdmin && (
              <a
                href="/adminportal"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/adminportal');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Shield className="w-3.5 h-3.5 text-blue-700" />
                <span className="hidden sm:inline">Admin Portal</span>
                <span className="sm:hidden">Admin</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => signOut(auth)}
              className="lg:hidden p-2 text-slate-500 hover:text-red-700"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('log')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Log Call
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              logs={logs}
              loading={logsLoading}
              canSeeAllLogs={canSeeAllLogs}
              canManageStatus={canManageStatus}
              actorUid={user.uid}
              actorName={profile.name}
              supportSettings={supportSettings}
              onLogCall={() => setActiveTab('log')}
              onOpenTickets={(opts) => openTicketsWithFilters(opts)}
              onOpenExcel={() => setActiveTab('excel')}
              onExportMonthly={handleExportMonthly}
              onExportOverall={handleExportOverall}
              onRefresh={loadLogs}
              onNotify={notify}
            />
          )}

          {activeTab === 'log' && (
            <LogCallView
              profile={profile}
              departments={departments}
              locations={locations}
              issueTypes={issueTypes}
              supportSettings={supportSettings}
              canSeeAllLogs={canSeeAllLogs}
              onCreated={() => loadLogs()}
              onExportMonthly={handleExportMonthly}
              onExportOverall={handleExportOverall}
              onViewTickets={(ticketNo) => openTicketsWithFilters({ search: ticketNo })}
              onNotify={notify}
            />
          )}

          {activeTab === 'tickets' && (
            <TicketListView
              key={`${ticketInitialSearch}-${ticketInitialDate}-${ticketInitialStatus}`}
              logs={logs}
              loading={logsLoading}
              isAdmin={isAdmin}
              canManageStatus={canManageStatus}
              actorUid={user.uid}
              actorName={profile.name}
              departments={departments}
              locations={locations}
              issueTypes={issueTypes}
              initialSearch={ticketInitialSearch}
              initialDateFilter={ticketInitialDate}
              initialStatusFilter={ticketInitialStatus}
              onRefresh={loadLogs}
              onNotify={notify}
            />
          )}

          {activeTab === 'excel' && (
            <ExcelView
              logs={logs}
              canManageStatus={canManageStatus}
              onNotify={notify}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              uid={user.uid}
              email={user.email || ''}
              displayName={user.displayName || ''}
              role={role}
              profile={profile}
              departments={departments}
              locations={locations}
              supportSettings={supportSettings}
              onSaved={(saved) => setProfile(saved)}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Slim Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white border-t border-slate-200 grid grid-cols-5"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full px-1">
                {item.label.replace(' View', '').replace('My ', '')}
              </span>
            </button>
          );
        })}
      </nav>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CallLogApp />
    </ErrorBoundary>
  );
}
