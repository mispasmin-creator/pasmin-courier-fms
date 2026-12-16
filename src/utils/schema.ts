import {
  AppSetting,
  ApprovalMaster,
  ApprovalStatus,
  BillStatus,
  CompanyMaster,
  CourierRecord,
  CourierType,
  DepartmentMaster,
  EmployeeMaster,
  OverallStatus,
  PaymentMode,
  PaymentStatus,
  PriorityLevel,
  RequestStatus,
  TallyStatus,
  UserRole,
  VendorMaster,
  WorkflowHistoryEntry,
  WorkflowStepName,
} from '../types/courier';
import { recalculateRecordDelays } from './delay';

export const SHEET_NAMES = {
  COURIER_MASTER: 'Courier Master',
  EMPLOYEE_MASTER: 'Employee Master',
  VENDOR_MASTER: 'Courier Vendor Master',
  COMPANY_MASTER: 'Company Master',
  DEPARTMENT_MASTER: 'Department Master',
  APPROVAL_MASTER: 'Approval Master',
  WORKFLOW_HISTORY: 'Workflow History',
  SETTINGS: 'Settings',
} as const;

export const COURIER_MASTER_HEADERS: string[] = [
  // Basic Information (15)
  'Request ID',
  'Request Date',
  'Request By',
  'Department',
  'Company',
  'Courier Type',
  'Courier Company',
  'From Location',
  'To Location',
  'Receiver Name',
  'Receiver Mobile',
  'Courier Purpose',
  'Priority',
  'Expected Courier Charges',
  'Tracking Number',
  // Step 1 – Courier Request (6)
  'Request Plan Date',
  'Request Actual Date',
  'Request Delay',
  'Request Attachment',
  'Request Remarks',
  'Request Status',
  // Step 2 – Management Approval (8)
  'Approval Plan Date',
  'Approval Actual Date',
  'Approval Delay',
  'Approval By',
  'Approval Status',
  'Approved Amount',
  'Approval Remarks',
  'Approval Timestamp',
  // Step 3 – Bill Received (13)
  'Bill Plan Date',
  'Bill Actual Date',
  'Bill Delay',
  'Bill Number',
  'Bill Date',
  'Bill Amount',
  'GST Amount',
  'Total Bill Amount',
  'Bill Attachment',
  'Bill Verified By',
  'Bill Verification Date',
  'Bill Status',
  'Bill Remarks',
  // Step 4 – Make Payment (11)
  'Payment Plan Date',
  'Payment Actual Date',
  'Payment Delay',
  'Payment Mode',
  'Payment Reference No',
  'Payment Date',
  'Paid Amount',
  'Payment By',
  'Payment Attachment',
  'Payment Status',
  'Payment Remarks',
  // Step 5 – Tally Entry (12)
  'Tally Plan Date',
  'Tally Actual Date',
  'Tally Delay',
  'Tally Voucher Number',
  'Tally Entry Date',
  'Tally Entry By',
  'Ledger Name',
  'Cost Center',
  'Tally Amount',
  'Tally Attachment',
  'Tally Status',
  'Tally Remarks',
  // Overall Tracking (8)
  'Current Workflow Step',
  'Overall Status',
  'Total Workflow Delay',
  'Created By',
  'Created Timestamp',
  'Last Updated By',
  'Last Updated Timestamp',
  'Final Completion Date',
];

export const EMPLOYEE_MASTER_HEADERS = [
  'Employee ID',
  'Employee Name',
  'Email',
  'Department',
  'Company',
  'Role',
  'Mobile',
  'Status',
];

export const VENDOR_MASTER_HEADERS = [
  'Vendor ID',
  'Vendor Name',
  'Contact Person',
  'Mobile',
  'Email',
  'GST Number',
  'Default SLA Days',
  'Status',
];

export const COMPANY_MASTER_HEADERS = [
  'Company ID',
  'Company Name',
  'Code',
  'Location',
  'GSTIN',
  'Status',
];

export const DEPARTMENT_MASTER_HEADERS = [
  'Department ID',
  'Department Name',
  'Cost Center Code',
  'HOD Name',
  'Status',
];

export const APPROVAL_MASTER_HEADERS = [
  'Approver ID',
  'Approver Name',
  'Email',
  'Role',
  'Max Approval Limit',
  'Company Scope',
  'Status',
];

