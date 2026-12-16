export type UserRole =
  | 'Admin'
  | 'Employee'
  | 'Management'
  | 'Accounts / Bill Verification'
  | 'Tally Operator';

export type CourierType = string;
export type PriorityLevel = string;
export type RequestStatus = 'Draft' | 'Submitted';
export type ApprovalStatus = '' | 'Pending' | 'Approved' | 'Rejected';
export type BillStatus = '' | 'Pending' | 'Received' | 'Verified' | 'Rejected';
export type PaymentMode = string;
export type PaymentStatus = '' | 'Pending' | 'Paid';
export type TallyStatus = '' | 'Pending' | 'Completed';

export type WorkflowStepName =
  | 'Step 1: Courier Request'
  | 'Step 2: Mgmt Approval'
  | 'Step 3: Bill Received'
  | 'Step 4: Make Payment'
  | 'Step 5: Tally Entry'
  | 'Completed'
  | 'Rejected';

export type OverallStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved - Bill Pending'
  | 'Bill Received - Payment Pending'
  | 'Payment Done - Tally Pending'
  | 'Completed'
  | 'Rejected';

export type PageId =
  | 'dashboard'
  | 'request-list'
  | 'management-approval'
  | 'bill-received'
  | 'make-payment'
  | 'tally-entry'
  | 'user-management';

export interface DropdownOptions {
  requestBy: string[];
  companies: string[];
  departments: string[];
  courierTypes: string[];
  vendors: string[];
  priorities: string[];
  paymentModes: string[];
  roles: UserRole[];
}

export interface DashboardMetrics {
  total: number;
  todays: number;
  pending: number;
  approvalPending: number;
  approved: number;
  rejected: number;
  billReceivedPending: number;
  paymentPending: number;
  tallyPending: number;
  completed: number;
  overdue: number;
  totalExpenses: number;
}

export interface DashboardSummary {
  metrics: DashboardMetrics;
  companyChartData: Array<{ name: string; requests: number; expense: number }>;
  stepDelayData: Array<{ step: string; totalDelay: number; delayedCount: number; color: string }>;
  attentionRecords: CourierRecord[];
  nextRequestId?: string;
}

export interface CourierRecord {
  // Basic Information (15 columns)
  requestId: string;
  requestDate: string; // YYYY-MM-DD
  requestBy: string;
  department: string;
  company: string;
  courierType: CourierType;
  courierCompany: string; // Courier Company / Vendor Name
  fromLocation: string;
  toLocation: string;
  receiverName: string;
  receiverMobile: string;
  courierPurpose: string;
  priority: PriorityLevel;
  expectedCourierCharges: number;
  trackingNumber: string;

  // Step 1 – Courier Request (6 columns)
  requestPlanDate: string;
  requestActualDate: string;
  requestDelay: number | null;
  requestAttachment: string; // URL or filename
  requestRemarks: string;
  requestStatus: RequestStatus;

  // Step 2 – Mgmt Approval (8 columns)
  approvalPlanDate: string;
  approvalActualDate: string;
  approvalDelay: number | null;
  approvalBy: string;
  approvalStatus: ApprovalStatus;
  approvedAmount: number;
  approvalRemarks: string;
  approvalTimestamp: string;

  // Step 3 – Bill Received (13 columns)
  billPlanDate: string;
  billActualDate: string;
  billDelay: number | null;
  billNumber: string;
  billDate: string;
  billAmount: number;
  gstAmount: number;
  totalBillAmount: number;
  billAttachment: string;
  billVerifiedBy: string;
  billVerificationDate: string;
  billStatus: BillStatus;
  billRemarks: string;

  // Step 4 – Make Payment (11 columns)
  paymentPlanDate: string;
  paymentActualDate: string;
  paymentDelay: number | null;
  paymentMode: PaymentMode;
  paymentReference: string;
  paymentDate: string;
  paidAmount: number;
  paymentBy: string;
  paymentAttachment: string;
  paymentStatus: PaymentStatus;
  paymentRemarks: string;

  // Step 5 – Tally Entry (12 columns)
  tallyPlanDate: string;
  tallyActualDate: string;
  tallyDelay: number | null;
  tallyVoucherNumber: string;
  tallyEntryDate: string;
  tallyEntryBy: string;
  ledgerName: string;
  costCenter: string;
  tallyAmount: number;
  tallyAttachment: string;
  tallyStatus: TallyStatus;
  tallyRemarks: string;

  // Overall Tracking (8 columns)
  currentWorkflowStep: WorkflowStepName;
  overallStatus: OverallStatus;
  totalWorkflowDelay: number;
  createdBy: string;
  createdTimestamp: string;
  lastUpdatedBy: string;
  lastUpdatedTimestamp: string;
  finalCompletionDate: string;
}

export interface WorkflowHistoryEntry {
  historyId: string;
  requestId: string;
  workflowStep: string;
  action: string;
  previousStatus: string;
  newStatus: string;
  actionBy: string;
  actionDate: string;
  actionTimestamp: string;
  remarks: string;
}

export interface EmployeeMaster {
  employeeId: string;
  employeeName: string;
  email: string;
  department: string;
  company: string;
  role: UserRole;
  mobile: string;
  status: 'Active' | 'Inactive';
}

export interface VendorMaster {
  vendorId: string;
  vendorName: string;
  contactPerson: string;
  mobile: string;
  email: string;
  gstNumber: string;
  defaultSlaDays: number;
  status: 'Active' | 'Inactive';
}

export interface CompanyMaster {
  companyId: string;
  companyName: string;
  code: string;
  location: string;
  gstin: string;
  status: 'Active' | 'Inactive';
}

export interface DepartmentMaster {
  departmentId: string;
  departmentName: string;
  costCenterCode: string;
  hodName: string;
  status: 'Active' | 'Inactive';
}

export interface ApprovalMaster {
  approverId: string;
  approverName: string;
  email: string;
  role: string;
  maxApprovalLimit: number;
  companyScope: string;
  status: 'Active' | 'Inactive';
}

export interface AppSetting {
  key: string;
  value: string;
  category: string;
  description: string;
}

export interface PasminDatabase {
  records: CourierRecord[];
  employees: EmployeeMaster[];
  vendors: VendorMaster[];
  companies: CompanyMaster[];
  departments: DepartmentMaster[];
  approvers: ApprovalMaster[];
  history: WorkflowHistoryEntry[];
  settings: AppSetting[];
}

export interface ActiveUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  company: string;
}

export interface ConfirmationState {
  isOpen: boolean;
  title: string;
  message: string;
  detailLines?: string[];
  confirmLabel: string;
  variant: 'primary' | 'success' | 'danger';
  onConfirm: () => Promise<void> | void;
}
