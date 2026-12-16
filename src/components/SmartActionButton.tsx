import React from 'react';
import {
  ClipboardCheck,
  CreditCard,
  Receipt,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { CourierRecord, UserRole } from '../types/courier';
import {
  canApproveReject,
  canCompleteTally,
  canCreateRequest,
  canMakePayment,
  canRecordOrVerifyBill,
} from '../utils/permissions';

import {
  deriveWorkflowMeta,
  isBillReceivedPending,
  isMakePaymentPending,
  isMgmtApprovalPending,
  isTallyEntryPending,
} from '../utils/delay';

export type SmartActionType =
  | 'submit_draft'
  | 'approve_reject'
  | 'record_bill'
  | 'make_payment'
  | 'complete_tally'
  | null;

export function getNextStepAction(
  record: CourierRecord,
  role: UserRole
): { type: SmartActionType; label: string; tone: 'blue' | 'green' } | null {
  const overall = record.overallStatus || deriveWorkflowMeta(record).overallStatus;
  if (overall === 'Completed' || overall === 'Rejected' || record.approvalStatus === 'Rejected') {
    return null;
  }

  // Step 1: Courier Request
  if (record.requestStatus === 'Draft' && !record.approvalPlanDate && !record.approvalActualDate) {
    if (!canCreateRequest(role)) return null;
    return { type: 'submit_draft', label: 'Submit Request', tone: 'blue' };
  }

  // Step 2: Mgmt Approval
  if (isMgmtApprovalPending(record)) {
    if (!canApproveReject(role)) return null;
    return { type: 'approve_reject', label: 'Approve / Reject', tone: 'blue' };
  }

  // Step 3: Bill Received
  if (isBillReceivedPending(record)) {
    if (!canRecordOrVerifyBill(role)) return null;
    return { type: 'record_bill', label: 'Update Bill', tone: 'blue' };
  }

  // Step 4: Make Payment
  if (isMakePaymentPending(record)) {
    if (!canMakePayment(role)) return null;
    return { type: 'make_payment', label: 'Make Payment', tone: 'blue' };
  }

  // Step 5: Tally Entry
  if (isTallyEntryPending(record)) {
    if (!canCompleteTally(role)) return null;
    return { type: 'complete_tally', label: 'Update Tally', tone: 'green' };
  }

  return null;
}

interface SmartActionButtonProps {
  record: CourierRecord;
  role: UserRole;
  onTrigger: (record: CourierRecord, actionType: Exclude<SmartActionType, null>) => void;
}

export const SmartActionButton: React.FC<SmartActionButtonProps> = ({
  record,
  role,
  onTrigger,
}) => {
  const next = getNextStepAction(record, role);
  if (!next || !next.type) return null;

  const Icon =
    next.type === 'submit_draft'
      ? Send
      : next.type === 'approve_reject'
      ? ShieldCheck
      : next.type === 'record_bill'
      ? Receipt
      : next.type === 'make_payment'
      ? CreditCard
      : ClipboardCheck;

  const btnStyle =
    next.tone === 'green'
      ? 'text-white bg-emerald-700 hover:bg-emerald-800'
      : 'text-white bg-sky-700 hover:bg-sky-800';

  return (
    <button
      type="button"
      onClick={() => onTrigger(record, next.type!)}
      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${btnStyle}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{next.label}</span>
    </button>
  );
};
