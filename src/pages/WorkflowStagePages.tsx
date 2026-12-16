import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Edit3,
  Eye,
  Paperclip,
  Plus,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import { ActiveUser, CourierRecord } from '../types/courier';
import {
  formatCurrency,
  formatDisplayDate,
  isBillReceivedHistory,
  isBillReceivedPending,
  isMakePaymentHistory,
  isMakePaymentPending,
  isMgmtApprovalHistory,
  isMgmtApprovalPending,
  isTallyEntryHistory,
  isTallyEntryPending,
} from '../utils/delay';
import {
  canApproveReject,
  canCompleteTally,
  canCreateRequest,
  canMakePayment,
  canRecordOrVerifyBill,
} from '../utils/permissions';
import { exportToExcel, exportToPdf, ExportColumn } from '../utils/exportUtils';
import {
  DelayCell,
  PlanActualDelayBlock,
  PriorityText,
  StatusTag,
} from '../components/StatusTag';
import {
  PaginationBar,
  TableFilterState,
  TableToolbar,
} from '../components/TableToolbar';
import { SmartActionButton, SmartActionType } from '../components/SmartActionButton';

function useFilteredTable(records: CourierRecord[], defaultStatus = '', resetKey = '') {
  const [filters, setFilters] = useState<TableFilterState>({
    search: '',
    status: defaultStatus,
    company: '',
    department: '',
    fromDate: '',
    toDate: '',
  });
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return records.filter((r) => {
      if (
        filters.status &&
        r.overallStatus !== filters.status &&
        r.requestStatus !== filters.status &&
        (r.approvalStatus || (isMgmtApprovalPending(r) ? 'Pending' : '')) !== filters.status &&
        (r.billStatus || (isBillReceivedPending(r) ? 'Pending' : '')) !== filters.status &&
        (r.paymentStatus || (isMakePaymentPending(r) ? 'Pending' : '')) !== filters.status &&
        (r.tallyStatus || (isTallyEntryPending(r) ? 'Pending' : '')) !== filters.status
      ) {
        return false;
      }
      if (filters.company && r.company !== filters.company) return false;
      if (filters.department && r.department !== filters.department) return false;
      if (filters.fromDate && r.requestDate < filters.fromDate) return false;
      if (filters.toDate && r.requestDate > filters.toDate) return false;
      if (q) {
        const hay = [
          r.requestId,
          r.requestBy,
          r.department,
          r.company,
          r.courierCompany,
          r.fromLocation,
          r.toLocation,
          r.receiverName,
          r.receiverMobile,
          r.courierPurpose,
          r.billNumber,
          r.paymentReference,
          r.paymentMode,
          r.tallyVoucherNumber,
          r.trackingNumber,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, filters]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  useEffect(() => {
    if (!resetKey) return;
    setFilters((prev) => ({ ...prev, status: defaultStatus }));
    setPage(1);
  }, [resetKey, defaultStatus]);

  const updateFilters = (next: TableFilterState) => {
    setFilters(next);
    setPage(1);
  };

  return { filters, updateFilters, filtered, paginated, page: safePage, setPage, pageSize };
}

export type WorkflowStageTab = 'pending' | 'history';

function useStageTab(
  initialTab: WorkflowStageTab = 'pending',
  tabSyncKey?: number
): [WorkflowStageTab, (next: WorkflowStageTab) => void] {
  const [activeTab, setActiveTab] = useState<WorkflowStageTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, tabSyncKey]);
  return [activeTab, setActiveTab];
}

export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export function SegmentedTabBar<T extends string>({
  tabs,
  activeTab,
  onChange,
}: {
  tabs: Array<TabItem<T>>;
  activeTab: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-1 gap-1">
      {tabs.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              active
                ? 'bg-white text-sky-900 shadow-sm border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-mono font-semibold ${
                  active ? 'bg-sky-100 text-sky-800' : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function StageTabBar({
  activeTab,
  pendingCount,
  historyCount,
  onChange,
  pendingLabel = 'Pending',
  historyLabel = 'History',
}: {
  activeTab: WorkflowStageTab;
  pendingCount: number;
  historyCount: number;
  onChange: (next: WorkflowStageTab) => void;
  pendingLabel?: string;
  historyLabel?: string;
}) {
  return (
    <SegmentedTabBar
      activeTab={activeTab}
      onChange={onChange}
      tabs={[
        { id: 'pending', label: pendingLabel, count: pendingCount },
        { id: 'history', label: historyLabel, count: historyCount },
      ]}
    />
  );
}

interface CommonStageProps {
  records: CourierRecord[];
  activeUser: ActiveUser;
  companies: string[];
  departments: string[];
  onView: (r: CourierRecord) => void;
}

/* ============================================================================
 * PAGE 3: COURIER REQUEST LIST (STEP 1)
 * ============================================================================ */
export const CourierRequestListPage: React.FC<
  CommonStageProps & {
    onCreateNew: () => void;
    onEditDraft: (r: CourierRecord) => void;
    onSmartAction: (r: CourierRecord, actionType: Exclude<SmartActionType, null>) => void;
  }
> = ({ records, activeUser, companies, departments, onView, onCreateNew, onEditDraft, onSmartAction }) => {
  const { filters, updateFilters, filtered, paginated, page, setPage, pageSize } = useFilteredTable(records);

  const exportCols: ExportColumn<CourierRecord>[] = [
    { header: 'Request ID', accessor: (r) => r.requestId },
    { header: 'Request Date', accessor: (r) => r.requestDate },
    { header: 'Request By', accessor: (r) => r.requestBy },
    { header: 'Department', accessor: (r) => r.department },
    { header: 'Company', accessor: (r) => r.company },
    { header: 'Courier Type', accessor: (r) => r.courierType },
    { header: 'Courier Vendor', accessor: (r) => r.courierCompany },
    { header: 'From', accessor: (r) => r.fromLocation },
    { header: 'To', accessor: (r) => r.toLocation },
    { header: 'Receiver', accessor: (r) => `${r.receiverName} (${r.receiverMobile})` },
    { header: 'Priority', accessor: (r) => r.priority },
    { header: 'Expected Charges', accessor: (r) => r.expectedCourierCharges },
    { header: 'Approval Plan Date', accessor: (r) => r.approvalPlanDate },
    { header: 'Approval Actual Date', accessor: (r) => r.approvalActualDate },
    { header: 'Approval Delay', accessor: (r) => r.approvalDelay ?? '' },
    { header: 'Request Status', accessor: (r) => r.requestStatus },
    { header: 'Overall Status', accessor: (r) => r.overallStatus },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600">
          Register of all employee courier requests with Request Plan, Actual &amp; Delay tracking.
        </p>
        {canCreateRequest(activeUser.role) && (
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-md whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Courier Request</span>
          </button>
        )}
      </div>

      <TableToolbar
        filters={filters}
        onChange={updateFilters}
        statusOptions={['Draft', 'Submitted']}
        companies={companies}
        departments={departments}
        totalCount={filtered.length}
        onExportExcel={() => exportToExcel(filtered, exportCols, 'Pasmin_Courier_Requests', 'Courier Requests')}
        onExportPdf={() => exportToPdf(filtered, exportCols, 'Courier Request List', 'Pasmin_Courier_Requests')}
      />

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-sky-50/70 border-b border-slate-200 text-xs font-semibold text-slate-800">
                <th className="py-2.5 px-3 whitespace-nowrap">Request ID</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Request By / Company</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Courier Type &amp; Vendor</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Route &amp; Receiver</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Priority</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Expected Amt</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Approval Plan / Actual / Delay</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Req Status</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Overall Status</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-500">
                    No courier requests match the current filter criteria.
                  </td>
                </tr>
              ) : (
                paginated.map((r) => (
                  <tr key={r.requestId} className="hover:bg-sky-50/30">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-mono font-semibold text-slate-950">{r.requestId}</div>
                      <div className="text-[11px] font-mono text-slate-500">{formatDisplayDate(r.requestDate)}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-950">{r.requestBy}</div>
                      <div className="text-[11px] text-slate-600">{r.department} · {r.company}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{r.courierType}</div>
                      <div className="text-[11px] text-slate-600">{r.courierCompany}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-slate-900">{r.fromLocation} &rarr; {r.toLocation}</div>
                      <div className="text-[11px] text-slate-600">
                        {r.receiverName} ({r.receiverMobile})
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <PriorityText priority={r.priority} />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-medium text-slate-950 whitespace-nowrap">
                      {formatCurrency(r.expectedCourierCharges)}
                    </td>
                    <td className="py-2.5 px-3">
                      <PlanActualDelayBlock planDate={r.approvalPlanDate || r.requestPlanDate} actualDate={r.approvalActualDate || r.requestActualDate} />
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusTag status={r.requestStatus} />
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusTag status={r.overallStatus} />
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {r.requestStatus === 'Draft' && !r.approvalPlanDate && canCreateRequest(activeUser.role) && (
                          <SmartActionButton
                            record={r}
                            role={activeUser.role}
                            onTrigger={onSmartAction}
                          />
                        )}
                        {r.requestStatus === 'Draft' && !r.approvalPlanDate && canCreateRequest(activeUser.role) && (
                          <button
                            type="button"
                            onClick={() => onEditDraft(r)}
                            title="Edit full request details"
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded hover:bg-slate-100"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onView(r)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={page} pageSize={pageSize} totalItems={filtered.length} onPageChange={setPage} />
      </div>
    </div>
  );
};

/* ============================================================================
 * PAGE 4: MANAGEMENT APPROVAL (STEP 2)
 * ============================================================================ */
export const ManagementApprovalPage: React.FC<
  CommonStageProps & {
    onOpenApproval: (r: CourierRecord) => void;
    initialTab?: WorkflowStageTab;
    tabSyncKey?: number;
  }
> = ({ records, activeUser, companies, departments, onView, onOpenApproval, initialTab = 'pending', tabSyncKey }) => {
  const [activeTab, setActiveTab] = useStageTab(initialTab, tabSyncKey);
  const { pendingRecords, historyRecords } = useMemo(() => ({
    pendingRecords: records.filter(isMgmtApprovalPending),
    historyRecords: records.filter(isMgmtApprovalHistory),
  }), [records]);
  const stageRecords = activeTab === 'pending' ? pendingRecords : historyRecords;
  const { filters, updateFilters, filtered, paginated, page, setPage, pageSize } = useFilteredTable(stageRecords, '', activeTab);
  const allowAction = canApproveReject(activeUser.role);

  const exportCols: ExportColumn<CourierRecord>[] = [
    { header: 'Request ID', accessor: (r) => r.requestId },
    { header: 'Request By', accessor: (r) => r.requestBy },
    { header: 'Company', accessor: (r) => r.company },
    { header: 'Courier Vendor', accessor: (r) => r.courierCompany },
    { header: 'Expected Charges', accessor: (r) => r.expectedCourierCharges },
    { header: 'Approval Plan Date', accessor: (r) => r.approvalPlanDate },
    { header: 'Approval Actual Date', accessor: (r) => r.approvalActualDate },
    { header: 'Approval Delay', accessor: (r) => r.approvalDelay ?? '' },
    { header: 'Approval By', accessor: (r) => r.approvalBy },
    { header: 'Approval Status', accessor: (r) => r.approvalStatus },
    { header: 'Approved Amount', accessor: (r) => r.approvedAmount },
    { header: 'Approval Remarks', accessor: (r) => r.approvalRemarks },
    { header: 'Approval Timestamp', accessor: (r) => r.approvalTimestamp },
  ];

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-600">
        Mgmt Approval queue. Rejected requests stop immediately and require mandatory remarks.
      </p>

      <StageTabBar
        activeTab={activeTab}
        pendingCount={pendingRecords.length}
        historyCount={historyRecords.length}
        onChange={setActiveTab}
      />

      <TableToolbar
        filters={filters}
        onChange={updateFilters}
        statusOptions={activeTab === 'pending' ? ['Pending'] : ['Approved', 'Rejected']}
        companies={companies}
        departments={departments}
        totalCount={filtered.length}
        onExportExcel={() => exportToExcel(filtered, exportCols, 'Pasmin_Management_Approval', 'Management Approval')}
        onExportPdf={() => exportToPdf(filtered, exportCols, 'Management Approval Report', 'Pasmin_Management_Approval')}
      />

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-sky-50/70 border-b border-slate-200 text-xs font-semibold text-slate-800">
                <th className="py-2.5 px-3 whitespace-nowrap">Request ID</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Request Details</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Priority</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Expected / Approved</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Approval Plan / Actual / Delay</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Approval By &amp; Time</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Approval Status</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Remarks</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    No submitted requests found for Management Approval.
                  </td>
                </tr>
              ) : (
                paginated.map((r) => (
                  <tr key={r.requestId} className="hover:bg-sky-50/30">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-950 whitespace-nowrap">
                      {r.requestId}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-950">{r.requestBy} · {r.department}</div>
                      <div className="text-[11px] text-slate-600">{r.courierPurpose}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <PriorityText priority={r.priority} />
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                      <div className="text-slate-700">Exp: {formatCurrency(r.expectedCourierCharges)}</div>
                      <div className="font-semibold text-emerald-800">
                        App: {r.approvedAmount ? formatCurrency(r.approvedAmount) : '—'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <PlanActualDelayBlock planDate={r.approvalPlanDate} actualDate={r.approvalActualDate} />
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="text-slate-900">{r.approvalBy || '—'}</div>
                      <div className="text-[11px] font-mono text-slate-500">{r.approvalTimestamp || ''}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusTag status={r.approvalStatus || 'Pending'} />
                    </td>
                    <td className="py-2.5 px-3 max-w-[200px] truncate text-slate-700" title={r.approvalRemarks}>
                      {r.approvalRemarks || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {allowAction && isMgmtApprovalPending(r) && (
                          <button
                            type="button"
                            onClick={() => onOpenApproval(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Approve / Reject</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onView(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded hover:bg-slate-50"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={page} pageSize={pageSize} totalItems={filtered.length} onPageChange={setPage} />
      </div>
    </div>
  );
};

/* ============================================================================
 * PAGE 5: BILL RECEIVED (STEP 3)
 * ============================================================================ */
export const BillReceivedPage: React.FC<
  CommonStageProps & {
    onOpenBillModal: (r: CourierRecord) => void;
    initialTab?: WorkflowStageTab;
    tabSyncKey?: number;
  }
> = ({ records, activeUser, companies, departments, onView, onOpenBillModal, initialTab = 'pending', tabSyncKey }) => {
  const [activeTab, setActiveTab] = useStageTab(initialTab, tabSyncKey);
  const { pendingRecords, historyRecords } = useMemo(() => ({
    pendingRecords: records.filter(isBillReceivedPending),
    historyRecords: records.filter(isBillReceivedHistory),
  }), [records]);
  const stageRecords = activeTab === 'pending' ? pendingRecords : historyRecords;
  const { filters, updateFilters, filtered, paginated, page, setPage, pageSize } = useFilteredTable(stageRecords, '', activeTab);
  const allowAction = canRecordOrVerifyBill(activeUser.role);

  const exportCols: ExportColumn<CourierRecord>[] = [
    { header: 'Request ID', accessor: (r) => r.requestId },
    { header: 'Courier Vendor', accessor: (r) => r.courierCompany },
    { header: 'Approved Amount', accessor: (r) => r.approvedAmount },
    { header: 'Bill Plan Date', accessor: (r) => r.billPlanDate },
    { header: 'Bill Actual Date', accessor: (r) => r.billActualDate },
    { header: 'Bill Delay', accessor: (r) => r.billDelay ?? '' },
    { header: 'Bill Number', accessor: (r) => r.billNumber },
    { header: 'Bill Date', accessor: (r) => r.billDate },
    { header: 'Bill Amount', accessor: (r) => r.billAmount },
    { header: 'GST Amount', accessor: (r) => r.gstAmount },
    { header: 'Total Bill Amount', accessor: (r) => r.totalBillAmount },
    { header: 'Bill Status', accessor: (r) => r.billStatus },
  ];

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-600">
        Approved courier shipments awaiting vendor bill &amp; copy upload. Saving moves straight to Make Payment.
      </p>

      <StageTabBar
        activeTab={activeTab}
        pendingCount={pendingRecords.length}
        historyCount={historyRecords.length}
        onChange={setActiveTab}
      />

      <TableToolbar
        filters={filters}
        onChange={updateFilters}
        statusOptions={activeTab === 'pending' ? ['Pending'] : ['Received', 'Verified']}
        companies={companies}
        departments={departments}
        totalCount={filtered.length}
        onExportExcel={() => exportToExcel(filtered, exportCols, 'Pasmin_Bill_Received', 'Bill Received')}
        onExportPdf={() => exportToPdf(filtered, exportCols, 'Bill Received Register', 'Pasmin_Bill_Received')}
      />

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-sky-50/70 border-b border-slate-200 text-xs font-semibold text-slate-800">
                <th className="py-2.5 px-3 whitespace-nowrap">Request ID</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Vendor &amp; Company</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Bill Plan / Actual / Delay</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Bill No. &amp; Date</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Base / GST</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Total Bill</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Attachment</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Bill Status</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    No approved courier requests in Bill Received queue.
                  </td>
                </tr>
              ) : (
                paginated.map((r) => (
                  <tr key={r.requestId} className="hover:bg-sky-50/30">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-950 whitespace-nowrap">
                      {r.requestId}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-950">{r.courierCompany}</div>
                      <div className="text-[11px] text-slate-600">{r.company} · App: {formatCurrency(r.approvedAmount)}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <PlanActualDelayBlock planDate={r.billPlanDate} actualDate={r.billActualDate} />
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono">
                      <div className="text-slate-950 font-medium">{r.billNumber || '—'}</div>
                      <div className="text-[11px] text-slate-500">{formatDisplayDate(r.billDate)}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                      <div className="text-slate-800">{r.billAmount ? formatCurrency(r.billAmount) : '—'}</div>
                      <div className="text-[11px] text-slate-500">
                        GST: {r.gstAmount ? formatCurrency(r.gstAmount) : '—'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-800 whitespace-nowrap">
                      {r.totalBillAmount ? formatCurrency(r.totalBillAmount) : '—'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {r.billAttachment ? (
                        r.billAttachment.startsWith('http') ? (
                          <a
                            href={r.billAttachment}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sky-700 hover:underline font-medium"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>Drive File</span>
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-800">
                            <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                            <span className="max-w-[120px] truncate">{r.billAttachment}</span>
                          </span>
                        )
                      ) : (
                        <span className="text-slate-400">Pending</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusTag status={r.billStatus || 'Pending'} />
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {allowAction && isBillReceivedPending(r) && (
                          <button
                            type="button"
                            onClick={() => onOpenBillModal(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>Record Bill</span>
                          </button>
                        )}
                        {Boolean(r.billActualDate) && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 mr-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Done
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onView(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded hover:bg-slate-50"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={page} pageSize={pageSize} totalItems={filtered.length} onPageChange={setPage} />
      </div>
    </div>
  );
};

/* ============================================================================
 * PAGE 6: MAKE PAYMENT (STEP 4)
 * ============================================================================ */
export const MakePaymentPage: React.FC<
  CommonStageProps & {
    onOpenPaymentModal: (r: CourierRecord) => void;
    initialTab?: WorkflowStageTab;
    tabSyncKey?: number;
  }
> = ({ records, activeUser, companies, departments, onView, onOpenPaymentModal, initialTab = 'pending', tabSyncKey }) => {
  const [activeTab, setActiveTab] = useStageTab(initialTab, tabSyncKey);
  const { pendingRecords, historyRecords } = useMemo(() => ({
    pendingRecords: records.filter(isMakePaymentPending),
    historyRecords: records.filter(isMakePaymentHistory),
  }), [records]);
  const stageRecords = activeTab === 'pending' ? pendingRecords : historyRecords;
  const { filters, updateFilters, filtered, paginated, page, setPage, pageSize } = useFilteredTable(stageRecords, '', activeTab);
  const allowAction = canMakePayment(activeUser.role);

  const exportCols: ExportColumn<CourierRecord>[] = [
    { header: 'Request ID', accessor: (r) => r.requestId },
    { header: 'Company', accessor: (r) => r.company },
    { header: 'Vendor', accessor: (r) => r.courierCompany },
    { header: 'Bill Number', accessor: (r) => r.billNumber },
    { header: 'Total Bill Amount', accessor: (r) => r.totalBillAmount },
    { header: 'Payment Plan Date', accessor: (r) => r.paymentPlanDate },
    { header: 'Payment Actual Date', accessor: (r) => r.paymentActualDate },
    { header: 'Payment Delay', accessor: (r) => r.paymentDelay ?? '' },
    { header: 'Payment Mode', accessor: (r) => r.paymentMode },
    { header: 'Payment Date', accessor: (r) => r.paymentDate },
    { header: 'Paid Amount', accessor: (r) => r.paidAmount },
    { header: 'UTR / Ref No.', accessor: (r) => r.paymentReference },
    { header: 'Paid By', accessor: (r) => r.paymentBy },
    { header: 'Payment Status', accessor: (r) => r.paymentStatus },
  ];

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-600">
        Vendor payment release queue. Recording UTR / payment details automatically unlocks Tally Entry.
      </p>

      <StageTabBar
        activeTab={activeTab}
        pendingCount={pendingRecords.length}
        historyCount={historyRecords.length}
        onChange={setActiveTab}
      />

      <TableToolbar
        filters={filters}
        onChange={updateFilters}
        statusOptions={activeTab === 'pending' ? ['Pending'] : ['Paid']}
        companies={companies}
        departments={departments}
        totalCount={filtered.length}
        onExportExcel={() => exportToExcel(filtered, exportCols, 'Pasmin_Make_Payment', 'Make Payment')}
        onExportPdf={() => exportToPdf(filtered, exportCols, 'Make Payment Register', 'Pasmin_Make_Payment')}
      />

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-sky-50/70 border-b border-slate-200 text-xs font-semibold text-slate-800">
                <th className="py-2.5 px-3 whitespace-nowrap">Request ID</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Vendor &amp; Bill No.</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Payment Plan / Actual / Delay</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Mode &amp; UTR / Ref No.</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Bill vs Paid Amt</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Receipt</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Payment Status</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No received bills currently awaiting payment.
                  </td>
                </tr>
              ) : (
                paginated.map((r) => (
                  <tr key={r.requestId} className="hover:bg-sky-50/30">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-950 whitespace-nowrap">
                      {r.requestId}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-950">{r.courierCompany}</div>
                      <div className="text-[11px] font-mono text-slate-600">
                        Bill #{r.billNumber || '—'} · {r.company}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <PlanActualDelayBlock planDate={r.paymentPlanDate} actualDate={r.paymentActualDate} />
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{r.paymentMode || '—'}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {r.paymentReference || 'Pending UTR'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                      <div className="text-slate-600">Bill: {formatCurrency(r.totalBillAmount)}</div>
                      <div className="font-semibold text-emerald-800">
                        Paid: {r.paidAmount ? formatCurrency(r.paidAmount) : '—'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {r.paymentAttachment ? (
                        r.paymentAttachment.startsWith('http') ? (
                          <a
                            href={r.paymentAttachment}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sky-700 hover:underline font-medium"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>Receipt</span>
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-800">
                            <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                            <span className="max-w-[110px] truncate">{r.paymentAttachment}</span>
                          </span>
                        )
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusTag status={r.paymentStatus || 'Pending'} />
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {allowAction && isMakePaymentPending(r) && (
                          <button
                            type="button"
                            onClick={() => onOpenPaymentModal(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Make Payment</span>
                          </button>
                        )}
                        {Boolean(r.paymentActualDate) && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 mr-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Paid
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onView(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded hover:bg-slate-50"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={page} pageSize={pageSize} totalItems={filtered.length} onPageChange={setPage} />
      </div>
    </div>
  );
};

/* ============================================================================
 * PAGE 7: TALLY ENTRY (STEP 5)
 * ============================================================================ */
export const TallyEntryPage: React.FC<
  CommonStageProps & {
    onOpenTallyModal: (r: CourierRecord) => void;
    initialTab?: WorkflowStageTab;
    tabSyncKey?: number;
  }
> = ({ records, activeUser, companies, departments, onView, onOpenTallyModal, initialTab = 'pending', tabSyncKey }) => {
  const [activeTab, setActiveTab] = useStageTab(initialTab, tabSyncKey);
  const { pendingRecords, historyRecords } = useMemo(() => ({
    pendingRecords: records.filter(isTallyEntryPending),
    historyRecords: records.filter(isTallyEntryHistory),
  }), [records]);
  const stageRecords = activeTab === 'pending' ? pendingRecords : historyRecords;
  const { filters, updateFilters, filtered, paginated, page, setPage, pageSize } = useFilteredTable(stageRecords, '', activeTab);
  const allowAction = canCompleteTally(activeUser.role);

  const exportCols: ExportColumn<CourierRecord>[] = [
    { header: 'Request ID', accessor: (r) => r.requestId },
    { header: 'Company', accessor: (r) => r.company },
    { header: 'Vendor', accessor: (r) => r.courierCompany },
    { header: 'Bill Number', accessor: (r) => r.billNumber },
    { header: 'Payment UTR / Ref', accessor: (r) => r.paymentReference },
    { header: 'Paid Amount', accessor: (r) => r.paidAmount },
    { header: 'Tally Plan Date', accessor: (r) => r.tallyPlanDate },
    { header: 'Tally Actual Date', accessor: (r) => r.tallyActualDate },
    { header: 'Tally Delay', accessor: (r) => r.tallyDelay ?? '' },
    { header: 'Voucher No.', accessor: (r) => r.tallyVoucherNumber },
    { header: 'Entry Date', accessor: (r) => r.tallyEntryDate },
    { header: 'Entry By', accessor: (r) => r.tallyEntryBy },
    { header: 'Ledger Name', accessor: (r) => r.ledgerName },
    { header: 'Cost Center', accessor: (r) => r.costCenter },
    { header: 'Tally Amount', accessor: (r) => r.tallyAmount },
    { header: 'Tally Status', accessor: (r) => r.tallyStatus },
  ];

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-600">
        Final accounting posting queue (unlocked after Make Payment). Completing Tally Entry automatically marks the courier request Completed.
      </p>

      <StageTabBar
        activeTab={activeTab}
        pendingCount={pendingRecords.length}
        historyCount={historyRecords.length}
        onChange={setActiveTab}
      />

      <TableToolbar
        filters={filters}
        onChange={updateFilters}
        statusOptions={activeTab === 'pending' ? ['Pending'] : ['Completed']}
        companies={companies}
        departments={departments}
        totalCount={filtered.length}
        onExportExcel={() => exportToExcel(filtered, exportCols, 'Pasmin_Tally_Entry', 'Tally Entry')}
        onExportPdf={() => exportToPdf(filtered, exportCols, 'Tally Entry Register', 'Pasmin_Tally_Entry')}
      />

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-emerald-50/70 border-b border-slate-200 text-xs font-semibold text-slate-800">
                <th className="py-2.5 px-3 whitespace-nowrap">Request ID</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Paid Bill &amp; UTR</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Tally Plan / Actual / Delay</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Voucher No. &amp; Entry Date</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Ledger &amp; Cost Center</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Tally Amount</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Tally Status</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No paid courier bills currently in Tally Entry queue.
                  </td>
                </tr>
              ) : (
                paginated.map((r) => (
                  <tr key={r.requestId} className="hover:bg-emerald-50/20">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-950 whitespace-nowrap">
                      {r.requestId}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-950">{r.courierCompany} · #{r.billNumber}</div>
                      <div className="text-[11px] font-mono text-slate-600">
                        UTR: {r.paymentReference || '—'} · {r.company}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <PlanActualDelayBlock planDate={r.tallyPlanDate} actualDate={r.tallyActualDate} />
                    </td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      <div className="font-medium text-slate-950">{r.tallyVoucherNumber || '—'}</div>
                      <div className="text-[11px] text-slate-500">
                        {formatDisplayDate(r.tallyEntryDate)} {r.tallyEntryBy ? `· ${r.tallyEntryBy}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-slate-900">{r.ledgerName || 'Courier & Postage Expenses'}</div>
                      <div className="text-[11px] font-mono text-slate-500">{r.costCenter || r.department}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-950 whitespace-nowrap">
                      {formatCurrency(r.tallyAmount || r.paidAmount || r.totalBillAmount)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusTag status={r.tallyStatus || 'Pending'} />
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {allowAction && isTallyEntryPending(r) && (
                          <button
                            type="button"
                            onClick={() => onOpenTallyModal(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            <span>Post Tally Entry</span>
                          </button>
                        )}
                        {Boolean(r.tallyActualDate) && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 mr-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Done
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onView(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded hover:bg-slate-50"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={page} pageSize={pageSize} totalItems={filtered.length} onPageChange={setPage} />
      </div>
    </div>
  );
};
