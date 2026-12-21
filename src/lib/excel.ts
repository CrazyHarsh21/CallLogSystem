import * as XLSX from 'xlsx';
import type { CallLog } from '../types';
import { formatDateLabel, formatMonthLabel } from './constants';

export interface ExcelRow {
  'Ticket No': string;
  Date: string;
  Time: string;
  Month: string;
  'Employee ID': string;
  'Employee Name': string;
  'Phone Number': string;
  Department: string;
  Location: string;
  'Issue Type': string;
  Comment: string;
  Status: string;
  'Resolution Note': string;
  'Handled By': string;
  'Resolved At': string;
}

function formatTimeFromTimestamp(ts: CallLog['createdAt']): string {
  if (!ts || typeof ts.toDate !== 'function') return '';
  return ts.toDate().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDateTimeFromTimestamp(ts: CallLog['resolvedAt']): string {
  if (!ts || typeof ts.toDate !== 'function') return '';
  return ts.toDate().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function mapLogsToExcelRows(logs: CallLog[]): ExcelRow[] {
  return logs.map((log) => ({
    'Ticket No': log.ticketNumber,
    Date: formatDateLabel(log.dateKey),
    Time: formatTimeFromTimestamp(log.createdAt),
    Month: formatMonthLabel(log.monthKey),
    'Employee ID': log.employeeId,
    'Employee Name': log.employeeName,
    'Phone Number': log.phone,
    Department: log.department,
    Location: log.location,
    'Issue Type': log.issueType,
    Comment: log.comment,
    Status: log.status,
    'Resolution Note': log.resolutionNote || '',
    'Handled By': log.resolvedByName || '',
    'Resolved At': formatDateTimeFromTimestamp(log.resolvedAt),
  }));
}

export function downloadLogsAsExcel(
  logs: CallLog[],
  options: { scope: 'monthly' | 'overall'; monthKey?: string; label?: string }
) {
  const rows = mapLogsToExcelRows(logs);
  const worksheet = XLSX.utils.json_to_sheet(
    rows.length > 0
      ? rows
      : [
          {
            'Ticket No': '',
            Date: '',
            Time: '',
            Month: '',
            'Employee ID': '',
            'Employee Name': '',
            'Phone Number': '',
            Department: '',
            Location: '',
            'Issue Type': '',
            Comment: 'No call log records found for this selection.',
            Status: '',
            'Resolution Note': '',
            'Handled By': '',
            'Resolved At': '',
          },
        ]
  );

  // Set clean column widths for Excel readability
  worksheet['!cols'] = [
    { wch: 12 }, // Ticket No
    { wch: 14 }, // Date
    { wch: 11 }, // Time
    { wch: 16 }, // Month
    { wch: 13 }, // Employee ID
    { wch: 22 }, // Employee Name
    { wch: 16 }, // Phone Number
    { wch: 28 }, // Department
    { wch: 12 }, // Location
    { wch: 18 }, // Issue Type
    { wch: 40 }, // Comment
    { wch: 14 }, // Status
    { wch: 32 }, // Resolution Note
    { wch: 20 }, // Handled By
    { wch: 22 }, // Resolved At
  ];

  const workbook = XLSX.utils.book_new();
  const sheetTitle =
    options.scope === 'monthly' && options.monthKey
      ? `Calls ${options.monthKey}`
      : 'All Call Logs';
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetTitle.slice(0, 31));

  // Add a compact Summary sheet for monthly & overall reporting
  const total = logs.length;
  const resolved = logs.filter((l) => l.status === 'Resolved').length;
  const notResolved = logs.filter((l) => l.status === 'Not Resolved').length;
  const pending = logs.filter((l) => l.status === 'Pending').length;

  const deptCounts = new Map<string, { total: number; resolved: number; notResolved: number; pending: number }>();
  for (const l of logs) {
    const entry = deptCounts.get(l.department) || { total: 0, resolved: 0, notResolved: 0, pending: 0 };
    entry.total += 1;
    if (l.status === 'Resolved') entry.resolved += 1;
    else if (l.status === 'Not Resolved') entry.notResolved += 1;
    else entry.pending += 1;
    deptCounts.set(l.department, entry);
  }

  const summaryData: (string | number)[][] = [
    ['Roop Polymers — IT Call Log Summary'],
    ['Report Scope', options.scope === 'monthly' && options.monthKey ? formatMonthLabel(options.monthKey) : 'Overall (All Time)'],
    ['Generated On', new Date().toLocaleString('en-IN')],
    [],
    ['Metric', 'Count'],
    ['Total Calls', total],
    ['Resolved', resolved],
    ['Not Resolved', notResolved],
    ['Pending', pending],
    [],
    ['Department Breakdown', 'Total', 'Resolved', 'Not Resolved', 'Pending'],
    ...Array.from(deptCounts.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .map(([dept, stats]) => [dept, stats.total, stats.resolved, stats.notResolved, stats.pending]),
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
  summarySheet['!cols'] = [{ wch: 30 }, { wch: 16 }, { wch: 12 }, { wch: 14 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

  const safeName =
    options.scope === 'monthly' && options.monthKey
      ? `Roop_Polymers_Call_Log_${options.monthKey}.xlsx`
      : `Roop_Polymers_Call_Log_Overall_${new Date().toISOString().slice(0, 10)}.xlsx`;

  XLSX.writeFile(workbook, safeName);
}
