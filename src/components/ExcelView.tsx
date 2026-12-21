import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, PhoneCall, Search } from 'lucide-react';
import {
  formatDateLabel,
  formatMonthLabel,
  formatPhoneHref,
  getCurrentMonthKey,
} from '../lib/constants';
import { downloadLogsAsExcel } from '../lib/excel';
import type { CallLog } from '../types';

interface ExcelViewProps {
  logs: CallLog[];
  canManageStatus: boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function ExcelView({ logs, canManageStatus, onNotify }: ExcelViewProps) {
  const currentMonth = getCurrentMonthKey();
  const [scope, setScope] = useState<'monthly' | 'overall'>('monthly');
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [search, setSearch] = useState('');

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonth]);
    logs.forEach((l) => {
      if (l.monthKey) set.add(l.monthKey);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [logs, currentMonth]);

  const scopedLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (scope === 'monthly' && l.monthKey !== selectedMonth) return false;
      if (q) {
        const hay = [
          l.ticketNumber,
          l.employeeId,
          l.employeeName,
          l.phone,
          l.department,
          l.location,
          l.issueType,
          l.comment,
          l.status,
          l.resolutionNote,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, scope, selectedMonth, search]);

  const summary = useMemo(() => {
    const resolved = scopedLogs.filter((l) => l.status === 'Resolved').length;
    const notResolved = scopedLogs.filter((l) => l.status === 'Not Resolved').length;
    const pending = scopedLogs.filter((l) => l.status === 'Pending').length;
    return { total: scopedLogs.length, resolved, notResolved, pending };
  }, [scopedLogs]);

  const handleDownloadMonthly = () => {
    const monthRows = logs.filter((l) => l.monthKey === selectedMonth);
    downloadLogsAsExcel(monthRows, { scope: 'monthly', monthKey: selectedMonth });
    onNotify('success', `Downloaded ${formatMonthLabel(selectedMonth)} Excel sheet (${monthRows.length} rows).`);
  };

  const handleDownloadOverall = () => {
    downloadLogsAsExcel(logs, { scope: 'overall' });
    onNotify('success', `Downloaded Overall Excel sheet (${logs.length} rows).`);
  };

  const formatTime = (log: CallLog) => {
    if (!log.createdAt || typeof log.createdAt.toDate !== 'function') return '';
    return log.createdAt.toDate().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  return (
    <div className="space-y-5">
      {/* Control Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-lg font-display font-bold text-slate-900">
                Excel Sheet View
              </h1>
              <p className="text-xs text-slate-500">
                {scope === 'monthly' ? formatMonthLabel(selectedMonth) : 'Overall (All Time)'}
                {' · '}
                <span className="font-mono tabular-nums">{summary.total}</span> rows
                {canManageStatus && (
                  <>
                    {' · '}
                    <span className="font-mono tabular-nums text-emerald-700">{summary.resolved}</span> resolved
                    {' · '}
                    <span className="font-mono tabular-nums text-red-700">{summary.notResolved}</span> not resolved
                    {' · '}
                    <span className="font-mono tabular-nums text-amber-700">{summary.pending}</span> pending
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadMonthly}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download {formatMonthLabel(selectedMonth)} (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleDownloadOverall}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download Overall (.xlsx)
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setScope('monthly')}
              className={`px-3.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'monthly' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly View
            </button>
            <button
              type="button"
              onClick={() => setScope('overall')}
              className={`px-3.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'overall' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Overall View
            </button>
          </div>

          {scope === 'monthly' && (
            <select
              aria-label="Select month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-2 min-h-[40px] bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-900"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          )}

          <div className="relative flex-1 max-w-md sm:ml-auto">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter spreadsheet rows..."
              className="w-full pl-9 pr-3 py-2 min-h-[40px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Spreadsheet Grid */}
      <div className="bg-white border border-slate-300 rounded-xl overflow-hidden">
        <div className="overflow-x-auto sheet-scroll max-h-[68vh]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700 font-semibold">
              <tr>
                <th className="border-b border-r border-slate-300 px-3 py-2 text-center w-10 bg-slate-200/70">#</th>
                <th className="border-b border-r border-slate-300 px-3 py-2 whitespace-nowrap">Ticket No</th>
                <th className="border-b border-r border-slate-300 px-3 py-2 whitespace-nowrap">Date</th>
                <th className="border-b border-r border-slate-300 px-3 py-2 whitespace-nowrap">Time</th>
                <th className="border-b border-r border-slate-300 px-3 py-2 whitespace-nowrap">Emp ID</th>
                <th className="border-b border-r border-slate-300 px-3 py-2 whitespace-nowrap">Employee Name</th>
                <th className="border-b border-r border-slate-300 px-3 py-2 whitespace-nowrap">Phone</th>
                <th className="border-b border-r border-slate-300 px-3 py-2 whitespace-nowrap">Department</th>
                <th className="border-b border-r border-slate-300 px-3 py-2 whitespace-nowrap">Location</th>
                <th className="border-b border-r border-slate-300 px-3 py-2 whitespace-nowrap">Issue Type</th>
                <th className="border-b border-r border-slate-300 px-3 py-2 min-w-[220px]">Comment</th>
                <th className="border-b border-r border-slate-300 px-3 py-2 whitespace-nowrap">Status</th>
                <th className="border-b border-r border-slate-300 px-3 py-2 min-w-[180px]">Resolution Note</th>
                <th className="border-b border-slate-300 px-3 py-2 whitespace-nowrap">Handled By</th>
              </tr>
            </thead>
            <tbody className="font-sans">
              {scopedLogs.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-4 py-12 text-center text-slate-500 text-sm">
                    No call log records found for {scope === 'monthly' ? formatMonthLabel(selectedMonth) : 'all time'}.
                  </td>
                </tr>
              ) : (
                scopedLogs.map((log, idx) => (
                  <tr key={log.ticketNumber} className="hover:bg-blue-50/40">
                    <td className="border-b border-r border-slate-200 px-2 py-2 text-center font-mono tabular-nums text-slate-500 bg-slate-50">
                      {idx + 1}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-2 font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                      {log.ticketNumber}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-2 font-mono whitespace-nowrap tabular-nums text-slate-700">
                      {formatDateLabel(log.dateKey)}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-2 font-mono whitespace-nowrap tabular-nums text-slate-600">
                      {formatTime(log)}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-2 font-mono whitespace-nowrap text-slate-800">
                      {log.employeeId}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap text-slate-900">
                      {log.employeeName}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-2 font-mono whitespace-nowrap">
                      <a
                        href={formatPhoneHref(log.phone)}
                        className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                      >
                        <PhoneCall className="w-3 h-3" />
                        {log.phone}
                      </a>
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap text-slate-700">
                      {log.department}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap text-slate-700">
                      {log.location}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap text-slate-800">
                      {log.issueType}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-2 text-slate-700">
                      {log.comment}
                    </td>
                    <td
                      className={`border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap font-semibold ${
                        !canManageStatus
                          ? 'text-slate-700'
                          : log.status === 'Resolved'
                          ? 'text-emerald-700 bg-emerald-50/40'
                          : log.status === 'Not Resolved'
                          ? 'text-red-700 bg-red-50/40'
                          : 'text-amber-700 bg-amber-50/40'
                      }`}
                    >
                      {canManageStatus
                        ? log.status
                        : log.status === 'Pending'
                        ? 'Open'
                        : log.status === 'Resolved'
                        ? 'Closed'
                        : 'Follow-up'}
                    </td>
                    <td className="border-b border-r border-slate-200 px-3 py-2 text-slate-600">
                      {log.resolutionNote || ''}
                    </td>
                    <td className="border-b border-slate-200 px-3 py-2 whitespace-nowrap text-slate-600">
                      {log.resolvedByName || ''}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
