import React from 'react';
import { ExternalLink, History, Paperclip, X } from 'lucide-react';
import { CourierRecord, WorkflowHistoryEntry } from '../types/courier';
import { formatCurrency, formatDisplayDate, formatStepLabel } from '../utils/delay';
import { DelayCell, PriorityText, StatusTag } from './StatusTag';

interface RecordDetailModalProps {
  record: CourierRecord | null;
  history: WorkflowHistoryEntry[];
  onClose: () => void;
}

const AttachmentLink: React.FC<{ value: string }> = ({ value }) => {
  if (!value) return <span className="text-slate-400">None</span>;
  const isUrl = value.startsWith('http://') || value.startsWith('https://');
  if (isUrl) {
    return (
      <a
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-sky-700 hover:underline font-medium break-all"
      >
        <Paperclip className="w-3.5 h-3.5 shrink-0" />
        <span>Open Drive Attachment</span>
        <ExternalLink className="w-3 h-3 shrink-0" />
      </a>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-slate-900 font-medium">
      <Paperclip className="w-3.5 h-3.5 text-slate-500 shrink-0" />
      <span>{value}</span>
    </span>
  );
};

const Field: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="space-y-0.5">
    <div className="text-[11px] font-medium text-slate-500">{label}</div>
    <div className="text-xs font-medium text-slate-950 break-words">{value || '—'}</div>
  </div>
);

