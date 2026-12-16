import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, FileText, XCircle } from 'lucide-react';
import { evaluateStepDelay, formatDisplayDate } from '../utils/delay';

export const StatusTag: React.FC<{ status: string }> = ({ status }) => {
  const s = (status || '').trim();
  if (!s) {
    return <span className="text-xs text-slate-400">—</span>;
  }

  let style = 'bg-slate-100 text-slate-800 border-slate-200';
  let Icon = FileText;

  if (
    s === 'Completed' ||
    s === 'Approved' ||
    s === 'Verified' ||
    s === 'Paid' ||
    s === 'Active'
  ) {
    style = 'bg-emerald-50 text-emerald-800 border-emerald-200';
    Icon = CheckCircle2;
  } else if (
    s === 'Rejected' ||
    s === 'Bill Rejected' ||
    s === 'Inactive'
  ) {
    style = 'bg-rose-50 text-rose-800 border-rose-200';
    Icon = XCircle;
  } else if (
    s.includes('Pending') ||
    s === 'Submitted' ||
    s === 'Received' ||
    s.includes('Bill Pending') ||
    s.includes('Payment Pending') ||
    s.includes('Tally Pending')
  ) {
    style = 'bg-sky-50 text-sky-900 border-sky-200';
    Icon = Clock;
  } else if (s === 'Draft') {
    style = 'bg-slate-100 text-slate-700 border-slate-200';
    Icon = FileText;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded border whitespace-nowrap ${style}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{s}</span>
    </span>
  );
};

export const DelayCell: React.FC<{
  planDate?: string;
  actualDate?: string;
  stopped?: boolean;
}> = ({ planDate, actualDate, stopped }) => {
  if (stopped || !planDate) {
    return <span className="text-xs text-slate-400 font-mono tabular-nums">—</span>;
  }
  const ev = evaluateStepDelay(planDate, actualDate);
  if (ev.days === null) {
    return <span className="text-xs text-slate-400 font-mono tabular-nums">—</span>;
  }
  if (ev.isOverdue) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-mono font-medium tabular-nums rounded border bg-rose-50 text-rose-800 border-rose-200 whitespace-nowrap">
        <AlertTriangle className="w-3 h-3 shrink-0" />
        {ev.days}d Overdue
      </span>
    );
  }
  if (ev.days > 0) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-xs font-mono font-medium tabular-nums rounded border bg-amber-50 text-amber-900 border-amber-200 whitespace-nowrap">
        {ev.days} {ev.days === 1 ? 'Day' : 'Days'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 text-xs font-mono font-medium tabular-nums rounded border bg-emerald-50 text-emerald-800 border-emerald-200 whitespace-nowrap">
      0 Days
    </span>
  );
};

export const PlanActualDelayBlock: React.FC<{
  planDate?: string;
  actualDate?: string;
  stopped?: boolean;
}> = ({ planDate, actualDate, stopped }) => {
  return (
    <div className="flex flex-col gap-0.5 text-xs tabular-nums">
      <div className="flex items-center gap-1.5 text-slate-700 whitespace-nowrap">
        <span className="text-slate-500">Plan:</span>
        <span className="font-mono font-medium text-slate-900">{formatDisplayDate(planDate)}</span>
      </div>
      <div className="flex items-center gap-1.5 text-slate-700 whitespace-nowrap">
        <span className="text-slate-500">Actual:</span>
        <span className="font-mono font-medium text-slate-900">{formatDisplayDate(actualDate)}</span>
      </div>
      <div className="mt-0.5">
        <DelayCell planDate={planDate} actualDate={actualDate} stopped={stopped} />
      </div>
    </div>
  );
};

export const PriorityText: React.FC<{ priority: string }> = ({ priority }) => {
  if (priority === 'Urgent') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        Urgent
      </span>
    );
  }
  return <span className="text-xs font-medium text-slate-700 whitespace-nowrap">Normal</span>;
};
