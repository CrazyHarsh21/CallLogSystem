import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  FileSpreadsheet,
  PhoneCall,
  Plus,
} from 'lucide-react';
import {
  formatDateLabel,
  formatMonthLabel,
  formatPhoneHref,
  getCurrentMonthKey,
  getTodayDateKey,
} from '../lib/constants';
import { updateCallLogStatus } from '../lib/dbService';
import { parseFriendlyError } from '../lib/firebase';
import type { CallLog, SupportSettings, TicketStatus } from '../types';

interface DashboardViewProps {
  logs: CallLog[];
  loading: boolean;
  canSeeAllLogs: boolean;
  canManageStatus: boolean;
  actorUid: string;
  actorName: string;
  supportSettings: SupportSettings;
  onLogCall: () => void;
  onOpenTickets: (opts?: { dateFilter?: string; statusFilter?: 'All' | TicketStatus }) => void;
  onOpenExcel: () => void;
  onExportMonthly: (monthKey: string) => void;
  onExportOverall: () => void;
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function DashboardView({
  logs,
  loading,
  canSeeAllLogs,
  canManageStatus,
  actorUid,
  actorName,
  supportSettings,
  onLogCall,
  onOpenTickets,
  onOpenExcel,
  onExportMonthly,
  onExportOverall,
  onRefresh,
  onNotify,
}: DashboardViewProps) {
  const todayKey = getTodayDateKey();
  const currentMonthKey = getCurrentMonthKey();
  const [selectedDay, setSelectedDay] = useState(todayKey);
  const [dailyTab, setDailyTab] = useState<'Pending' | 'Resolved' | 'Not Resolved'>('Pending');
  const [busyId, setBusyId] = useState<string | null>(null);

  const dayLogs = useMemo(
    () => logs.filter((l) => l.dateKey === selectedDay),
    [logs, selectedDay]
  );

  const stats = useMemo(() => {
    const resolved = dayLogs.filter((l) => l.status === 'Resolved').length;
    const notResolved = dayLogs.filter((l) => l.status === 'Not Resolved').length;
    const pending = dayLogs.filter((l) => l.status === 'Pending').length;
    return {
      total: dayLogs.length,
      resolved,
      notResolved,
      pending,
    };
  }, [dayLogs]);

  const monthCount = useMemo(
    () => logs.filter((l) => l.monthKey === currentMonthKey).length,
    [logs, currentMonthKey]
  );

  const chartData = useMemo(() => {
    const days: {
      dateKey: string;
      label: string;
      Total: number;
      Resolved: number;
      'Not Resolved': number;
      Pending: number;
    }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      const subset = logs.filter((l) => l.dateKey === key);
      days.push({
        dateKey: key,
        label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        Total: subset.length,
        Resolved: subset.filter((l) => l.status === 'Resolved').length,
        'Not Resolved': subset.filter((l) => l.status === 'Not Resolved').length,
        Pending: subset.filter((l) => l.status === 'Pending').length,
      });
    }
    return days;
  }, [logs]);

  const dailyCategoryLogs = useMemo(
    () => dayLogs.filter((l) => l.status === dailyTab),
    [dayLogs, dailyTab]
  );

  const handleQuickMark = async (ticketNumber: string, status: TicketStatus) => {
    setBusyId(ticketNumber);
    try {
      await updateCallLogStatus(ticketNumber, status, '', actorUid, actorName);
      onNotify('success', `Ticket ${ticketNumber} marked as ${status}.`);
      onRefresh();
    } catch (err) {
      onNotify('error', parseFriendlyError(err));
    } finally {
      setBusyId(null);
    }
  };

