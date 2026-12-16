import React, { useEffect, useState } from 'react';
import { Loader2, Paperclip, Save, Send, Upload, X } from 'lucide-react';
import {
  ActiveUser,
  CourierRecord,
  CourierType,
  DropdownOptions,
  PriorityLevel,
} from '../types/courier';
import { formatDisplayDate, getTodayISO } from '../utils/delay';

interface NewCourierRequestPageProps {
  nextRequestId: string;
  editingRecord: CourierRecord | null;
  activeUser: ActiveUser;
  options: DropdownOptions;
  onUploadFile: (file: File) => Promise<string>;
  onSaveRequest: (
    data: Partial<CourierRecord>,
    mode: 'Draft' | 'Submitted',
    existingRecord: CourierRecord | null
  ) => void;
  onCancelEdit?: () => void;
}

export const NewCourierRequestPage: React.FC<NewCourierRequestPageProps> = ({
  nextRequestId,
  editingRecord,
  activeUser,
  options,
  onUploadFile,
  onSaveRequest,
  onCancelEdit,
}) => {
  const today = getTodayISO();
  const defaultDepartment = options.departments.includes(activeUser.department) ? activeUser.department : options.departments[0] || '';
  const defaultCompany = options.companies.includes(activeUser.company) ? activeUser.company : options.companies[0] || '';
  const defaultVendor = options.vendors[0] || '';
  const defaultCourierType = options.courierTypes[0] || '';
  const defaultPriority = options.priorities[0] || '';

  const withCurrentValue = (values: string[], current: string) =>
    current && !values.includes(current) ? [...values, current] : values;

  const [requestDate, setRequestDate] = useState(today);
  const [requestBy, setRequestBy] = useState(activeUser.name);
  const [department, setDepartment] = useState(defaultDepartment);
  const [company, setCompany] = useState(defaultCompany);
  const [courierType, setCourierType] = useState<CourierType>(defaultCourierType);
  const [courierCompany, setCourierCompany] = useState(defaultVendor);
  const [fromLocation, setFromLocation] = useState('');
  const [toLocation, setToLocation] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [receiverMobile, setReceiverMobile] = useState('');
  const [courierPurpose, setCourierPurpose] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>(defaultPriority);
  const [expectedCourierCharges, setExpectedCourierCharges] = useState<number>(0);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [requestAttachment, setRequestAttachment] = useState('');
  const [requestRemarks, setRequestRemarks] = useState('');

  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editingRecord) {
      setRequestDate(editingRecord.requestDate || today);
      setRequestBy(editingRecord.requestBy);
      setDepartment(editingRecord.department);
      setCompany(editingRecord.company);
      setCourierType(editingRecord.courierType);
      setCourierCompany(editingRecord.courierCompany);
      setFromLocation(editingRecord.fromLocation);
      setToLocation(editingRecord.toLocation);
      setReceiverName(editingRecord.receiverName);
      setReceiverMobile(editingRecord.receiverMobile);
      setCourierPurpose(editingRecord.courierPurpose);
      setPriority(editingRecord.priority);
      setExpectedCourierCharges(editingRecord.expectedCourierCharges);
      setTrackingNumber(editingRecord.trackingNumber || '');
      setRequestAttachment(editingRecord.requestAttachment || '');
      setRequestRemarks(editingRecord.requestRemarks || '');
    } else {
      setRequestDate(today);
      setRequestBy(activeUser.name);
      setDepartment(defaultDepartment);
      setCompany(defaultCompany);
      setCourierType(defaultCourierType);
      setCourierCompany(defaultVendor);
      setFromLocation('');
      setToLocation('');
      setReceiverName('');
      setReceiverMobile('');
      setCourierPurpose('');
      setPriority(defaultPriority);
      setExpectedCourierCharges(0);
      setTrackingNumber('');
      setRequestAttachment('');
      setRequestRemarks('');
    }
    setError('');
  }, [editingRecord, activeUser.name, today]);

  useEffect(() => {
    if (editingRecord) return;
    if (!department && defaultDepartment) setDepartment(defaultDepartment);
    if (!company && defaultCompany) setCompany(defaultCompany);
    if (!courierType && defaultCourierType) setCourierType(defaultCourierType);
    if (!courierCompany && defaultVendor) setCourierCompany(defaultVendor);
    if (!priority && defaultPriority) setPriority(defaultPriority);
  }, [editingRecord, department, company, courierType, courierCompany, priority, defaultDepartment, defaultCompany, defaultCourierType, defaultVendor, defaultPriority]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const link = await onUploadFile(file);
      setRequestAttachment(link);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const validateAndTrigger = (mode: 'Draft' | 'Submitted') => {
    if (!requestBy.trim() || !department || !company || !courierCompany) {
      setError('Please complete Request By, Company, Department, and Courier Vendor.');
      return;
    }
    if (!courierType || !priority) {
      setError('Select Courier Type and Priority.');
      return;
    }
    if (!fromLocation.trim() || !toLocation.trim() || !receiverName.trim()) {
      setError('From Location, To Location, and Receiver Name are required.');
      return;
    }
    if (!/^\+?[0-9\s-]{10,15}$/.test(receiverMobile.trim())) {
      setError('Please enter a valid Receiver Mobile Number (10–15 digits).');
      return;
    }
    if (!courierPurpose.trim()) {
      setError('Courier Purpose is mandatory.');
      return;
    }
    if (mode === 'Submitted' && Number(expectedCourierCharges) <= 0) {
      setError('Expected Courier Charges must be greater than 0 before submitting for approval.');
      return;
    }

    setError('');

    onSaveRequest(
      {
        requestId: editingRecord ? editingRecord.requestId : nextRequestId,
        requestDate,
        requestBy: requestBy.trim(),
        department,
        company,
        courierType,
        courierCompany,
        fromLocation: fromLocation.trim(),
        toLocation: toLocation.trim(),
        receiverName: receiverName.trim(),
        receiverMobile: receiverMobile.trim(),
        courierPurpose: courierPurpose.trim(),
        priority,
        expectedCourierCharges: Number(expectedCourierCharges) || 0,
        trackingNumber: trackingNumber.trim(),
        requestAttachment: requestAttachment.trim(),
        requestRemarks: requestRemarks.trim(),
      },
      mode,
      editingRecord
    );
  };

  const approvalPlanPreview = editingRecord?.createdTimestamp?.slice(0, 10) || today;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-sky-50/60 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-950">
              {editingRecord ? `Edit Courier Request (${editingRecord.requestId})` : 'New Courier Request'}
            </h2>
            <p className="text-xs text-slate-600">
              Submit to automatically route to Mgmt Approval with Plan Date &amp; Delay tracking.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-[11px] text-slate-500">Auto Request ID</div>
              <div className="text-sm font-mono font-bold text-sky-900">
                {editingRecord ? editingRecord.requestId : nextRequestId}
              </div>
            </div>
            {editingRecord && onCancelEdit && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="p-1.5 text-slate-600 hover:text-slate-950 bg-white border border-slate-200 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="p-5 space-y-6">
          {/* Section A: Originator & Classification */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-700 pb-1.5 border-b border-slate-100">
              1. Requestor &amp; Courier Classification
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Request Date *</label>
                <input
                  type="date"
                  value={requestDate}
                  onChange={(e) => setRequestDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Request By *</label>
                {activeUser.role === 'Admin' ? (
                  <select
                    value={requestBy}
                    onChange={(e) => setRequestBy(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                  >
                    {!requestBy && <option value="">-- Select Request By --</option>}
                    {withCurrentValue(options.requestBy, requestBy).map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    readOnly
                    value={requestBy}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md text-slate-800"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Company *</label>
                <select
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                >
                  {!company && <option value="">-- Select Company --</option>}
                  {withCurrentValue(options.companies, company).map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Department *</label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                >
                  {!department && <option value="">-- Select Department --</option>}
                  {withCurrentValue(options.departments, department).map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Courier Type *</label>
                <select
                  value={courierType}
                  onChange={(e) => setCourierType(e.target.value as CourierType)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                >
                  {!courierType && <option value="">-- Select Courier Type --</option>}
                  {withCurrentValue(options.courierTypes, courierType).map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Courier Company / Vendor Name *
                </label>
                <select
                  value={courierCompany}
                  onChange={(e) => setCourierCompany(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                >
                  {!courierCompany && <option value="">-- Select Vendor --</option>}
                  {withCurrentValue(options.vendors, courierCompany).map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Section B: Shipment Route & Receiver */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-700 pb-1.5 border-b border-slate-100">
              2. Dispatch Route, Receiver &amp; Commercial Estimate
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">From Location *</label>
                <input
                  type="text"
                  value={fromLocation}
                  onChange={(e) => setFromLocation(e.target.value)}
                  placeholder="e.g. Ahmedabad Plant"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">To Location *</label>
                <input
                  type="text"
                  value={toLocation}
                  onChange={(e) => setToLocation(e.target.value)}
                  placeholder="e.g. Mumbai Corporate Office"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Receiver Name *</label>
                <input
                  type="text"
                  value={receiverName}
                  onChange={(e) => setReceiverName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Receiver Mobile Number *</label>
                <input
                  type="tel"
                  value={receiverMobile}
                  onChange={(e) => setReceiverMobile(e.target.value)}
                  placeholder="e.g. 9825012345"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Priority *</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                >
                  {!priority && <option value="">-- Select Priority --</option>}
                  {withCurrentValue(options.priorities, priority).map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Expected Courier Charges (INR) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={expectedCourierCharges}
                  onChange={(e) => setExpectedCourierCharges(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Courier Purpose *</label>
                <input
                  type="text"
                  value={courierPurpose}
                  onChange={(e) => setCourierPurpose(e.target.value)}
                  placeholder="Describe documents, material samples, or consignment contents"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tracking Number (Optional)
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="AWB / Consignment No."
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section C: Attachment, Remarks & Auto Approval Plan Date */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-700 pb-1.5 border-b border-slate-100">
              3. Attachment, Remarks &amp; Mgmt Approval Plan Date
            </h3>
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-sky-50/60 border border-sky-200/80 rounded-md text-xs">
              <span className="text-slate-700">
                Submitting sets <strong className="text-slate-950">Approval Plan Date</strong> to the Request Timestamp date and routes directly to <strong className="text-slate-950">Mgmt Approval &rarr; Pending</strong>.
              </span>
              <span className="font-mono font-semibold text-sky-900">
                Approval Plan Date: {formatDisplayDate(approvalPlanPreview)}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Request Attachment (Photo / Document Upload)
                </label>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-sky-900 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 cursor-pointer shrink-0">
                    {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
                    <input
                      type="file"
                      accept=".pdf,image/*,.doc,.docx,.xlsx"
                      onChange={handleFileUpload}
                      disabled={uploading}
                      className="hidden"
                    />
                  </label>
                  <div className="relative flex-1">
                    <Paperclip className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={requestAttachment}
                      onChange={(e) => setRequestAttachment(e.target.value)}
                      placeholder="Google Drive link or attached document name"
                      className="w-full pl-8 pr-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Request Remarks</label>
                <input
                  type="text"
                  value={requestRemarks}
                  onChange={(e) => setRequestRemarks(e.target.value)}
                  placeholder="Special handling, packaging, or delivery instructions..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-md">
              {error}
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              disabled={uploading}
              onClick={() => validateAndTrigger('Draft')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
            >
              <Save className="w-4 h-4 text-slate-600" />
              <span>Save as Draft</span>
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => validateAndTrigger('Submitted')}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-md transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>Submit for Management Approval</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