export const WORKFLOW_HISTORY_HEADERS = [
  'History ID',
  'Request ID',
  'Workflow Step',
  'Action',
  'Previous Status',
  'New Status',
  'Action By',
  'Action Date',
  'Action Timestamp',
  'Remarks',
];

export const SETTINGS_HEADERS = [
  'Setting Key',
  'Setting Value',
  'Category',
  'Description',
];

export const ALL_SHEET_DEFINITIONS: Array<{ name: string; headers: string[] }> = [
  { name: SHEET_NAMES.COURIER_MASTER, headers: COURIER_MASTER_HEADERS },
  { name: SHEET_NAMES.EMPLOYEE_MASTER, headers: EMPLOYEE_MASTER_HEADERS },
  { name: SHEET_NAMES.VENDOR_MASTER, headers: VENDOR_MASTER_HEADERS },
  { name: SHEET_NAMES.COMPANY_MASTER, headers: COMPANY_MASTER_HEADERS },
  { name: SHEET_NAMES.DEPARTMENT_MASTER, headers: DEPARTMENT_MASTER_HEADERS },
  { name: SHEET_NAMES.APPROVAL_MASTER, headers: APPROVAL_MASTER_HEADERS },
  { name: SHEET_NAMES.WORKFLOW_HISTORY, headers: WORKFLOW_HISTORY_HEADERS },
  { name: SHEET_NAMES.SETTINGS, headers: SETTINGS_HEADERS },
];

const toNum = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const toNullableNum = (v: unknown): number | null => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const toStr = (v: unknown): string => (v === null || v === undefined ? '' : String(v).trim());

export function courierRecordToRow(r: CourierRecord): (string | number)[] {
  const rec = recalculateRecordDelays(r);
  return [
    rec.requestId,
    rec.requestDate,
    rec.requestBy,
    rec.department,
    rec.company,
    rec.courierType,
    rec.courierCompany,
    rec.fromLocation,
    rec.toLocation,
    rec.receiverName,
    rec.receiverMobile,
    rec.courierPurpose,
    rec.priority,
    rec.expectedCourierCharges,
    rec.trackingNumber,
    rec.requestPlanDate,
    rec.requestActualDate,
    rec.requestDelay === null ? '' : rec.requestDelay,
    rec.requestAttachment,
    rec.requestRemarks,
    rec.requestStatus,
    rec.approvalPlanDate,
    rec.approvalActualDate,
    rec.approvalDelay === null ? '' : rec.approvalDelay,
    rec.approvalBy,
    rec.approvalStatus,
    rec.approvedAmount,
    rec.approvalRemarks,
    rec.approvalTimestamp,
    rec.billPlanDate,
    rec.billActualDate,
    rec.billDelay === null ? '' : rec.billDelay,
    rec.billNumber,
    rec.billDate,
    rec.billAmount,
    rec.gstAmount,
    rec.totalBillAmount,
    rec.billAttachment,
    rec.billVerifiedBy,
    rec.billVerificationDate,
    rec.billStatus,
    rec.billRemarks,
    rec.paymentPlanDate,
    rec.paymentActualDate,
    rec.paymentDelay === null ? '' : rec.paymentDelay,
    rec.paymentMode,
    rec.paymentReference,
    rec.paymentDate,
    rec.paidAmount,
    rec.paymentBy,
    rec.paymentAttachment,
    rec.paymentStatus,
    rec.paymentRemarks,
    rec.tallyPlanDate,
    rec.tallyActualDate,
    rec.tallyDelay === null ? '' : rec.tallyDelay,
    rec.tallyVoucherNumber,
    rec.tallyEntryDate,
    rec.tallyEntryBy,
    rec.ledgerName,
    rec.costCenter,
    rec.tallyAmount,
    rec.tallyAttachment,
    rec.tallyStatus,
    rec.tallyRemarks,
    rec.currentWorkflowStep,
    rec.overallStatus,
    rec.totalWorkflowDelay,
    rec.createdBy,
    rec.createdTimestamp,
    rec.lastUpdatedBy,
    rec.lastUpdatedTimestamp,
    rec.finalCompletionDate,
  ];
}

