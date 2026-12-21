import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Loader2,
  PhoneCall,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  formatDateLabel,
  formatPhoneHref,
  getTodayDateKey,
} from '../lib/constants';
import {
  adminEditCallLog,
  deleteCallLog,
  updateCallLogStatus,
  validateCallLogInput,
} from '../lib/dbService';
import { parseFriendlyError } from '../lib/firebase';
import type { CallLog, TicketStatus } from '../types';

interface TicketListViewProps {
  logs: CallLog[];
  loading: boolean;
  isAdmin: boolean;
  canManageStatus: boolean;
  actorUid: string;
  actorName: string;
  departments: string[];
  locations: string[];
  issueTypes: string[];
  initialSearch?: string;
  initialDateFilter?: string;
  initialStatusFilter?: 'All' | TicketStatus;
  onRefresh: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

function StatusLabel({ status, canManageStatus }: { status: TicketStatus; canManageStatus: boolean }) {
  if (!canManageStatus) {
    const label = status === 'Pending' ? 'Open' : status === 'Resolved' ? 'Closed' : 'Follow-up';
    return (
      <span className="inline-flex items-center text-xs font-medium text-slate-700 whitespace-nowrap">
        {label}
      </span>
    );
  }
  if (status === 'Resolved') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Resolved
      </span>
    );
  }
  if (status === 'Not Resolved') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0" />
        Not Resolved
      </span>
    );
  }
  return (
    <span className="inline-flex items-center text-xs font-semibold text-amber-700 whitespace-nowrap">
      Pending
    </span>
  );
}

