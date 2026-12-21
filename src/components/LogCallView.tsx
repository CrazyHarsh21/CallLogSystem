import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  PhoneCall,
  Send,
  TicketCheck,
} from 'lucide-react';
import {
  formatMonthLabel,
  formatPhoneHref,
  getCurrentMonthKey,
} from '../lib/constants';
import { createCallLog, validateCallLogInput } from '../lib/dbService';
import { parseFriendlyError } from '../lib/firebase';
import type { SupportSettings, UserProfile } from '../types';

interface LogCallViewProps {
  profile: UserProfile;
  departments: string[];
  locations: string[];
  issueTypes: string[];
  supportSettings: SupportSettings;
  canSeeAllLogs: boolean;
  onCreated: (ticketNumber: string) => void;
  onExportMonthly: (monthKey: string) => void;
  onExportOverall: () => void;
  onViewTickets: (searchTicket: string) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function LogCallView({
  profile,
  departments,
  locations,
  issueTypes,
  supportSettings,
  canSeeAllLogs,
  onCreated,
  onExportMonthly,
  onExportOverall,
  onViewTickets,
  onNotify,
}: LogCallViewProps) {
  const [employeeId, setEmployeeId] = useState(profile.employeeId);
  const [employeeName, setEmployeeName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone);
  const [department, setDepartment] = useState(profile.department || departments[0] || '');
  const [location, setLocation] = useState(profile.location || locations[0] || '');
  const [issueType, setIssueType] = useState(issueTypes[0] || 'Printer Not Work');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastCreatedTicket, setLastCreatedTicket] = useState<string | null>(null);

  useEffect(() => {
    setEmployeeId(profile.employeeId);
    setEmployeeName(profile.name);
    setPhone(profile.phone);
    if (profile.department) setDepartment(profile.department);
    if (profile.location) setLocation(profile.location);
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationError = validateCallLogInput({
      employeeId,
      employeeName,
      phone,
      department,
      location,
      issueType,
      comment,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const ticketNumber = await createCallLog({
        employeeId,
        employeeName,
        phone,
        department,
        location,
        issueType,
        comment,
      });
      setLastCreatedTicket(ticketNumber);
      setComment('');
      onCreated(ticketNumber);
      onNotify('success', `Call logged successfully. Ticket ${ticketNumber} created.`);
    } catch (err) {
      const msg = parseFriendlyError(err);
      setError(msg);
      onNotify('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const currentMonthKey = getCurrentMonthKey();

  return (
    <div className="max-w-3xl space-y-6">
      {lastCreatedTicket && (
        <div className="bg-white border border-emerald-200 rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-display font-semibold text-slate-900">
                  Ticket <span className="font-mono text-emerald-700">{lastCreatedTicket}</span> saved
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Use this ticket number to search or share directly with IT Support.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onViewTickets(lastCreatedTicket)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <TicketCheck className="w-4 h-4" />
              Open Ticket
            </button>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onExportMonthly(currentMonthKey)}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Download {formatMonthLabel(currentMonthKey)} Excel
            </button>
            <button
              type="button"
              onClick={onExportOverall}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Download Overall Excel
            </button>
            <a
              href={formatPhoneHref(supportSettings.supportPhone)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 sm:ml-auto whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              Urgent? Call IT ({supportSettings.supportPhone})
            </a>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 pb-5 border-b border-slate-100">
          <div>
            <h1 className="text-xl font-display font-bold tracking-tight text-slate-900">
              Log New IT Call
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Submit your complaint to generate an automatic <span className="font-mono">CL</span> ticket number.
            </p>
          </div>
          <a
            href={formatPhoneHref(supportSettings.supportPhone)}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <PhoneCall className="w-4 h-4 text-blue-700" />
            Call {supportSettings.supportName}
          </a>
        </div>

        {error && (
          <div className="mb-5 px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="log-emp-id" className="block text-sm font-medium text-slate-700 mb-1.5">
                Employee ID <span className="text-red-600">*</span>
              </label>
              <input
                id="log-emp-id"
                type="text"
                required
                maxLength={40}
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="log-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                Name <span className="text-red-600">*</span>
              </label>
              <input
                id="log-name"
                type="text"
                required
                maxLength={100}
                value={employeeName}
                onChange={(e) => setEmployeeName(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="log-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
                Phone Number <span className="text-red-600">*</span>
              </label>
              <input
                id="log-phone"
                type="tel"
                required
                maxLength={24}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Callback number"
                className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="log-dept" className="block text-sm font-medium text-slate-700 mb-1.5">
                Department <span className="text-red-600">*</span>
              </label>
              <select
                id="log-dept"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
                {department && !departments.includes(department) && (
                  <option value={department}>{department}</option>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="log-loc" className="block text-sm font-medium text-slate-700 mb-1.5">
                Location <span className="text-red-600">*</span>
              </label>
              <select
                id="log-loc"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                {locations.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
                {location && !locations.includes(location) && (
                  <option value={location}>{location}</option>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="log-issue" className="block text-sm font-medium text-slate-700 mb-1.5">
                Issue Category <span className="text-red-600">*</span>
              </label>
              <select
                id="log-issue"
                required
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                {issueTypes.map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="log-comment" className="block text-sm font-medium text-slate-700">
                Issue Comment <span className="text-red-600">*</span>
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {comment.length}/1000
              </span>
            </div>
            <textarea
              id="log-comment"
              required
              rows={4}
              maxLength={1000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Describe the problem clearly (e.g. HP LaserJet on 2nd floor not printing, Wi-Fi disconnecting near Dispatch bay, desktop not booting)..."
              className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none resize-y"
            />
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-slate-500">
              {canSeeAllLogs
                ? 'Saved tickets appear immediately in Call Logs & Excel View.'
                : 'Only you and authorized IT Support members can view your ticket.'}
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating Ticket...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Save Call Log
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