export function rowToCourierRecord(row: unknown[]): CourierRecord {
  const rec: CourierRecord = {
    requestId: toStr(row[0]),
    requestDate: toStr(row[1]),
    requestBy: toStr(row[2]),
    department: toStr(row[3]),
    company: toStr(row[4]),
    courierType: (toStr(row[5]) || 'Document') as CourierType,
    courierCompany: toStr(row[6]),
    fromLocation: toStr(row[7]),
    toLocation: toStr(row[8]),
    receiverName: toStr(row[9]),
    receiverMobile: toStr(row[10]),
    courierPurpose: toStr(row[11]),
    priority: (toStr(row[12]) || 'Normal') as PriorityLevel,
    expectedCourierCharges: toNum(row[13]),
    trackingNumber: toStr(row[14]),

    requestPlanDate: toStr(row[15]),
    requestActualDate: toStr(row[16]),
    requestDelay: toNullableNum(row[17]),
    requestAttachment: toStr(row[18]),
    requestRemarks: toStr(row[19]),
    requestStatus: (toStr(row[20]) || 'Draft') as RequestStatus,

    approvalPlanDate: toStr(row[21]),
    approvalActualDate: toStr(row[22]),
    approvalDelay: toNullableNum(row[23]),
    approvalBy: toStr(row[24]),
    approvalStatus: toStr(row[25]) as ApprovalStatus,
    approvedAmount: toNum(row[26]),
    approvalRemarks: toStr(row[27]),
    approvalTimestamp: toStr(row[28]),

    billPlanDate: toStr(row[29]),
    billActualDate: toStr(row[30]),
    billDelay: toNullableNum(row[31]),
    billNumber: toStr(row[32]),
    billDate: toStr(row[33]),
    billAmount: toNum(row[34]),
    gstAmount: toNum(row[35]),
    totalBillAmount: toNum(row[36]),
    billAttachment: toStr(row[37]),
    billVerifiedBy: toStr(row[38]),
    billVerificationDate: toStr(row[39]),
    billStatus: toStr(row[40]) as BillStatus,
    billRemarks: toStr(row[41]),

    paymentPlanDate: toStr(row[42]),
    paymentActualDate: toStr(row[43]),
    paymentDelay: toNullableNum(row[44]),
    paymentMode: toStr(row[45]) as PaymentMode,
    paymentReference: toStr(row[46]),
    paymentDate: toStr(row[47]),
    paidAmount: toNum(row[48]),
    paymentBy: toStr(row[49]),
    paymentAttachment: toStr(row[50]),
    paymentStatus: toStr(row[51]) as PaymentStatus,
    paymentRemarks: toStr(row[52]),

    tallyPlanDate: toStr(row[53]),
    tallyActualDate: toStr(row[54]),
    tallyDelay: toNullableNum(row[55]),
    tallyVoucherNumber: toStr(row[56]),
    tallyEntryDate: toStr(row[57]),
    tallyEntryBy: toStr(row[58]),
    ledgerName: toStr(row[59]),
    costCenter: toStr(row[60]),
    tallyAmount: toNum(row[61]),
    tallyAttachment: toStr(row[62]),
    tallyStatus: toStr(row[63]) as TallyStatus,
    tallyRemarks: toStr(row[64]),

    currentWorkflowStep: toStr(row[65]) as WorkflowStepName,
    overallStatus: toStr(row[66]) as OverallStatus,
    totalWorkflowDelay: toNum(row[67]),
    createdBy: toStr(row[68]),
    createdTimestamp: toStr(row[69]),
    lastUpdatedBy: toStr(row[70]),
    lastUpdatedTimestamp: toStr(row[71]),
    finalCompletionDate: toStr(row[72]),
  };
  return recalculateRecordDelays(rec);
}

export function employeeToRow(e: EmployeeMaster): string[] {
  return [e.employeeId, e.employeeName, e.email, e.department, e.company, e.role, e.mobile, e.status];
}

export function rowToEmployee(r: unknown[]): EmployeeMaster {
  return {
    employeeId: toStr(r[0]),
    employeeName: toStr(r[1]),
    email: toStr(r[2]),
    department: toStr(r[3]),
    company: toStr(r[4]),
    role: (toStr(r[5]) || 'Employee') as UserRole,
    mobile: toStr(r[6]),
    status: toStr(r[7]) === 'Inactive' ? 'Inactive' : 'Active',
  };
}

export function vendorToRow(v: VendorMaster): (string | number)[] {
  return [v.vendorId, v.vendorName, v.contactPerson, v.mobile, v.email, v.gstNumber, v.defaultSlaDays, v.status];
}