  // --- Regular Employee View (NO Resolve / Not Resolve controls, tabs, or categories) ---
  if (!canManageStatus) {
    const latestTicket = logs[0] || null;
    const recentLogs = logs.slice(0, 8);

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
              My IT Support Calls
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Log a new complaint or track your submitted tickets.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={formatPhoneHref(supportSettings.supportPhone)}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4 text-blue-700" />
              Call IT Support
            </a>
            <button
              type="button"
              onClick={onLogCall}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Log Call
            </button>
          </div>
        </div>

        {/* Simple employee stats (no Resolve / Not Resolve categories) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Total My Calls</div>
            <div className="text-3xl font-display font-bold font-mono tabular-nums text-slate-900 mt-2">
              {loading ? '—' : logs.length}
            </div>
            <div className="text-xs text-slate-500 mt-1">All submitted tickets</div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">This Month</div>
            <div className="text-3xl font-display font-bold font-mono tabular-nums text-slate-900 mt-2">
              {loading ? '—' : monthCount}
            </div>
            <div className="text-xs text-slate-500 mt-1">{formatMonthLabel(currentMonthKey)}</div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Latest Ticket</div>
            <div className="text-2xl font-display font-bold font-mono tabular-nums text-blue-700 mt-2">
              {loading ? '—' : latestTicket ? latestTicket.ticketNumber : 'None'}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {latestTicket ? formatDateLabel(latestTicket.dateKey) : 'No tickets logged yet'}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3">
            <h2 className="text-base font-display font-semibold text-slate-900">
              Recent Submitted Tickets
            </h2>
            <button
              type="button"
              onClick={() => onOpenTickets({})}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-600">You have not logged any IT support calls yet.</p>
              <button
                type="button"
                onClick={onLogCall}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Log Your First Call
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentLogs.map((log) => (
                <div key={log.ticketNumber} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-slate-900">{log.ticketNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateLabel(log.dateKey)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700">{log.issueType}</span>
                    </div>
                    <p className="text-sm text-slate-700 mt-1 truncate">{log.comment}</p>
                  </div>
                  <div className="text-xs font-medium text-slate-600 shrink-0 whitespace-nowrap">
                    {log.status === 'Pending' ? 'Open' : log.status === 'Resolved' ? 'Closed' : 'Follow-up'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- Admin & Sub-Admin (IT Support) Dashboard ---
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Daily IT Call Summary
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {formatDateLabel(selectedDay)} <span aria-hidden="true">·</span>{' '}
            <span className="font-mono tabular-nums">{monthCount}</span> calls in {formatMonthLabel(currentMonthKey)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Select date"
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value || todayKey)}
            className="px-3 py-2 min-h-[40px] bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-800"
          />
          <button
            type="button"
            onClick={onLogCall}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Log Call
          </button>
        </div>
      </div>

      {/* 4-column flat stat strip (Admin & Sub-Admin only) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 divide-x divide-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => onOpenTickets({ dateFilter: selectedDay, statusFilter: 'All' })}
          className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500">Total Calls</div>
          <div className="text-3xl font-display font-bold font-mono tabular-nums text-slate-900 mt-2">
            {loading ? '—' : stats.total}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {selectedDay === todayKey ? 'Logged today' : formatDateLabel(selectedDay)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenTickets({ dateFilter: selectedDay, statusFilter: 'Pending' })}
          className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-amber-700">Pending</div>
          <div className="text-3xl font-display font-bold font-mono tabular-nums text-amber-700 mt-2">
            {loading ? '—' : stats.pending}
          </div>
          <div className="text-xs text-slate-500 mt-1">Awaiting action</div>
        </button>

        <button
          type="button"
          onClick={() => onOpenTickets({ dateFilter: selectedDay, statusFilter: 'Resolved' })}
          className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-emerald-700">Resolved</div>
          <div className="text-3xl font-display font-bold font-mono tabular-nums text-emerald-700 mt-2">
            {loading ? '—' : stats.resolved}
          </div>
          <div className="text-xs text-slate-500 mt-1">Closed tickets</div>
        </button>

        <button
          type="button"
          onClick={() => onOpenTickets({ dateFilter: selectedDay, statusFilter: 'Not Resolved' })}
          className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-red-700">Not Resolved</div>
          <div className="text-3xl font-display font-bold font-mono tabular-nums text-red-700 mt-2">
            {loading ? '—' : stats.notResolved}
          </div>
          <div className="text-xs text-slate-500 mt-1">Follow-up needed</div>
        </button>
      </div>

      {/* Main split: Daily Resolve / Not Resolve Queue + 7-Day Volume & Quick Export */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-display font-semibold text-slate-900">
              Daily Categories
            </h2>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['Pending', 'Resolved', 'Not Resolved'] as const).map((tab) => {
                const count =
                  tab === 'Pending'
                    ? stats.pending
                    : tab === 'Resolved'
                    ? stats.resolved
                    : stats.notResolved;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setDailyTab(tab)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      dailyTab === tab
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab} <span className="font-mono tabular-nums text-slate-400 ml-1">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {dailyCategoryLogs.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-600">
                No {dailyTab.toLowerCase()} calls for {formatDateLabel(selectedDay)}.
              </p>
              {canSeeAllLogs && (
                <button
                  type="button"
                  onClick={onLogCall}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  Log a new call <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {dailyCategoryLogs.slice(0, 12).map((log) => (
                <div key={log.ticketNumber} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-slate-900">{log.ticketNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-800">{log.employeeName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{log.department}</span>
                      <span aria-hidden="true">·</span>
                      <span>{log.location}</span>
                    </div>
                    <div className="text-sm text-slate-700 mt-1 truncate">
                      <span className="font-medium text-slate-900">{log.issueType}:</span> {log.comment}
                    </div>
                    <div className="mt-1">
                      <a
                        href={formatPhoneHref(log.phone)}
                        className="inline-flex items-center gap-1 text-xs font-mono text-blue-700 hover:text-blue-900"
                      >
                        <PhoneCall className="w-3 h-3" />
                        {log.phone}
                      </a>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {log.status !== 'Resolved' && (
                      <button
                        type="button"
                        disabled={busyId === log.ticketNumber}
                        onClick={() => handleQuickMark(log.ticketNumber, 'Resolved')}
                        className="px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-md border border-emerald-200 text-emerald-700 hover:bg-emerald-50 cursor-pointer whitespace-nowrap"
                      >
                        Resolve
                      </button>
                    )}
                    {log.status !== 'Not Resolved' && (
                      <button
                        type="button"
                        disabled={busyId === log.ticketNumber}
                        onClick={() => handleQuickMark(log.ticketNumber, 'Not Resolved')}
                        className="px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-md border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer whitespace-nowrap"
                      >
                        Not Resolve
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={() => onOpenTickets({ dateFilter: selectedDay, statusFilter: dailyTab })}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              View all in Call Logs <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="xl:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-display font-semibold text-slate-900">
                Last 7 Days
              </h2>
              <span className="text-xs text-slate-500">Ticket volume</span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="Resolved" stackId="a" fill="#15803D" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Not Resolved" stackId="a" fill="#B91C1C" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Pending" stackId="a" fill="#D97706" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900">
                Excel Reports &amp; Helpline
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Download monthly or complete call log sheets in Excel (<span className="font-mono">.xlsx</span>) format.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onExportMonthly(currentMonthKey)}
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[42px] bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Monthly Excel
              </button>
              <button
                type="button"
                onClick={onExportOverall}
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[42px] border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Overall Excel
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onOpenExcel}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                Open Excel View
              </button>
              <a
                href={formatPhoneHref(supportSettings.supportPhone)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 hover:text-blue-700"
              >
                <PhoneCall className="w-3.5 h-3.5 text-blue-700" />
                Call {supportSettings.supportName}: <span className="font-mono">{supportSettings.supportPhone}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