export const RecordDetailModal: React.FC<RecordDetailModalProps> = ({
  record,
  history,
  onClose,
}) => {
  if (!record) return null;

  const reqHistory = history.filter((h) => h.requestId === record.requestId);
  const stopped = record.overallStatus === 'Rejected';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-5xl max-h-[92dvh] my-auto bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-4 px-5 py-4 bg-sky-50/70 border-b border-slate-200">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold font-mono text-slate-950 tabular-nums">
                {record.requestId}
              </h2>
              <StatusTag status={record.overallStatus} />
              <PriorityText priority={record.priority} />
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              {record.company} · {record.department} · Current Stage: {formatStepLabel(record.currentWorkflowStep)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-600 hover:text-slate-950 bg-white border border-slate-200 rounded-md"
            aria-label="Close record details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5 space-y-5">
          {/* Basic Information */}
          <section className="border border-slate-200 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-950 pb-2 border-b border-slate-100">
              Basic Courier Information
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              <Field label="Request Date" value={<span className="font-mono">{formatDisplayDate(record.requestDate)}</span>} />
              <Field label="Request By" value={record.requestBy} />
              <Field label="Department" value={record.department} />
              <Field label="Company" value={record.company} />
              <Field label="Courier Type" value={record.courierType} />
              <Field label="Courier Vendor" value={record.courierCompany} />
              <Field label="From Location" value={record.fromLocation} />
              <Field label="To Location" value={record.toLocation} />
              <Field label="Receiver Name" value={record.receiverName} />
              <Field label="Receiver Mobile" value={<span className="font-mono">{record.receiverMobile}</span>} />
              <Field label="Expected Charges" value={<span className="font-mono">{formatCurrency(record.expectedCourierCharges)}</span>} />
              <Field label="Tracking Number" value={<span className="font-mono">{record.trackingNumber || '—'}</span>} />
              <div className="col-span-2 lg:col-span-3">
                <Field label="Courier Purpose" value={record.courierPurpose} />
              </div>
            </div>
          </section>

          {/* 5-Step Tracking Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Step 1 */}
            <section className="border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-semibold text-slate-950">Courier Request</h3>
                <StatusTag status={record.requestStatus} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Plan Date" value={<span className="font-mono">{formatDisplayDate(record.requestPlanDate)}</span>} />
                <Field label="Actual Date" value={<span className="font-mono">{formatDisplayDate(record.requestActualDate)}</span>} />
                <Field label="Delay" value={<DelayCell planDate={record.requestPlanDate} actualDate={record.requestActualDate} />} />
              </div>
              <div className="grid grid-cols-1 gap-2.5">
                <Field label="Request Attachment" value={<AttachmentLink value={record.requestAttachment} />} />
                <Field label="Request Remarks" value={record.requestRemarks} />
              </div>
            </section>

            {/* Step 2 */}
            <section className="border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-semibold text-slate-950">Mgmt Approval</h3>
                <StatusTag status={record.approvalStatus || 'Not Started'} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Plan Date" value={<span className="font-mono">{formatDisplayDate(record.approvalPlanDate)}</span>} />
                <Field label="Actual Date" value={<span className="font-mono">{formatDisplayDate(record.approvalActualDate)}</span>} />
                <Field label="Delay" value={<DelayCell planDate={record.approvalPlanDate} actualDate={record.approvalActualDate} />} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Approval By" value={record.approvalBy} />
                <Field label="Approved Amount" value={<span className="font-mono">{record.approvedAmount ? formatCurrency(record.approvedAmount) : '—'}</span>} />
                <Field label="Approval Timestamp" value={<span className="font-mono">{record.approvalTimestamp || '—'}</span>} />
                <Field label="Approval Remarks" value={record.approvalRemarks} />
              </div>
            </section>

            {/* Step 3 */}
            <section className="border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-semibold text-slate-950">Bill Received</h3>
                <StatusTag status={record.billStatus || (stopped ? 'Stopped' : 'Not Started')} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Plan Date" value={<span className="font-mono">{formatDisplayDate(record.billPlanDate)}</span>} />
                <Field label="Actual Date" value={<span className="font-mono">{formatDisplayDate(record.billActualDate)}</span>} />
                <Field label="Delay" value={<DelayCell planDate={record.billPlanDate} actualDate={record.billActualDate} stopped={stopped} />} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Bill Number" value={<span className="font-mono">{record.billNumber || '—'}</span>} />
                <Field label="Bill Date" value={<span className="font-mono">{formatDisplayDate(record.billDate)}</span>} />
                <Field label="Bill Amount" value={<span className="font-mono">{record.billAmount ? formatCurrency(record.billAmount) : '—'}</span>} />
                <Field label="GST Amount" value={<span className="font-mono">{record.gstAmount ? formatCurrency(record.gstAmount) : '—'}</span>} />
                <Field label="Total Bill Amount" value={<span className="font-mono font-semibold text-emerald-800">{record.totalBillAmount ? formatCurrency(record.totalBillAmount) : '—'}</span>} />
                <Field label="Recorded By" value={record.billVerifiedBy} />
                <div className="col-span-3">
                  <Field label="Bill Attachment" value={<AttachmentLink value={record.billAttachment} />} />
                </div>
              </div>
              <Field label="Bill Remarks" value={record.billRemarks} />
            </section>

            {/* Step 4 */}
            <section className="border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-semibold text-slate-950">Make Payment</h3>
                <StatusTag status={record.paymentStatus || (stopped ? 'Stopped' : 'Not Started')} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Plan Date" value={<span className="font-mono">{formatDisplayDate(record.paymentPlanDate)}</span>} />
                <Field label="Actual Date" value={<span className="font-mono">{formatDisplayDate(record.paymentActualDate)}</span>} />
                <Field label="Delay" value={<DelayCell planDate={record.paymentPlanDate} actualDate={record.paymentActualDate} stopped={stopped} />} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Payment Mode" value={record.paymentMode || '—'} />
                <Field label="UTR / Reference No." value={<span className="font-mono">{record.paymentReference || '—'}</span>} />
                <Field label="Payment Date" value={<span className="font-mono">{formatDisplayDate(record.paymentDate)}</span>} />
                <Field label="Paid Amount" value={<span className="font-mono font-semibold text-emerald-800">{record.paidAmount ? formatCurrency(record.paidAmount) : '—'}</span>} />
                <Field label="Payment By" value={record.paymentBy} />
                <Field label="Payment Receipt" value={<AttachmentLink value={record.paymentAttachment} />} />
              </div>
              <Field label="Payment Remarks" value={record.paymentRemarks} />
            </section>

            {/* Step 5 */}
            <section className="border border-slate-200 rounded-lg p-4 space-y-3 md:col-span-2">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-sm font-semibold text-slate-950">Tally Entry</h3>
                <StatusTag status={record.tallyStatus || (stopped ? 'Stopped' : 'Not Started')} />
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                <Field label="Plan Date" value={<span className="font-mono">{formatDisplayDate(record.tallyPlanDate)}</span>} />
                <Field label="Actual Date" value={<span className="font-mono">{formatDisplayDate(record.tallyActualDate)}</span>} />
                <Field label="Delay" value={<DelayCell planDate={record.tallyPlanDate} actualDate={record.tallyActualDate} stopped={stopped} />} />
                <Field label="Tally Voucher No." value={<span className="font-mono">{record.tallyVoucherNumber || '—'}</span>} />
                <Field label="Tally Entry Date" value={<span className="font-mono">{formatDisplayDate(record.tallyEntryDate)}</span>} />
                <Field label="Tally Entry By" value={record.tallyEntryBy} />
                <Field label="Ledger Name" value={record.ledgerName} />
                <Field label="Cost Center" value={record.costCenter} />
                <Field label="Tally Amount" value={<span className="font-mono">{record.tallyAmount ? formatCurrency(record.tallyAmount) : '—'}</span>} />
                <Field label="Tally Attachment" value={<AttachmentLink value={record.tallyAttachment} />} />
                <div className="col-span-2">
                  <Field label="Tally Remarks" value={record.tallyRemarks} />
                </div>
              </div>
            </section>
          </div>

          {/* Overall Audit Metadata */}
          <section className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <Field label="Total Workflow Delay" value={<span className="font-mono font-semibold">{record.totalWorkflowDelay} Days</span>} />
              <Field label="Created By" value={record.createdBy} />
              <Field label="Created Timestamp" value={<span className="font-mono">{record.createdTimestamp || '—'}</span>} />
              <Field label="Last Updated By" value={record.lastUpdatedBy} />
              <Field label="Last Updated Timestamp" value={<span className="font-mono">{record.lastUpdatedTimestamp || '—'}</span>} />
              <Field label="Final Completion Date" value={<span className="font-mono">{formatDisplayDate(record.finalCompletionDate)}</span>} />
            </div>
          </section>

          {/* Workflow History for this Request */}
          <section className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 border-b border-slate-200">
              <History className="w-4 h-4 text-sky-700" />
              <h3 className="text-sm font-semibold text-slate-950">Workflow Audit History ({reqHistory.length})</h3>
            </div>
            {reqHistory.length === 0 ? (
              <div className="p-4 text-xs text-slate-500">No history logs recorded yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-white border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <th className="py-2 px-3">Timestamp</th>
                      <th className="py-2 px-3">Step</th>
                      <th className="py-2 px-3">Action</th>
                      <th className="py-2 px-3">Transition</th>
                      <th className="py-2 px-3">Action By</th>
                      <th className="py-2 px-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {reqHistory.map((h) => (
                      <tr key={h.historyId} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono text-slate-700 whitespace-nowrap">{h.actionTimestamp}</td>
                        <td className="py-2 px-3 text-slate-900 whitespace-nowrap">{formatStepLabel(h.workflowStep)}</td>
                        <td className="py-2 px-3 font-medium text-slate-950 whitespace-nowrap">{h.action}</td>
                        <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                          {h.previousStatus} &rarr; <span className="font-medium text-slate-950">{h.newStatus}</span>
                        </td>
                        <td className="py-2 px-3 text-slate-800 whitespace-nowrap">{h.actionBy}</td>
                        <td className="py-2 px-3 text-slate-700">{h.remarks || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="flex items-center justify-end px-5 py-3 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-100"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
