import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Paperclip,
  Send,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  ActiveUser,
  CourierRecord,
  DepartmentMaster,
  PaymentMode,
} from '../types/courier';
import {
  evaluateStepDelay,
  formatCurrency,
  formatDisplayDate,
  getTodayISO,
} from '../utils/delay';
import { DelayCell } from './StatusTag';

interface BaseModalProps {
  record: CourierRecord | null;
  activeUser: ActiveUser;
  onClose: () => void;
}

const STEP_LABELS = [
  'Courier Request',
  'Mgmt Approval',
  'Bill Received',
  'Make Payment',
  'Tally Entry',
];

const ModalStepRibbon: React.FC<{ activeStepIndex: number }> = ({ activeStepIndex }) => (
  <div className="shrink-0 flex items-center gap-1.5 px-5 py-2 bg-slate-50 border-b border-slate-200 overflow-x-auto">
    {STEP_LABELS.map((label, idx) => {
      const done = idx < activeStepIndex;
      const current = idx === activeStepIndex;
      return (
        <React.Fragment key={label}>
          <div
            className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${
              done
                ? 'text-emerald-800'
                : current
                ? 'text-sky-900 font-semibold'
                : 'text-slate-400'
            }`}
          >
            {done && <Check className="w-3 h-3 text-emerald-600 shrink-0" />}
            <span>{label}</span>
          </div>
          {idx < STEP_LABELS.length - 1 && (
            <span className="text-slate-300 text-xs select-none">/</span>
          )}
        </React.Fragment>
      );
    })}
  </div>
);

/* ============================================================================
 * STEP 1: QUICK SUBMIT DRAFT MODAL (ONLY PENDING SUBMISSION FIELDS)
 * ============================================================================ */
export interface QuickSubmitPayload {
  expectedCourierCharges: number;
  trackingNumber: string;
  requestAttachment: string;
  requestRemarks: string;
}

export const Step1QuickSubmitModal: React.FC<
  BaseModalProps & {
    onUploadFile: (file: File) => Promise<string>;
    onEditFull: (record: CourierRecord) => void;
    onSubmit: (record: CourierRecord, payload: QuickSubmitPayload) => void;
  }
> = ({ record, activeUser, onUploadFile, onEditFull, onClose, onSubmit }) => {
  const [expectedCharges, setExpectedCharges] = useState<number>(0);
  const [trackingNumber, setTrackingNumber] = useState<string>('');
  const [requestAttachment, setRequestAttachment] = useState<string>('');
  const [requestRemarks, setRequestRemarks] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!record) return;
    setExpectedCharges(record.expectedCourierCharges || 0);
    setTrackingNumber(record.trackingNumber || '');
    setRequestAttachment(record.requestAttachment || '');
    setRequestRemarks(record.requestRemarks || '');
    setError('');
  }, [record]);

  if (!record) return null;

  const today = getTodayISO();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const link = await onUploadFile(file);
      setRequestAttachment(link);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(expectedCharges) <= 0) {
      setError('Expected Courier Charges must be greater than ₹0 to submit.');
      return;
    }
    onSubmit(record, {
      expectedCourierCharges: Number(expectedCharges),
      trackingNumber: trackingNumber.trim(),
      requestAttachment: requestAttachment.trim(),
      requestRemarks: requestRemarks.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg max-h-[92dvh] my-auto bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-5 py-3.5 bg-sky-50/70 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-950">Submit Courier Request</h3>
            <p className="text-xs text-slate-600 font-mono">
              {record.requestId} · {record.fromLocation} &rarr; {record.toLocation}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-500 hover:text-slate-950">
            <X className="w-4 h-4" />
          </button>
        </div>

        <ModalStepRibbon activeStepIndex={0} />

        <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-xs">
            <span className="text-slate-700">
              Vendor: <strong className="text-slate-950">{record.courierCompany}</strong> · Receiver:{' '}
              <strong className="text-slate-950">{record.receiverName}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditFull(record);
              }}
              className="text-sky-700 hover:underline font-medium"
            >
              Edit Full Details
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                Expected Charges (₹) *
              </label>
              <input
                type="number"
                min={1}
                required
                autoFocus
                value={expectedCharges}
                onChange={(e) => setExpectedCharges(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tracking / AWB Number (Optional)
              </label>
              <input
                type="text"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="Enter tracking number if already booked"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Request Attachment (Optional)
            </label>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-sky-900 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 cursor-pointer shrink-0">
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={handleFileChange}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
              <input
                type="text"
                value={requestAttachment}
                onChange={(e) => setRequestAttachment(e.target.value)}
                placeholder="Drive link or filename"
                className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Request Remarks</label>
            <textarea
              rows={2}
              value={requestRemarks}
              onChange={(e) => setRequestRemarks(e.target.value)}
              placeholder="Any final dispatch notes..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
            />
          </div>

          {error && (
            <div className="p-2.5 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-md">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <span className="text-[11px] text-slate-500 font-mono">
              Submitted by {activeUser.name} · {formatDisplayDate(today)}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-md disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit for Approval</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ============================================================================
 * STEP 2: MANAGEMENT APPROVAL / REJECTION MODAL (ONLY UPDATE FIELDS)
 * ============================================================================ */
export interface ApprovalPayload {
  decision: 'Approved' | 'Rejected';
  approvedAmount: number;
  approvalActualDate: string;
  approvalRemarks: string;
}

export const ApprovalActionModal: React.FC<
  BaseModalProps & {
    onSubmit: (record: CourierRecord, payload: ApprovalPayload) => void;
  }
> = ({ record, activeUser, onClose, onSubmit }) => {
  const [decision, setDecision] = useState<'Approved' | 'Rejected'>('Approved');
  const [approvedAmount, setApprovedAmount] = useState<number>(0);
  const [approvalRemarks, setApprovalRemarks] = useState<string>('');
  const [error, setError] = useState<string>('');

  const today = getTodayISO();

  useEffect(() => {
    if (!record) return;
    setDecision('Approved');
    setApprovedAmount(record.expectedCourierCharges || 0);
    setApprovalRemarks('');
    setError('');
  }, [record]);

  if (!record) return null;

  const actualDate = record.approvalActualDate || today;
  const diffFromExpected = approvedAmount - (record.expectedCourierCharges || 0);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (decision === 'Rejected' && !approvalRemarks.trim()) {
      setError('Rejection remarks are mandatory when rejecting a courier request.');
      return;
    }
    if (decision === 'Approved' && approvedAmount <= 0) {
      setError('Approved amount must be greater than ₹0.');
      return;
    }
    setError('');
    onSubmit(record, {
      decision,
      approvedAmount: decision === 'Approved' ? Number(approvedAmount) : 0,
      approvalActualDate: actualDate,
      approvalRemarks: approvalRemarks.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg max-h-[92dvh] my-auto bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-5 py-3.5 bg-sky-50/70 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-950">Mgmt Approval</h3>
            <p className="text-xs text-slate-600 font-mono">
              {record.requestId} · {record.requestBy} · {record.courierCompany}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-500 hover:text-slate-950">
            <X className="w-4 h-4" />
          </button>
        </div>

        <ModalStepRibbon activeStepIndex={1} />

        <form onSubmit={handleFormSubmit} className="min-h-0 flex-1 overflow-y-auto p-5 space-y-4">
          {/* Compact Context Strip */}
          <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-md text-xs">
            <div>
              <div className="text-[11px] text-slate-500">Expected Amount</div>
              <div className="font-mono font-semibold text-slate-950">
                {formatCurrency(record.expectedCourierCharges)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Approval Plan Date</div>
              <div className="font-mono font-semibold text-slate-950">
                {formatDisplayDate(record.approvalPlanDate)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Auto Delay</div>
              <DelayCell planDate={record.approvalPlanDate} actualDate={actualDate} />
            </div>
          </div>

          {/* ONLY THE UPDATE FIELDS FOR STEP 2 */}
          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              1. Approval Decision *
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDecision('Approved');
                  setError('');
                }}
                className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold rounded-md border transition-colors ${
                  decision === 'Approved'
                    ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Approve</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDecision('Rejected');
                  setError('');
                }}
                className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-semibold rounded-md border transition-colors ${
                  decision === 'Rejected'
                    ? 'bg-rose-50 border-rose-600 text-rose-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <XCircle className="w-4 h-4" />
                <span>Reject</span>
              </button>
            </div>
          </div>

          {decision === 'Approved' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-800">
                  2. Approved Amount (₹) *
                </label>
                {diffFromExpected !== 0 && (
                  <span
                    className={`text-[11px] font-mono ${
                      diffFromExpected > 0 ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {diffFromExpected > 0 ? `+₹${diffFromExpected}` : `-₹${Math.abs(diffFromExpected)}`}
                  </span>
                )}
              </div>
              <input
                type="number"
                min={1}
                required
                autoFocus
                value={approvedAmount}
                onChange={(e) => setApprovedAmount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono font-semibold bg-white border border-slate-300 rounded-md focus:border-emerald-600 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-800 mb-1">
              {decision === 'Approved' ? '4. Approval Remarks (Optional)' : '2. Rejection Remarks * (Mandatory)'}
            </label>
            <textarea
              rows={3}
              required={decision === 'Rejected'}
              autoFocus={decision === 'Rejected'}
              value={approvalRemarks}
              onChange={(e) => setApprovalRemarks(e.target.value)}
              placeholder={
                decision === 'Rejected'
                  ? 'State exact reason for rejecting this request...'
                  : 'Optional instructions for dispatch or accounts...'
              }
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
            />
          </div>

          {error && (
            <div className="p-2.5 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-md">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <span className="text-[11px] text-slate-500 font-mono">
              By {activeUser.name} · Actual Date auto-logged ({formatDisplayDate(actualDate)})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`px-4 py-2 text-xs font-semibold text-white rounded-md transition-colors ${
                  decision === 'Approved'
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-rose-700 hover:bg-rose-800'
                }`}
              >
                {decision === 'Approved' ? 'Approve & Move to Bill' : 'Reject & Stop Request'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ============================================================================
 * STEP 3: BILL RECEIVED MODAL (ONLY BILL UPDATE FIELDS)
 * ============================================================================ */
export interface BillReceivedPayload {
  billActualDate: string;
  billNumber: string;
  billDate: string;
  billAmount: number;
  gstAmount: number;
  totalBillAmount: number;
  billAttachment: string;
  billRemarks: string;
}

export const BillReceivedModal: React.FC<
  BaseModalProps & {
    onUploadFile: (file: File) => Promise<string>;
    onSubmit: (record: CourierRecord, payload: BillReceivedPayload) => void;
  }
> = ({ record, activeUser, onUploadFile, onClose, onSubmit }) => {
  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState(getTodayISO());
  const [billAmount, setBillAmount] = useState<number>(0);
  const [gstAmount, setGstAmount] = useState<number>(0);
  const [billAttachment, setBillAttachment] = useState('');
  const [billRemarks, setBillRemarks] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const today = getTodayISO();

  useEffect(() => {
    if (!record) return;
    setBillNumber(record.billNumber || '');
    setBillDate(record.billDate || today);
    const base = record.billAmount || Math.round((record.approvedAmount || record.expectedCourierCharges) / 1.18);
    const gst = record.gstAmount || Math.round(base * 0.18);
    setBillAmount(base);
    setGstAmount(gst);
    setBillAttachment(record.billAttachment || '');
    setBillRemarks(record.billRemarks || '');
    setError('');
  }, [record, today]);

  if (!record) return null;

  const billActualDate = record.billActualDate || today;
  const totalBillAmount = Math.round((Number(billAmount) + Number(gstAmount)) * 100) / 100;
  const variance = totalBillAmount - (record.approvedAmount || 0);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const link = await onUploadFile(file);
      setBillAttachment(link);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload bill attachment.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!billNumber.trim()) {
      setError('Bill Number is mandatory.');
      return;
    }
    if (!billAttachment.trim()) {
      setError('Bill Attachment (PDF or Image) is mandatory.');
      return;
    }
    if (totalBillAmount <= 0) {
      setError('Total Bill Amount must be greater than ₹0.');
      return;
    }
    onSubmit(record, {
      billActualDate,
      billNumber: billNumber.trim(),
      billDate,
      billAmount: Number(billAmount),
      gstAmount: Number(gstAmount),
      totalBillAmount,
      billAttachment: billAttachment.trim(),
      billRemarks: billRemarks.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-xl max-h-[92dvh] my-auto bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-5 py-3.5 bg-sky-50/70 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-950">Update Bill Received</h3>
            <p className="text-xs text-slate-600 font-mono">
              {record.requestId} · {record.courierCompany}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-500 hover:text-slate-950">
            <X className="w-4 h-4" />
          </button>
        </div>

        <ModalStepRibbon activeStepIndex={2} />

        <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto p-5 space-y-4">
          {/* Compact Context Strip */}
          <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-md text-xs">
            <div>
              <div className="text-[11px] text-slate-500">Approved Amount</div>
              <div className="font-mono font-semibold text-slate-950">
                {formatCurrency(record.approvedAmount)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Bill Plan Date</div>
              <div className="font-mono font-semibold text-slate-950">
                {formatDisplayDate(record.billPlanDate)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Bill Delay</div>
              <DelayCell planDate={record.billPlanDate} actualDate={billActualDate} />
            </div>
          </div>

          {/* ONLY THE UPDATE FIELDS FOR STEP 3 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">1. Bill Number *</label>
              <input
                type="text"
                required
                autoFocus
                value={billNumber}
                onChange={(e) => setBillNumber(e.target.value)}
                placeholder="Vendor Invoice No."
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">2. Bill Date *</label>
              <input
                type="date"
                required
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">3. Bill Amt (₹) *</label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={billAmount}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setBillAmount(val);
                  setGstAmount(Math.round(val * 0.18 * 100) / 100);
                }}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">4. GST (₹)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={gstAmount}
                onChange={(e) => setGstAmount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-800">Total Bill</label>
                {variance !== 0 && (
                  <span
                    className={`text-[10px] font-mono ${
                      variance > 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {variance > 0 ? `+₹${variance}` : `-₹${Math.abs(variance)}`}
                  </span>
                )}
              </div>
              <div className="px-3 py-2 text-sm font-mono font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md">
                {formatCurrency(totalBillAmount)}
              </div>
            </div>
          </div>

          {/* Bill Attachment */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-800">
              5. Upload Bill Copy (PDF / Image) *
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-900 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 cursor-pointer shrink-0">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>{uploading ? 'Uploading...' : 'Select PDF / Image'}</span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={handleFileChange}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
              <input
                type="text"
                value={billAttachment}
                onChange={(e) => setBillAttachment(e.target.value)}
                placeholder="Uploaded Drive URL or bill filename"
                className="flex-1 min-w-[180px] px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              6. Bill Remarks (Optional)
            </label>
            <input
              type="text"
              value={billRemarks}
              onChange={(e) => setBillRemarks(e.target.value)}
              placeholder="Invoice notes or POD ref..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
            />
          </div>

          {error && (
            <div className="p-2.5 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-md">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <span className="text-[11px] text-slate-500 font-mono">
              By {activeUser.name} · Actual Date: {formatDisplayDate(billActualDate)}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-md disabled:opacity-60"
              >
                Save &amp; Move to Make Payment
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ============================================================================
 * STEP 4: MAKE PAYMENT MODAL (ONLY PAYMENT UPDATE FIELDS)
 * ============================================================================ */
export interface MakePaymentPayload {
  paymentActualDate: string;
  paymentMode: Exclude<PaymentMode, ''>;
  paymentReference: string;
  paymentDate: string;
  paidAmount: number;
  paymentAttachment: string;
  paymentRemarks: string;
}

export const MakePaymentModal: React.FC<
  BaseModalProps & {
    paymentModes: string[];
    onUploadFile: (file: File) => Promise<string>;
    onSubmit: (record: CourierRecord, payload: MakePaymentPayload) => void;
  }
> = ({ record, activeUser, paymentModes, onUploadFile, onClose, onSubmit }) => {
  const [paymentMode, setPaymentMode] = useState<Exclude<PaymentMode, ''>>(paymentModes[0] || '');
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentAttachment, setPaymentAttachment] = useState('');
  const [paymentRemarks, setPaymentRemarks] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const today = getTodayISO();

  useEffect(() => {
    if (!record) return;
    setPaymentMode(record.paymentMode || paymentModes[0] || '');
    setPaymentDate(record.paymentDate || today);
    setPaidAmount(record.paidAmount || record.totalBillAmount || record.approvedAmount || 0);
    setPaymentReference(record.paymentReference || '');
    setPaymentAttachment(record.paymentAttachment || '');
    setPaymentRemarks(record.paymentRemarks || '');
    setError('');
  }, [record, today]);

  useEffect(() => {
    if (record && !paymentMode && paymentModes[0]) {
      setPaymentMode(paymentModes[0]);
    }
  }, [record, paymentMode, paymentModes]);

  if (!record) return null;

  const actualDate = record.paymentActualDate || paymentDate || today;
  const variance = paidAmount - (record.totalBillAmount || 0);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const link = await onUploadFile(file);
      setPaymentAttachment(link);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload payment receipt.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentMode) {
      setError('Select a Payment Mode.');
      return;
    }
    if (paidAmount <= 0) {
      setError('Paid Amount must be greater than ₹0.');
      return;
    }
    if (!paymentReference.trim()) {
      setError('UTR / Transaction Reference No. is mandatory.');
      return;
    }
    onSubmit(record, {
      paymentActualDate: actualDate,
      paymentMode,
      paymentReference: paymentReference.trim(),
      paymentDate,
      paidAmount: Number(paidAmount),
      paymentAttachment: paymentAttachment.trim(),
      paymentRemarks: paymentRemarks.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-xl max-h-[92dvh] my-auto bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-5 py-3.5 bg-sky-50/70 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-950">Update Make Payment</h3>
            <p className="text-xs text-slate-600 font-mono">
              {record.requestId} · Bill #{record.billNumber} · {record.courierCompany}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-500 hover:text-slate-950">
            <X className="w-4 h-4" />
          </button>
        </div>

        <ModalStepRibbon activeStepIndex={3} />

        <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto p-5 space-y-4">
          {/* Compact Context Strip */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2 text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <div className="text-[11px] text-slate-500">Total Bill Amount</div>
                <div className="font-mono font-semibold text-emerald-800">
                  {formatCurrency(record.totalBillAmount)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Payment Plan Date</div>
                <div className="font-mono font-semibold text-slate-950">
                  {formatDisplayDate(record.paymentPlanDate)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Payment Delay</div>
                <DelayCell planDate={record.paymentPlanDate} actualDate={actualDate} />
              </div>
            </div>
            {record.billAttachment && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                  <span className="truncate max-w-[260px] font-mono">{record.billAttachment}</span>
                </span>
                {record.billAttachment.startsWith('http') && (
                  <a
                    href={record.billAttachment}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sky-700 font-semibold hover:underline shrink-0"
                  >
                    <span>Open Bill</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* ONLY THE UPDATE FIELDS FOR STEP 4: MAKE PAYMENT */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                1. Payment Mode *
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as Exclude<PaymentMode, ''>)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
              >
                {!paymentMode && <option value="">-- Select Payment Mode --</option>}
                {paymentMode && !paymentModes.includes(paymentMode) && (
                  <option value={paymentMode}>{paymentMode}</option>
                )}
                {paymentModes.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                2. Payment Date *
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-800">
                  3. Paid Amount (₹) *
                </label>
                {variance !== 0 && (
                  <span
                    className={`text-[11px] font-mono ${
                      variance > 0 ? 'text-rose-700' : 'text-amber-700'
                    }`}
                  >
                    {variance > 0 ? `+₹${variance}` : `-₹${Math.abs(variance)}`}
                  </span>
                )}
              </div>
              <input
                type="number"
                min={1}
                step="0.01"
                required
                value={paidAmount}
                onChange={(e) => setPaidAmount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono font-semibold bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                4. UTR / Transaction Ref No. *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="e.g. HDFCN26345901122 / Cheque No."
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                5. Payment Receipt (Optional)
              </label>
              <div className="flex items-center gap-1.5">
                <label className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-sky-900 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 cursor-pointer shrink-0">
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>{uploading ? '...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={handleFileChange}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={paymentAttachment}
                  onChange={(e) => setPaymentAttachment(e.target.value)}
                  placeholder="Optional UTR slip"
                  className="w-full min-w-0 px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              6. Payment Remarks (Optional)
            </label>
            <input
              type="text"
              value={paymentRemarks}
              onChange={(e) => setPaymentRemarks(e.target.value)}
              placeholder="Bank account, batch reference, or TDS notes..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
            />
          </div>

          {error && (
            <div className="p-2.5 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-md">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <span className="text-[11px] text-slate-500 font-mono">
              By {activeUser.name} · Moves to Tally Entry
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-md disabled:opacity-60"
              >
                Confirm Payment &amp; Move to Tally
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ============================================================================
 * STEP 4: TALLY ENTRY MODAL (ONLY TALLY VOUCHER UPDATE FIELDS)
 * ============================================================================ */
export interface TallyEntryPayload {
  tallyActualDate: string;
  tallyVoucherNumber: string;
  tallyEntryDate: string;
  ledgerName: string;
  costCenter: string;
  tallyAmount: number;
  tallyAttachment: string;
  tallyRemarks: string;
}

export const TallyEntryModal: React.FC<
  BaseModalProps & {
    departments: DepartmentMaster[];
    defaultLedgerName: string;
    onUploadFile: (file: File) => Promise<string>;
    onSubmit: (record: CourierRecord, payload: TallyEntryPayload) => void;
  }
> = ({ record, activeUser, departments, defaultLedgerName, onUploadFile, onClose, onSubmit }) => {
  const [tallyVoucherNumber, setTallyVoucherNumber] = useState('');
  const [tallyEntryDate, setTallyEntryDate] = useState(getTodayISO());
  const [ledgerName, setLedgerName] = useState(defaultLedgerName);
  const [costCenter, setCostCenter] = useState('');
  const [tallyAmount, setTallyAmount] = useState<number>(0);
  const [tallyAttachment, setTallyAttachment] = useState('');
  const [tallyRemarks, setTallyRemarks] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!record) return;
    setTallyEntryDate(record.tallyEntryDate || getTodayISO());
    setTallyVoucherNumber(record.tallyVoucherNumber || '');
    setLedgerName(record.ledgerName || defaultLedgerName);
    const matchingDept = departments.find((d) => d.departmentName === record.department);
    setCostCenter(record.costCenter || matchingDept?.costCenterCode || record.department);
    setTallyAmount(record.tallyAmount || record.paidAmount || record.totalBillAmount || 0);
    setTallyAttachment(record.tallyAttachment || '');
    setTallyRemarks(record.tallyRemarks || '');
    setError('');
  }, [record, departments, defaultLedgerName]);

  if (!record) return null;

  const actualDate = record.tallyActualDate || tallyEntryDate;
  const delayPreview = evaluateStepDelay(record.tallyPlanDate, actualDate);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const link = await onUploadFile(file);
      setTallyAttachment(link);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload Tally attachment.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tallyVoucherNumber.trim()) {
      setError('Tally Voucher Number is mandatory.');
      return;
    }
    if (!ledgerName.trim()) {
      setError('Ledger Name is mandatory.');
      return;
    }
    if (tallyAmount <= 0) {
      setError('Tally Amount must be greater than ₹0.');
      return;
    }
    onSubmit(record, {
      tallyActualDate: actualDate,
      tallyVoucherNumber: tallyVoucherNumber.trim(),
      tallyEntryDate,
      ledgerName: ledgerName.trim(),
      costCenter: costCenter.trim(),
      tallyAmount: Number(tallyAmount),
      tallyAttachment: tallyAttachment.trim(),
      tallyRemarks: tallyRemarks.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-xl max-h-[92dvh] my-auto bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between px-5 py-3.5 bg-emerald-50/70 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-950">Update Tally Entry</h3>
            <p className="text-xs text-slate-600 font-mono">
              {record.requestId} · Bill #{record.billNumber} · UTR {record.paymentReference || '—'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-500 hover:text-slate-950">
            <X className="w-4 h-4" />
          </button>
        </div>

        <ModalStepRibbon activeStepIndex={4} />

        <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto p-5 space-y-4">
          {/* Compact Context Strip */}
          <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-md text-xs">
            <div>
              <div className="text-[11px] text-slate-500">Paid Amount ({record.paymentMode || 'Paid'})</div>
              <div className="font-mono font-semibold text-emerald-800">
                {formatCurrency(record.paidAmount || record.totalBillAmount)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Tally Plan Date</div>
              <div className="font-mono font-semibold text-slate-950">
                {formatDisplayDate(record.tallyPlanDate)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Tally Delay</div>
              <div className="font-mono font-semibold text-slate-950">
                {delayPreview.label || '0 Days'}
              </div>
            </div>
          </div>

          {/* ONLY THE UPDATE FIELDS FOR STEP 4 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                1. Tally Voucher Number *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={tallyVoucherNumber}
                onChange={(e) => setTallyVoucherNumber(e.target.value)}
                placeholder="e.g. JV/26-27/1250"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                2. Tally Entry Date *
              </label>
              <input
                type="date"
                required
                value={tallyEntryDate}
                onChange={(e) => setTallyEntryDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                3. Ledger Name *
              </label>
              <input
                type="text"
                required
                value={ledgerName}
                onChange={(e) => setLedgerName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                4. Cost Center / Dept *
              </label>
              <input
                type="text"
                required
                value={costCenter}
                onChange={(e) => setCostCenter(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                5. Tally Amount (₹) *
              </label>
              <input
                type="number"
                min={1}
                step="0.01"
                required
                value={tallyAmount}
                onChange={(e) => setTallyAmount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono font-semibold bg-white border border-slate-300 rounded-md focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                6. Voucher Attachment (Optional)
              </label>
              <div className="flex items-center gap-1.5">
                <label className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-sky-900 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 cursor-pointer shrink-0">
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>{uploading ? '...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={handleFileChange}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={tallyAttachment}
                  onChange={(e) => setTallyAttachment(e.target.value)}
                  placeholder="Optional link/file"
                  className="w-full min-w-0 px-2.5 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              7. Tally Remarks (Optional)
            </label>
            <input
              type="text"
              value={tallyRemarks}
              onChange={(e) => setTallyRemarks(e.target.value)}
              placeholder="Voucher narration or reference..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-emerald-600 focus:outline-none"
            />
          </div>

          {error && (
            <div className="p-2.5 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-md">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <span className="text-[11px] text-slate-500 font-mono">
              By {activeUser.name} · Marks Request Completed
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md disabled:opacity-60"
              >
                Complete Tally Entry
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
