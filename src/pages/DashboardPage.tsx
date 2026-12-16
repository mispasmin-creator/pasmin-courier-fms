import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  IndianRupee,
  Package,
  Receipt,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CourierRecord, DashboardSummary, PageId, UserRole } from '../types/courier';
import {
  deriveWorkflowMeta,
  formatCurrency,
  formatDisplayDate,
  getTodayISO,
  isBillReceivedPending,
  isMakePaymentPending,
  isMgmtApprovalPending,
  isRecordOverdue,
  formatStepLabel,
  isTallyEntryPending,
} from '../utils/delay';
import { canAccessPage } from '../utils/permissions';
import { DelayCell, PriorityText, StatusTag } from '../components/StatusTag';
import { SmartActionButton, SmartActionType } from '../components/SmartActionButton';

interface DashboardPageProps {
  records: CourierRecord[];
  summary?: DashboardSummary | null;
  role: UserRole;
  onNavigate: (page: PageId, subTab?: 'pending' | 'history') => void;
  onViewRecord: (record: CourierRecord) => void;
  onSmartAction: (record: CourierRecord, actionType: Exclude<SmartActionType, null>) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  records,
  summary,
  role,
  onNavigate,
  onViewRecord,
  onSmartAction,
}) => {
  const today = getTodayISO();

  const metrics = useMemo(() => {
    if (summary) return summary.metrics;
    const total = records.length;
    const todays = records.filter((r) => r.requestDate === today).length;
    const statusOf = (r: CourierRecord) => r.overallStatus || deriveWorkflowMeta(r).overallStatus;
    const completed = records.filter((r) => statusOf(r) === 'Completed').length;
    const rejected = records.filter((r) => r.approvalStatus === 'Rejected' || statusOf(r) === 'Rejected').length;
    const pending = records.filter((r) => {
      const s = statusOf(r);
      return s !== 'Completed' && s !== 'Rejected' && r.approvalStatus !== 'Rejected';
    }).length;
    const approvalPending = records.filter(isMgmtApprovalPending).length;
    const approved = records.filter((r) => r.approvalStatus === 'Approved').length;
    const billReceivedPending = records.filter(isBillReceivedPending).length;
    const paymentPending = records.filter(isMakePaymentPending).length;
    const tallyPending = records.filter(isTallyEntryPending).length;
    const overdue = records.filter((r) => isRecordOverdue(r)).length;
    const totalExpenses = records.reduce((acc, r) => {
      if (r.approvalStatus === 'Rejected' || statusOf(r) === 'Rejected') return acc;
      const amt =
        r.tallyAmount ||
        r.paidAmount ||
        r.totalBillAmount ||
        r.approvedAmount ||
        r.expectedCourierCharges ||
        0;
      return acc + amt;
    }, 0);

    return {
      total,
      todays,
      pending,
      approvalPending,
      approved,
      rejected,
      billReceivedPending,
      paymentPending,
      tallyPending,
      completed,
      overdue,
      totalExpenses,
    };
  }, [records, summary, today]);

  const companyChartData = useMemo(() => {
    if (summary) return summary.companyChartData;
    const map = new Map<string, { name: string; requests: number; expense: number }>();
    records.forEach((r) => {
      const shortName = r.company.replace('Pasmin ', '').replace(' Pvt. Ltd.', '');
      const prev = map.get(shortName) || { name: shortName, requests: 0, expense: 0 };
      prev.requests += 1;
      if (r.overallStatus !== 'Rejected') {
        prev.expense +=
          r.tallyAmount ||
          r.paidAmount ||
          r.totalBillAmount ||
          r.approvedAmount ||
          r.expectedCourierCharges ||
          0;
      }
      map.set(shortName, prev);
    });
    return Array.from(map.values());
  }, [records, summary]);

  const stepDelayData = useMemo(() => {
    if (summary) return summary.stepDelayData;
    const steps = [
      { step: '1. Request', totalDelay: 0, delayedCount: 0, color: '#0284C7' },
      { step: '2. Approval', totalDelay: 0, delayedCount: 0, color: '#2563EB' },
      { step: '3. Bill', totalDelay: 0, delayedCount: 0, color: '#0D9488' },
      { step: '4. Payment', totalDelay: 0, delayedCount: 0, color: '#D97706' },
      { step: '5. Tally', totalDelay: 0, delayedCount: 0, color: '#16A34A' },
    ];
    records.forEach((r) => {
      if ((r.requestDelay ?? 0) > 0) {
        steps[0].totalDelay += r.requestDelay || 0;
        steps[0].delayedCount += 1;
      }
      if ((r.approvalDelay ?? 0) > 0) {
        steps[1].totalDelay += r.approvalDelay || 0;
        steps[1].delayedCount += 1;
      }
      if ((r.billDelay ?? 0) > 0) {
        steps[2].totalDelay += r.billDelay || 0;
        steps[2].delayedCount += 1;
      }
      if ((r.paymentDelay ?? 0) > 0) {
        steps[3].totalDelay += r.paymentDelay || 0;
        steps[3].delayedCount += 1;
      }
      if ((r.tallyDelay ?? 0) > 0) {
        steps[4].totalDelay += r.tallyDelay || 0;
        steps[4].delayedCount += 1;
      }
    });
    return steps;
  }, [records, summary]);

  const attentionRecords = useMemo(() => {
    if (summary) return summary.attentionRecords;
    return records
      .filter((r) => {
        const s = r.overallStatus || deriveWorkflowMeta(r).overallStatus;
        return s !== 'Completed' && s !== 'Rejected' && r.approvalStatus !== 'Rejected';
      })
      .sort((a, b) => Number(isRecordOverdue(b)) - Number(isRecordOverdue(a)))
      .slice(0, 6);
  }, [records, summary]);

  const kpiCards: Array<{
    label: string;
    value: string | number;
    icon: React.FC<{ className?: string }>;
    tone: 'blue' | 'green' | 'amber' | 'rose' | 'neutral';
    targetPage?: PageId;
    targetTab?: 'pending' | 'history';
  }> = [
    { label: 'Total Courier Requests', value: metrics.total, icon: Package, tone: 'blue' },
    { label: "Today's Requests", value: metrics.todays, icon: CalendarClock, tone: 'blue', targetPage: 'request-list', targetTab: 'history' },
    { label: 'Pending Requests', value: metrics.pending, icon: Clock, tone: 'amber' },
    { label: 'Mgmt Approval Pending', value: metrics.approvalPending, icon: ShieldCheck, tone: 'amber', targetPage: 'management-approval', targetTab: 'pending' },
    { label: 'Approved Requests', value: metrics.approved, icon: CheckCircle2, tone: 'green', targetPage: 'management-approval', targetTab: 'history' },
    { label: 'Rejected Requests', value: metrics.rejected, icon: XCircle, tone: 'rose', targetPage: 'management-approval', targetTab: 'history' },
    { label: 'Bill Received Pending', value: metrics.billReceivedPending, icon: Receipt, tone: 'blue', targetPage: 'bill-received', targetTab: 'pending' },
    { label: 'Make Payment Pending', value: metrics.paymentPending, icon: CreditCard, tone: 'amber', targetPage: 'make-payment', targetTab: 'pending' },
    { label: 'Tally Entry Pending', value: metrics.tallyPending, icon: ClipboardCheck, tone: 'blue', targetPage: 'tally-entry', targetTab: 'pending' },
    { label: 'Completed Requests', value: metrics.completed, icon: CheckCircle2, tone: 'green' },
    { label: 'Overdue Requests', value: metrics.overdue, icon: AlertTriangle, tone: 'rose' },
    { label: 'Total Courier Expenses', value: formatCurrency(metrics.totalExpenses), icon: IndianRupee, tone: 'green' },
  ];

  const toneClasses = {
    blue: 'bg-sky-50 text-sky-700 border-sky-100',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    rose: 'bg-rose-50 text-rose-700 border-rose-100',
    neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <div className="space-y-6">
      {/* 12 Summary KPI Cards */}
      <section>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            const clickable = card.targetPage && canAccessPage(role, card.targetPage);
            return (
              <button
                key={card.label}
                type="button"
                disabled={!clickable}
                onClick={() => card.targetPage && clickable && onNavigate(card.targetPage, card.targetTab)}
                className={`text-left bg-white border border-slate-200 rounded-lg p-4 transition-colors ${
                  clickable ? 'hover:border-sky-300 hover:bg-sky-50/30 cursor-pointer' : 'cursor-default'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600 leading-snug">
                    {card.label}
                  </span>
                  <div className={`p-1.5 rounded-md border shrink-0 ${toneClasses[card.tone]}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
                  {card.value}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Analytical Overview Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-950">Company-wise Courier Volume</h3>
              <p className="text-xs text-slate-500">Total courier requests across Pasmin entities</p>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={companyChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="requests" name="Requests" fill="#0284c7" radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-950">Workflow Delay Analysis by Stage</h3>
              <p className="text-xs text-slate-500">Cumulative delay days (actual + live overdue)</p>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stepDelayData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="step" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="totalDelay" name="Total Delay (Days)" radius={[4, 4, 0, 0]} maxBarSize={44}>
                  {stepDelayData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Active & Overdue Action Queue */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-sky-50/40">
          <div>
            <h3 className="text-sm font-semibold text-slate-950">Active & Overdue Workflow Queue</h3>
            <p className="text-xs text-slate-600">
              In-progress courier requests sorted with overdue items first
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                <th className="py-2.5 px-3.5 whitespace-nowrap">Request ID</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Date</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Request By / Dept</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Route & Vendor</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Priority</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Current Step</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Active Plan / Delay</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Overall Status</th>
                <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {attentionRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    All courier requests are completed. No pending workflow items.
                  </td>
                </tr>
              ) : (
                attentionRecords.map((rec) => {
                  const activePlan =
                    rec.currentWorkflowStep === 'Step 1: Courier Request'
                      ? rec.requestPlanDate
                      : rec.currentWorkflowStep === 'Step 2: Mgmt Approval'
                      ? rec.approvalPlanDate
                      : rec.currentWorkflowStep === 'Step 3: Bill Received'
                      ? rec.billPlanDate
                      : rec.currentWorkflowStep === 'Step 4: Make Payment'
                      ? rec.paymentPlanDate
                      : rec.tallyPlanDate;
                  const activeActual =
                    rec.currentWorkflowStep === 'Step 1: Courier Request'
                      ? rec.requestActualDate
                      : rec.currentWorkflowStep === 'Step 2: Mgmt Approval'
                      ? rec.approvalActualDate
                      : rec.currentWorkflowStep === 'Step 3: Bill Received'
                      ? rec.billActualDate
                      : rec.currentWorkflowStep === 'Step 4: Make Payment'
                      ? rec.paymentActualDate
                      : rec.tallyActualDate;

                  return (
                    <tr key={rec.requestId} className="hover:bg-sky-50/30">
                      <td className="py-2.5 px-3.5 font-mono font-semibold text-slate-950 whitespace-nowrap">
                        {rec.requestId}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-slate-700 whitespace-nowrap">
                        {formatDisplayDate(rec.requestDate)}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-medium text-slate-950">{rec.requestBy}</div>
                        <div className="text-[11px] text-slate-500">{rec.department}</div>
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="text-slate-900">
                          {rec.fromLocation} &rarr; {rec.toLocation}
                        </div>
                        <div className="text-[11px] text-slate-500">{rec.courierCompany}</div>
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <PriorityText priority={rec.priority} />
                      </td>
                      <td className="py-2.5 px-3.5 font-medium text-slate-900 whitespace-nowrap">
                        {formatStepLabel(rec.currentWorkflowStep)}
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <span className="font-mono text-[11px] text-slate-600">
                            Plan: {formatDisplayDate(activePlan)}
                          </span>
                          <DelayCell planDate={activePlan} actualDate={activeActual} />
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <StatusTag status={rec.overallStatus} />
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <SmartActionButton
                            record={rec}
                            role={role}
                            onTrigger={onSmartAction}
                          />
                          <button
                            type="button"
                            onClick={() => onViewRecord(rec)}
                            title="View full record details"
                            className="px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50"
                          >
                            View
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