function formatCreatedTime(log: CallLog): string {
  if (!log.createdAt || typeof log.createdAt.toDate !== 'function') return '';
  return log.createdAt.toDate().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function TicketListView({
  logs,
  loading,
  isAdmin,
  canManageStatus,
  actorUid,
  actorName,
  departments,
  locations,
  issueTypes,
  initialSearch = '',
  initialDateFilter = '',
  initialStatusFilter = 'All',
  onRefresh,
  onNotify,
}: TicketListViewProps) {
  const [search, setSearch] = useState(initialSearch);
  const [dateFilter, setDateFilter] = useState(initialDateFilter);
  const [statusFilter, setStatusFilter] = useState<'All' | TicketStatus>(initialStatusFilter);
  const [deptFilter, setDeptFilter] = useState('All');
  const [locFilter, setLocFilter] = useState('All');
  const [busyTicket, setBusyTicket] = useState<string | null>(null);

  // Resolution / Note modal state
  const [noteModal, setNoteModal] = useState<{ log: CallLog; targetStatus: TicketStatus } | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');

  // Admin edit modal state
  const [editLog, setEditLog] = useState<CallLog | null>(null);
  const [editForm, setEditForm] = useState({
    employeeId: '',
    employeeName: '',
    phone: '',
    department: '',
    location: '',
    issueType: '',
    comment: '',
    status: 'Pending' as TicketStatus,
    resolutionNote: '',
  });
  const [editSaving, setEditSaving] = useState(false);

  // Admin inline delete confirmation
  const [confirmDeleteTicket, setConfirmDeleteTicket] = useState<string | null>(null);

  const dateFilteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (dateFilter && log.dateKey !== dateFilter) return false;
      if (deptFilter !== 'All' && log.department !== deptFilter) return false;
      if (locFilter !== 'All' && log.location !== locFilter) return false;
      if (q) {
        const hay = [
          log.ticketNumber,
          log.employeeId,
          log.employeeName,
          log.phone,
          log.department,
          log.location,
          log.issueType,
          log.comment,
          log.resolutionNote,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, dateFilter, deptFilter, locFilter, search]);

  const counts = useMemo(() => {
    let resolved = 0;
    let notResolved = 0;
    let pending = 0;
    for (const l of dateFilteredLogs) {
      if (l.status === 'Resolved') resolved += 1;
      else if (l.status === 'Not Resolved') notResolved += 1;
      else pending += 1;
    }
    return { all: dateFilteredLogs.length, pending, resolved, notResolved };
  }, [dateFilteredLogs]);

  const visibleLogs = useMemo(() => {
    if (statusFilter === 'All') return dateFilteredLogs;
    return dateFilteredLogs.filter((l) => l.status === statusFilter);
  }, [dateFilteredLogs, statusFilter]);

  const openStatusAction = (log: CallLog, targetStatus: TicketStatus) => {
    setResolutionNote(log.resolutionNote || '');
    setNoteModal({ log, targetStatus });
  };

  const handleQuickStatus = async (log: CallLog, targetStatus: TicketStatus, note: string) => {
    setBusyTicket(log.ticketNumber);
    try {
      await updateCallLogStatus(log.ticketNumber, targetStatus, note, actorUid, actorName);
      onNotify('success', `Ticket ${log.ticketNumber} marked as ${targetStatus}.`);
      setNoteModal(null);
      onRefresh();
    } catch (err) {
      onNotify('error', parseFriendlyError(err));
    } finally {
      setBusyTicket(null);
    }
  };

  const openAdminEdit = (log: CallLog) => {
    setEditLog(log);
    setEditForm({
      employeeId: log.employeeId,
      employeeName: log.employeeName,
      phone: log.phone,
      department: log.department,
      location: log.location,
      issueType: log.issueType,
      comment: log.comment,
      status: log.status,
      resolutionNote: log.resolutionNote || '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editLog) return;
    const err = validateCallLogInput(editForm);
    if (err) {
      onNotify('error', err);
      return;
    }
    setEditSaving(true);
    try {
      await adminEditCallLog(editLog.ticketNumber, editForm, actorUid, actorName);
      onNotify('success', `Ticket ${editLog.ticketNumber} updated.`);
      setEditLog(null);
      onRefresh();
    } catch (error) {
      onNotify('error', parseFriendlyError(error));
    } finally {
      setEditSaving(false);
    }
  };

  const handleConfirmDelete = async (ticketNumber: string) => {
    setBusyTicket(ticketNumber);
    try {
      await deleteCallLog(ticketNumber);
      onNotify('success', `Ticket ${ticketNumber} deleted.`);
      setConfirmDeleteTicket(null);
      onRefresh();
    } catch (err) {
      onNotify('error', parseFriendlyError(err));
    } finally {
      setBusyTicket(null);
    }
  };

  const todayKey = getTodayDateKey();

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket (CL30000), name, employee ID, phone..."
              className="w-full pl-10 pr-3.5 py-2 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3 flex items-center gap-2">
            <input
              type="date"
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="flex-1 px-3 py-2 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setDateFilter(dateFilter === todayKey ? '' : todayKey)}
              className={`px-3 py-2 min-h-[42px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                dateFilter === todayKey
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              Today
            </button>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by department"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="w-full px-3 py-2 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              <option value="All">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by location"
              value={locFilter}
              onChange={(e) => setLocFilter(e.target.value)}
              className="w-full px-3 py-2 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              <option value="All">All Locations</option>
              {locations.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Interactive segmented status tabs (Admin & Sub-Admin only) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {canManageStatus ? (
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { key: 'All', label: 'All', count: counts.all },
                  { key: 'Pending', label: 'Pending', count: counts.pending },
                  { key: 'Resolved', label: 'Resolved', count: counts.resolved },
                  { key: 'Not Resolved', label: 'Not Resolved', count: counts.notResolved },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === tab.key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label} <span className="font-mono tabular-nums text-slate-400 ml-1">{tab.count}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="text-xs font-medium text-slate-500">
              Showing <span className="font-mono tabular-nums text-slate-800">{visibleLogs.length}</span> of your tickets
            </div>
          )}

          {(search || dateFilter || deptFilter !== 'All' || locFilter !== 'All' || statusFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setDateFilter('');
                setDeptFilter('All');
                setLocFilter('All');
                setStatusFilter('All');
              }}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading call logs...
          </div>
        ) : visibleLogs.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">No matching call logs found</p>
            <p className="text-xs text-slate-500 mt-1">
              {dateFilter
                ? `No calls recorded on ${formatDateLabel(dateFilter)} for the current filters.`
                : 'Try clearing your search or status filter.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto sheet-scroll">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 whitespace-nowrap">Ticket</th>
                    <th className="py-3 px-4 whitespace-nowrap">Date</th>
                    <th className="py-3 px-4 whitespace-nowrap">Employee</th>
                    <th className="py-3 px-4 whitespace-nowrap">Phone (Call)</th>
                    <th className="py-3 px-4 whitespace-nowrap">Dept / Location</th>
                    <th className="py-3 px-4">Issue &amp; Comment</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    {(canManageStatus || isAdmin) && (
                      <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {visibleLogs.map((log) => (
                    <tr key={log.ticketNumber} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        {log.ticketNumber}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-slate-600 font-mono tabular-nums">
                        <div>{formatDateLabel(log.dateKey)}</div>
                        <div className="text-slate-400 mt-0.5">{formatCreatedTime(log)}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{log.employeeName}</div>
                        <div className="text-xs font-mono text-slate-500">{log.employeeId}</div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <a
                          href={formatPhoneHref(log.phone)}
                          className="inline-flex items-center gap-1.5 text-blue-700 hover:text-blue-900 font-mono text-xs font-medium"
                        >
                          <PhoneCall className="w-3.5 h-3.5 shrink-0" />
                          {log.phone}
                        </a>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <div className="font-medium text-slate-800">{log.department}</div>
                        <div className="text-slate-500 mt-0.5">{log.location}</div>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="text-xs font-semibold text-slate-800">{log.issueType}</div>
                        <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 break-words">
                          {log.comment}
                        </p>
                        {log.resolutionNote && (
                          <p className="text-xs text-slate-500 mt-1 italic">
                            Note: {log.resolutionNote}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusLabel status={log.status} canManageStatus={canManageStatus} />
                        {canManageStatus && log.resolvedByName && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            by {log.resolvedByName}
                          </div>
                        )}
                      </td>
                      {(canManageStatus || isAdmin) && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canManageStatus && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyTicket === log.ticketNumber}
                                  onClick={() => openStatusAction(log, 'Resolved')}
                                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                                    log.status === 'Resolved'
                                      ? 'bg-emerald-700 text-white border-emerald-700'
                                      : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                                  }`}
                                >
                                  Resolve
                                </button>
                                <button
                                  type="button"
                                  disabled={busyTicket === log.ticketNumber}
                                  onClick={() => openStatusAction(log, 'Not Resolved')}
                                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                                    log.status === 'Not Resolved'
                                      ? 'bg-red-700 text-white border-red-700'
                                      : 'bg-white text-red-700 border-red-200 hover:bg-red-50'
                                  }`}
                                >
                                  Not Resolve
                                </button>
                              </>
                            )}
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  aria-label={`Edit ${log.ticketNumber}`}
                                  onClick={() => openAdminEdit(log)}
                                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                {confirmDeleteTicket === log.ticketNumber ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={busyTicket === log.ticketNumber}
                                      onClick={() => handleConfirmDelete(log.ticketNumber)}
                                      className="px-2 py-1 text-xs font-semibold bg-red-700 text-white rounded-md cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteTicket(null)}
                                      className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Delete ${log.ticketNumber}`}
                                    onClick={() => setConfirmDeleteTicket(log.ticketNumber)}
                                    className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="lg:hidden divide-y divide-slate-100">
              {visibleLogs.map((log) => (
                <div key={log.ticketNumber} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {log.ticketNumber}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {formatDateLabel(log.dateKey)}
                        {formatCreatedTime(log) ? ` · ${formatCreatedTime(log)}` : ''}
                      </div>
                    </div>
                    <StatusLabel status={log.status} canManageStatus={canManageStatus} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <span className="font-medium text-slate-900">{log.employeeName}</span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className="font-mono text-xs text-slate-600">{log.employeeId}</span>
                    </div>
                    <a
                      href={formatPhoneHref(log.phone)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] bg-blue-50 text-blue-700 text-xs font-mono font-semibold rounded-lg"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      Call {log.phone}
                    </a>
                  </div>

                  <div className="text-xs text-slate-600">
                    <span>{log.department}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span>{log.location}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="font-medium text-slate-800">{log.issueType}</span>
                  </div>

                  <p className="text-sm text-slate-700 leading-snug break-words">{log.comment}</p>
                  {log.resolutionNote && (
                    <p className="text-xs text-slate-500 italic">
                      IT Note: {log.resolutionNote}
                      {log.resolvedByName ? ` — ${log.resolvedByName}` : ''}
                    </p>
                  )}

                  {(canManageStatus || isAdmin) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {canManageStatus && (
                        <>
                          <button
                            type="button"
                            disabled={busyTicket === log.ticketNumber}
                            onClick={() => openStatusAction(log, 'Resolved')}
                            className={`flex-1 min-h-[42px] px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                              log.status === 'Resolved'
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-white text-emerald-700 border-emerald-300'
                            }`}
                          >
                            Resolve
                          </button>
                          <button
                            type="button"
                            disabled={busyTicket === log.ticketNumber}
                            onClick={() => openStatusAction(log, 'Not Resolved')}
                            className={`flex-1 min-h-[42px] px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                              log.status === 'Not Resolved'
                                ? 'bg-red-700 text-white border-red-700'
                                : 'bg-white text-red-700 border-red-300'
                            }`}
                          >
                            Not Resolve
                          </button>
                        </>
                      )}
                      {isAdmin && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Edit ${log.ticketNumber}`}
                            onClick={() => openAdminEdit(log)}
                            className="p-2.5 min-h-[42px] min-w-[42px] flex items-center justify-center border border-slate-200 rounded-lg text-slate-600"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {confirmDeleteTicket === log.ticketNumber ? (
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(log.ticketNumber)}
                              className="px-3 min-h-[42px] bg-red-700 text-white text-xs font-semibold rounded-lg"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Delete ${log.ticketNumber}`}
                              onClick={() => setConfirmDeleteTicket(log.ticketNumber)}
                              className="p-2.5 min-h-[42px] min-w-[42px] flex items-center justify-center border border-slate-200 rounded-lg text-red-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Resolve / Not Resolve Note Modal */}
      {noteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-display font-bold text-slate-900">
                Mark <span className="font-mono">{noteModal.log.ticketNumber}</span> as {noteModal.targetStatus}
              </h3>
              <button
                type="button"
                onClick={() => setNoteModal(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              {noteModal.log.employeeName} · {noteModal.log.issueType}
            </p>
            <label htmlFor="res-note" className="block text-sm font-medium text-slate-700 mb-1.5">
              Resolution / IT Support Note (optional)
            </label>
            <textarea
              id="res-note"
              rows={3}
              maxLength={1000}
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="e.g. Reinstalled printer driver, replaced LAN cable, pending spare part..."
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:outline-none mb-5"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoteModal(null)}
                className="px-4 py-2 min-h-[40px] border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyTicket === noteModal.log.ticketNumber}
                onClick={() => handleQuickStatus(noteModal.log, noteModal.targetStatus, resolutionNote)}
                className={`px-4 py-2 min-h-[40px] rounded-lg text-sm font-semibold text-white cursor-pointer ${
                  noteModal.targetStatus === 'Resolved'
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-red-700 hover:bg-red-800'
                }`}
              >
                {busyTicket === noteModal.log.ticketNumber ? 'Saving...' : `Confirm ${noteModal.targetStatus}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Edit Ticket Modal */}
      {editLog && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 my-8">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-display font-bold text-slate-900">
                Edit Ticket <span className="font-mono">{editLog.ticketNumber}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditLog(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Employee ID</label>
                  <input
                    type="text"
                    required
                    value={editForm.employeeId}
                    onChange={(e) => setEditForm({ ...editForm, employeeId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    required
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Employee Name</label>
                <input
                  type="text"
                  required
                  value={editForm.employeeName}
                  onChange={(e) => setEditForm({ ...editForm, employeeName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                  <select
                    value={editForm.department}
                    onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {departments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                  <select
                    value={editForm.location}
                    onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {locations.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Issue Category</label>
                  <select
                    value={editForm.issueType}
                    onChange={(e) => setEditForm({ ...editForm, issueType: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {issueTypes.map((i) => (
                      <option key={i} value={i}>{i}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value as TicketStatus })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Not Resolved">Not Resolved</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Comment</label>
                <textarea
                  rows={3}
                  required
                  value={editForm.comment}
                  onChange={(e) => setEditForm({ ...editForm, comment: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Resolution Note</label>
                <textarea
                  rows={2}
                  value={editForm.resolutionNote}
                  onChange={(e) => setEditForm({ ...editForm, resolutionNote: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditLog(null)}
                  className="px-4 py-2 min-h-[40px] border border-slate-300 rounded-lg text-sm font-medium text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="px-5 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {editSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
