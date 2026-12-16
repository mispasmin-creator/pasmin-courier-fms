import { ActiveUser, CourierRecord, PageId, UserRole } from '../types/courier';

export const ROLE_ALLOWED_PAGES: Record<UserRole, PageId[]> = {
  Admin: [
    'dashboard',
    'request-list',
    'management-approval',
    'bill-received',
    'make-payment',
    'tally-entry',
    'user-management',
  ],
  Employee: [
    'dashboard',
    'request-list',
  ],
  Management: [
    'dashboard',
    'management-approval',
    'make-payment',
  ],
  'Accounts / Bill Verification': [
    'dashboard',
    'bill-received',
    'make-payment',
  ],
  'Tally Operator': [
    'dashboard',
    'tally-entry',
  ],
};

export function canAccessPage(role: UserRole, page: PageId): boolean {
  return ROLE_ALLOWED_PAGES[role]?.includes(page) ?? false;
}

export function canCreateRequest(role: UserRole): boolean {
  return role === 'Admin' || role === 'Employee';
}

export function canApproveReject(role: UserRole): boolean {
  return role === 'Admin' || role === 'Management';
}

export function canRecordOrVerifyBill(role: UserRole): boolean {
  return role === 'Admin' || role === 'Accounts / Bill Verification';
}

export function canMakePayment(role: UserRole): boolean {
  return role === 'Admin' || role === 'Accounts / Bill Verification' || role === 'Management';
}

export function canCompleteTally(role: UserRole): boolean {
  return role === 'Admin' || role === 'Tally Operator';
}

export function canManageMasters(role: UserRole): boolean {
  return role === 'Admin';
}

/**
 * Employee role only sees their own courier requests; all other operational roles see full queue.
 */
export function filterRecordsForUser(records: CourierRecord[], user: ActiveUser): CourierRecord[] {
  if (user.role === 'Employee') {
    const nameLower = user.name.toLowerCase();
    const emailLower = user.email.toLowerCase();
    return records.filter(
      (r) =>
        r.requestBy.toLowerCase() === nameLower ||
        r.createdBy.toLowerCase() === nameLower ||
        r.createdBy.toLowerCase() === emailLower
    );
  }
  return records;
}
