import { PasminDatabase } from '../types/courier';

// Identify entries from the old browser seed without relying on reusable IDs alone.
const sampleKeys = {
  employees: new Set([
    'EMP-001|aarav.mehta@pasmin.com',
    'EMP-002|sneha.joshi@pasmin.com',
    'EMP-003|rajesh.patel@pasmin.com',
    'EMP-004|meera.nair@pasmin.com',
    'EMP-005|kunal.deshmukh@pasmin.com',
    'EMP-006|vikram.shah@pasmin.com',
  ]),
  vendors: new Set([
    'VND-001|24AAACB0446L1Z8',
    'VND-002|24AAACD4521M1Z2',
    'VND-003|27AAACD1028N1Z6',
    'VND-004|24AAECD8841P1Z1',
    'VND-005|27AAACF3312R1Z3',
    'VND-006|24AAACT7719Q1Z0',
  ]),
  companies: new Set([
    'CMP-001|24AABCP4812K1Z5',
    'CMP-002|24AABCP4812K2Z4',
    'CMP-003|27AABCP4812K1Z9',
    'CMP-004|27AABCP4812K3Z7',
  ]),
  departments: new Set([
    'DEP-001|CC-DISP-01|Rajesh Patel',
    'DEP-002|CC-PROC-02|Nitin Desai',
    'DEP-003|CC-FIN-03|Meera Nair',
    'DEP-004|CC-SLS-04|Vikram Shah',
    'DEP-005|CC-QA-05|Ananya Kulkarni',
    'DEP-006|CC-HR-06|Priya Menon',
  ]),
  approvers: new Set([
    'APR-001|rajesh.patel@pasmin.com',
    'APR-002|aarav.mehta@pasmin.com',
    'APR-003|siddharth.rao@pasmin.com',
  ]),
  records: new Set([
    'PAS-CR-2026-0001|Sneha Joshi|09:42:10',
    'PAS-CR-2026-0002|Vikram Shah|14:15:00',
    'PAS-CR-2026-0003|Sneha Joshi|10:05:44',
    'PAS-CR-2026-0004|Aarav Mehta|11:20:30',
    'PAS-CR-2026-0005|Vikram Shah|15:40:00',
    'PAS-CR-2026-0006|Sneha Joshi|09:18:45',
    'PAS-CR-2026-0007|Vikram Shah|13:25:10',
    'PAS-CR-2026-0008|Sneha Joshi|11:10:00',
    'PAS-CR-2026-0009|Sneha Joshi|10:05:14',
  ]),
};

export function buildInitialDatabase(): PasminDatabase {
  const settings = [
    { key: 'REQUEST_ID_PREFIX', value: 'PAS-CR', category: 'Workflow', description: 'Prefix used for auto-generated Request IDs' },
    { key: 'APPROVAL_SLA_DAYS', value: '1', category: 'SLA', description: 'Default days from Courier Request to Mgmt Approval Plan Date' },
    { key: 'BILL_SLA_DAYS', value: '5', category: 'SLA', description: 'Default days from Mgmt Approval to Bill Received Plan Date' },
    { key: 'PAYMENT_SLA_DAYS', value: '3', category: 'SLA', description: 'Default days from Bill Received to Make Payment Plan Date' },
    { key: 'TALLY_SLA_DAYS', value: '2', category: 'SLA', description: 'Default days from Make Payment to Tally Entry Plan Date' },
    { key: 'DEFAULT_GST_RATE', value: '18', category: 'Finance', description: 'Default GST percentage applied to courier bills' },
    { key: 'DEFAULT_LEDGER_NAME', value: 'Courier & Postage Expenses', category: 'Tally', description: 'Default Tally expense ledger for courier vouchers' },
    { key: 'COURIER_TYPES', value: 'Document,Parcel,Material,Other', category: 'Dropdowns', description: 'Allowed courier shipment categories' },
    { key: 'PRIORITIES', value: 'Normal,Urgent', category: 'Dropdowns', description: 'Allowed courier request priority levels' },
  ];

  return {
    records: [],
    employees: [],
    vendors: [],
    companies: [],
    departments: [],
    approvers: [],
    history: [],
    settings,
  };
}

export function isSampleCourierRecord(record: PasminDatabase['records'][number]): boolean {
  const match = record.createdTimestamp?.match(/(?:T|\s)(\d{1,2}):(\d{2}):(\d{2})(?:\s+(AM|PM))?\s*$/i);
  if (!match) return false;
  const [, hours, minutes, seconds, meridiem] = match;
  const hour = meridiem ? (Number(hours) % 12) + (meridiem.toUpperCase() === 'PM' ? 12 : 0) : Number(hours);
  const time = `${String(hour).padStart(2, '0')}:${minutes}:${seconds}`;
  return sampleKeys.records.has(`${record.requestId}|${record.createdBy}|${time}`);
}

export function removeSampleEntries(db: PasminDatabase): PasminDatabase {
  const sampleRequestIds = new Set<string>();
  const records = db.records.filter((record) => {
    const isSample = isSampleCourierRecord(record);
    if (isSample) sampleRequestIds.add(record.requestId);
    return !isSample;
  });

  return {
    ...db,
    records,
    history: db.history.filter((entry) => !sampleRequestIds.has(entry.requestId)),
    employees: db.employees.filter((entry) => !sampleKeys.employees.has(`${entry.employeeId}|${entry.email}`)),
    vendors: db.vendors.filter((entry) => !sampleKeys.vendors.has(`${entry.vendorId}|${entry.gstNumber}`)),
    companies: db.companies.filter((entry) => !sampleKeys.companies.has(`${entry.companyId}|${entry.gstin}`)),
    departments: db.departments.filter((entry) => !sampleKeys.departments.has(`${entry.departmentId}|${entry.costCenterCode}|${entry.hodName}`)),
    approvers: db.approvers.filter((entry) => !sampleKeys.approvers.has(`${entry.approverId}|${entry.email}`)),
  };
}