export function rowToVendor(r: unknown[]): VendorMaster {
  return {
    vendorId: toStr(r[0]),
    vendorName: toStr(r[1]),
    contactPerson: toStr(r[2]),
    mobile: toStr(r[3]),
    email: toStr(r[4]),
    gstNumber: toStr(r[5]),
    defaultSlaDays: toNum(r[6]) || 5,
    status: toStr(r[7]) === 'Inactive' ? 'Inactive' : 'Active',
  };
}

export function companyToRow(c: CompanyMaster): string[] {
  return [c.companyId, c.companyName, c.code, c.location, c.gstin, c.status];
}

export function rowToCompany(r: unknown[]): CompanyMaster {
  return {
    companyId: toStr(r[0]),
    companyName: toStr(r[1]),
    code: toStr(r[2]),
    location: toStr(r[3]),
    gstin: toStr(r[4]),
    status: toStr(r[5]) === 'Inactive' ? 'Inactive' : 'Active',
  };
}

export function departmentToRow(d: DepartmentMaster): string[] {
  return [d.departmentId, d.departmentName, d.costCenterCode, d.hodName, d.status];
}

export function rowToDepartment(r: unknown[]): DepartmentMaster {
  return {
    departmentId: toStr(r[0]),
    departmentName: toStr(r[1]),
    costCenterCode: toStr(r[2]),
    hodName: toStr(r[3]),
    status: toStr(r[4]) === 'Inactive' ? 'Inactive' : 'Active',
  };
}

export function approverToRow(a: ApprovalMaster): (string | number)[] {
  return [a.approverId, a.approverName, a.email, a.role, a.maxApprovalLimit, a.companyScope, a.status];
}

export function rowToApprover(r: unknown[]): ApprovalMaster {
  return {
    approverId: toStr(r[0]),
    approverName: toStr(r[1]),
    email: toStr(r[2]),
    role: toStr(r[3]),
    maxApprovalLimit: toNum(r[4]),
    companyScope: toStr(r[5]),
    status: toStr(r[6]) === 'Inactive' ? 'Inactive' : 'Active',
  };
}

export function historyToRow(h: WorkflowHistoryEntry): string[] {
  return [
    h.historyId,
    h.requestId,
    h.workflowStep,
    h.action,
    h.previousStatus,
    h.newStatus,
    h.actionBy,
    h.actionDate,
    h.actionTimestamp,
    h.remarks,
  ];
}

export function rowToHistory(r: unknown[]): WorkflowHistoryEntry {
  return {
    historyId: toStr(r[0]),
    requestId: toStr(r[1]),
    workflowStep: toStr(r[2]),
    action: toStr(r[3]),
    previousStatus: toStr(r[4]),
    newStatus: toStr(r[5]),
    actionBy: toStr(r[6]),
    actionDate: toStr(r[7]),
    actionTimestamp: toStr(r[8]),
    remarks: toStr(r[9]),
  };
}

export function settingToRow(s: AppSetting): string[] {
  return [s.key, s.value, s.category, s.description];
}

export function rowToSetting(r: unknown[]): AppSetting {
  return {
    key: toStr(r[0]),
    value: toStr(r[1]),
    category: toStr(r[2]),
    description: toStr(r[3]),
  };
}

export function generateNextRequestId(existingRecords: CourierRecord[], prefix = 'PAS-CR'): string {
  const year = new Date().getFullYear();
  const base = `${prefix}-${year}-`;
  let maxSeq = 0;
  for (const r of existingRecords) {
    if (r.requestId.startsWith(base)) {
      const num = parseInt(r.requestId.slice(base.length), 10);
      if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
    }
  }
  return `${base}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function generateNextMasterId(prefix: string, usedIds: ReadonlySet<string>): string {
  let sequence = usedIds.size + 1;
  let candidate = `${prefix}-${String(sequence).padStart(3, '0')}`;
  while (usedIds.has(candidate)) {
    sequence += 1;
    candidate = `${prefix}-${String(sequence).padStart(3, '0')}`;
  }
  return candidate;
}

export function generateNextHistoryId(existingHistory: WorkflowHistoryEntry[]): string {
  let maxSeq = 0;
  for (const h of existingHistory) {
    const match = /HIS-(\d+)/.exec(h.historyId);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `HIS-${String(maxSeq + 1).padStart(5, '0')}`;
}
