import { CourierRecord } from '../types/courier';

export interface DelayEvaluation {
  days: number | null;
  isOverdue: boolean;
  label: string;
}

/**
 * Returns today's local date in YYYY-MM-DD format.
 */
export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns formatted timestamp YYYY-MM-DD HH:mm:ss in local time.
 */
export function getCurrentTimestamp(): string {
  const now = new Date();
  const datePart = getTodayISO();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${datePart} ${hh}:${mm}:${ss}`;
}

/**
 * Adds N calendar days to a YYYY-MM-DD date string.
 */
export function addDaysISO(dateStr: string, days: number): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return getTodayISO();
  parsed.setDate(parsed.getDate() + days);
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses YYYY-MM-DD safely at local midnight without timezone drift.
 */
export function parseLocalDate(dateStr?: string | null): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const dt = new Date(year, month, day);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const fallback = new Date(trimmed);
  if (Number.isNaN(fallback.getTime())) return null;
  return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
}

/**
 * Computes exact whole calendar days between startDate and endDate (end - start).
 */
export function calendarDaysDiff(startDate: Date, endDate: Date): number {
  const utcStart = Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const utcEnd = Date.UTC(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  return Math.floor((utcEnd - utcStart) / (1000 * 60 * 60 * 24));
}

/**
 * Plan, Actual & Delay Logic (Section 4):
 * 1. If Plan Date is blank -> show blank (null).
 * 2. If Actual Date is filled -> Actual Date minus Plan Date, clamped at >= 0.
 * 3. If Actual Date is blank and Plan Date has passed -> live overdue days (> 0).
 * 4. If completed on time or before Plan Date -> 0 days.
 * 5. Never allow negative delay values.
 */
export function evaluateStepDelay(
  planDate?: string | null,
  actualDate?: string | null,
  referenceDateISO?: string
): DelayEvaluation {
  const plan = parseLocalDate(planDate);
  if (!plan) {
    return { days: null, isOverdue: false, label: '' };
  }

  const actual = parseLocalDate(actualDate);
  if (actual) {
    const rawDiff = calendarDaysDiff(plan, actual);
    const delay = Math.max(0, rawDiff);
    return {
      days: delay,
      isOverdue: false,
      label: delay === 1 ? '1 Day' : `${delay} Days`,
    };
  }

  // Actual date is blank: check live overdue status against today
  const ref = parseLocalDate(referenceDateISO || getTodayISO())!;
  const liveDiff = calendarDaysDiff(plan, ref);
  if (liveDiff > 0) {
    return {
      days: liveDiff,
      isOverdue: true,
      label: liveDiff === 1 ? '1 Day Overdue' : `${liveDiff} Days Overdue`,
    };
  }

  return {
    days: 0,
    isOverdue: false,
    label: '0 Days',
  };
}

export function isMgmtApprovalPending(record: CourierRecord): boolean {
  return Boolean(record.approvalPlanDate) && !record.approvalActualDate;
}

export function isMgmtApprovalHistory(record: CourierRecord): boolean {
  return Boolean(record.approvalActualDate);
}

export function isBillReceivedPending(record: CourierRecord): boolean {
  return (
    record.approvalStatus !== 'Rejected' &&
    Boolean(record.approvalActualDate) &&
    Boolean(record.billPlanDate) &&
    !record.billActualDate
  );
}

export function isBillReceivedHistory(record: CourierRecord): boolean {
  return (
    record.approvalStatus !== 'Rejected' &&
    Boolean(record.approvalActualDate) &&
    Boolean(record.billActualDate)
  );
}

export function isMakePaymentPending(record: CourierRecord): boolean {
  return (
    record.approvalStatus !== 'Rejected' &&
    Boolean(record.billActualDate) &&
    Boolean(record.paymentPlanDate) &&
    !record.paymentActualDate
  );
}

export function isMakePaymentHistory(record: CourierRecord): boolean {
  return (
    record.approvalStatus !== 'Rejected' &&
    Boolean(record.billActualDate) &&
    Boolean(record.paymentActualDate)
  );
}

export function isTallyEntryPending(record: CourierRecord): boolean {
  return (
    record.approvalStatus !== 'Rejected' &&
    Boolean(record.paymentActualDate) &&
    Boolean(record.tallyPlanDate) &&
    !record.tallyActualDate
  );
}

export function isTallyEntryHistory(record: CourierRecord): boolean {
  return (
    record.approvalStatus !== 'Rejected' &&
    Boolean(record.paymentActualDate) &&
    Boolean(record.tallyActualDate)
  );
}

export function deriveWorkflowMeta(record: CourierRecord): {
  currentWorkflowStep: CourierRecord['currentWorkflowStep'];
  overallStatus: CourierRecord['overallStatus'];
} {
  if (record.approvalStatus === 'Rejected') {
    return { currentWorkflowStep: 'Rejected', overallStatus: 'Rejected' };
  }
  if (record.tallyActualDate || record.tallyStatus === 'Completed') {
    return { currentWorkflowStep: 'Completed', overallStatus: 'Completed' };
  }
  if (record.paymentActualDate || record.paymentStatus === 'Paid') {
    return { currentWorkflowStep: 'Step 5: Tally Entry', overallStatus: 'Payment Done - Tally Pending' };
  }
  if (record.billActualDate || record.billStatus === 'Received' || record.billStatus === 'Verified') {
    return { currentWorkflowStep: 'Step 4: Make Payment', overallStatus: 'Bill Received - Payment Pending' };
  }
  if (record.approvalActualDate || record.approvalStatus === 'Approved') {
    return { currentWorkflowStep: 'Step 3: Bill Received', overallStatus: 'Approved - Bill Pending' };
  }
  if (record.approvalPlanDate || record.requestStatus === 'Submitted') {
    return { currentWorkflowStep: 'Step 2: Mgmt Approval', overallStatus: 'Pending Approval' };
  }
  return { currentWorkflowStep: 'Step 1: Courier Request', overallStatus: 'Draft' };
}

/**
 * Recalculates all 5 step delays and total workflow delay on a CourierRecord.
 * Preserves existing Actual Dates untouched.
 */
export function recalculateRecordDelays(record: CourierRecord): CourierRecord {
  const derivedMeta = deriveWorkflowMeta(record);
  const overallStatus = record.overallStatus || derivedMeta.overallStatus;
  const currentWorkflowStep = record.currentWorkflowStep || derivedMeta.currentWorkflowStep;
  const isTerminalRejected = record.approvalStatus === 'Rejected' || overallStatus === 'Rejected';

  const reqEval = evaluateStepDelay(record.requestPlanDate, record.requestActualDate);
  const appEval = evaluateStepDelay(record.approvalPlanDate, record.approvalActualDate);
  const billEval = isTerminalRejected
    ? { days: null, isOverdue: false, label: '' }
    : evaluateStepDelay(record.billPlanDate, record.billActualDate);
  const payEval = isTerminalRejected
    ? { days: null, isOverdue: false, label: '' }
    : evaluateStepDelay(record.paymentPlanDate, record.paymentActualDate);
  const tallyEval = isTerminalRejected
    ? { days: null, isOverdue: false, label: '' }
    : evaluateStepDelay(record.tallyPlanDate, record.tallyActualDate);

  const totalDelay =
    (reqEval.days ?? 0) +
    (appEval.days ?? 0) +
    (billEval.days ?? 0) +
    (payEval.days ?? 0) +
    (tallyEval.days ?? 0);

  return {
    ...record,
    paymentPlanDate: record.paymentPlanDate || '',
    paymentActualDate: record.paymentActualDate || '',
    paymentMode: record.paymentMode || '',
    paymentReference: record.paymentReference || '',
    paymentDate: record.paymentDate || '',
    paidAmount: Number(record.paidAmount) || 0,
    paymentBy: record.paymentBy || '',
    paymentAttachment: record.paymentAttachment || '',
    paymentStatus: record.paymentStatus || '',
    paymentRemarks: record.paymentRemarks || '',
    currentWorkflowStep,
    overallStatus,
    requestDelay: reqEval.days,
    approvalDelay: appEval.days,
    billDelay: billEval.days,
    paymentDelay: payEval.days,
    tallyDelay: tallyEval.days,
    totalWorkflowDelay: totalDelay,
  };
}

/**
 * Returns true if any active (incomplete) step on this courier record is currently past its Plan Date.
 */
export function isRecordOverdue(record: CourierRecord): boolean {
  const effectiveStatus = record.overallStatus || deriveWorkflowMeta(record).overallStatus;
  if (effectiveStatus === 'Completed' || effectiveStatus === 'Rejected' || record.approvalStatus === 'Rejected') {
    return false;
  }
  const steps: Array<[string, string]> = [
    [record.requestPlanDate, record.requestActualDate],
    [record.approvalPlanDate, record.approvalActualDate],
    [record.billPlanDate, record.billActualDate],
    [record.paymentPlanDate, record.paymentActualDate],
    [record.tallyPlanDate, record.tallyActualDate],
  ];
  return steps.some(([plan, actual]) => evaluateStepDelay(plan, actual).isOverdue);
}

/**
 * Formats a YYYY-MM-DD string cleanly (e.g. "10 Dec 2026").
 */
export function formatDisplayDate(dateStr?: string | null): string {
  const d = parseLocalDate(dateStr);
  if (!d) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats INR currency cleanly with tabular-ready precision.
 */
export function formatCurrency(amount: number | string | null | undefined): string {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Strips leading "Step N: " / "Step N · " prefixes so UI labels show only the stage name.
 */
export function formatStepLabel(step?: string | null): string {
  if (!step) return '';
  return step.replace(/^Step\s+\d+\s*[:·\-]\s*/i, '');
}
