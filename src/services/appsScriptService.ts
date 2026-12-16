import { CourierRecord, DashboardSummary, DropdownOptions, PageId, UserRole } from '../types/courier';
import { recalculateRecordDelays } from '../utils/delay';
import { COURIER_MASTER_HEADERS, rowToCourierRecord } from '../utils/schema';

export interface SheetLoginUser {
  name: string;
  username: string;
  role: UserRole;
  accessType: string;
}

export interface SheetLoginSession {
  url: string;
  token: string;
  expiresIn: number;
  expiresAt?: number;
  user: SheetLoginUser;
  dropdownOptions?: DropdownOptions | null;
  nextRequestId?: string;
}

export class SessionExpiredError extends Error {
  constructor(message = 'Your session has ended. Sign out and sign in again.') {
    super(message);
    this.name = 'SessionExpiredError';
  }
}

export interface SheetLoginUpdate {
  originalUsername?: string;
  name: string;
  username: string;
  password: string;
  role: UserRole;
}

interface GasApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

const READ_ONLY_ACTIONS = new Set(['getCourierPage', 'getDropdownOptions', 'getCourierDetail', 'listUsers']);

async function callAppsScript<T>(
  url: string,
  action: string,
  payload: Record<string, unknown> = {},
  sessionToken?: string,
): Promise<T> {
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) {
    throw new Error('Enter a deployed Google Apps Script Web App URL ending in /exec.');
  }
  const maxAttempts = READ_ONLY_ACTIONS.has(action) ? 2 : 1;
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, payload, sessionToken }),
      });
      if (!response.ok) {
        throw new Error(`Google Apps Script HTTP error (${response.status}). Check the Web App deployment access.`);
      }
      const json = await response.json() as GasApiResponse<T>;
      if (!json.success) {
        if (action === 'login' && json.error === 'Unsupported action: login') {
          throw new Error('Deploy the updated Apps Script to enable sign-in.');
        }
        if (json.error && json.error.includes('Your session has ended')) {
          throw new SessionExpiredError(json.error);
        }
        throw new Error(json.error || 'Apps Script backend rejected the request.');
      }
      return json.data as T;
    } catch (err) {
      lastError = err;
      const isTransient = err instanceof TypeError || err instanceof SyntaxError;
      if (attempt < maxAttempts && isTransient) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      throw err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Apps Script request failed.');
}

function callAuthenticated<T>(
  session: SheetLoginSession, action: string, payload?: Record<string, unknown>,
): Promise<T> {
  return callAppsScript(session.url, action, payload, session.token);
}

export async function gasSignIn(url: string, username: string, password: string): Promise<SheetLoginSession> {
  const data = await callAppsScript<Omit<SheetLoginSession, 'url'>>(url, 'login', { username, password });
  if (!data?.token || !data.user || data.user.accessType !== 'Full') {
    throw new Error('The deployment did not return an active sign-in session.');
  }
  return { ...data, url, expiresAt: Date.now() + data.expiresIn * 1000 };
}

export function gasSignOut(session: SheetLoginSession): Promise<void> {
  return callAuthenticated(session, 'logout');
}

export function gasListUsers(session: SheetLoginSession): Promise<SheetLoginUser[]> {
  return callAuthenticated(session, 'listUsers');
}

export function gasSaveUser(session: SheetLoginSession, user: SheetLoginUpdate): Promise<SheetLoginUser> {
  return callAuthenticated(session, 'saveUser', { ...user });
}

export function gasLoadDropdownOptions(
  session: SheetLoginSession,
  refresh = false,
): Promise<DropdownOptions> {
  return callAuthenticated(session, 'getDropdownOptions', { refresh });
}

export function gasLoadNextRequestId(session: SheetLoginSession, prefix: string): Promise<{ nextRequestId: string }> {
  return callAuthenticated(session, 'getCourierPage', { page: 'new-request', prefix });
}

export async function gasLoadDashboard(
  session: SheetLoginSession,
  refresh = false,
): Promise<{ summary?: DashboardSummary; records?: CourierRecord[] }> {
  const data = await callAuthenticated<{
    dashboard?: DashboardSummary;
    columns?: number[];
    rows?: string[][];
  }>(session, 'getCourierPage', { page: 'dashboard', refresh });

  if (data.dashboard) {
    return {
      summary: {
        ...data.dashboard,
        attentionRecords: (data.dashboard.attentionRecords || []).map(recalculateRecordDelays),
      },
    };
  }
  const columns = data.columns || [];
  const rows = data.rows || [];
  return {
    records: rows.map((values) => {
      const row = Array<string>(COURIER_MASTER_HEADERS.length).fill('');
      columns.forEach((column, index) => { row[column] = values[index]; });
      return rowToCourierRecord(row);
    }),
  };
}

export async function gasLoadCourierPage(
  session: SheetLoginSession,
  page: Exclude<PageId, 'user-management' | 'dashboard'>,
  refresh = false,
): Promise<{ records: CourierRecord[]; nextRequestId?: string }> {
  const data = await callAuthenticated<{ columns: number[]; rows: string[][]; nextRequestId?: string }>(
    session, 'getCourierPage', { page, refresh },
  );
  return {
    records: data.rows.map((values) => {
      const row = Array<string>(COURIER_MASTER_HEADERS.length).fill('');
      data.columns.forEach((column, index) => { row[column] = values[index]; });
      return rowToCourierRecord(row);
    }),
    nextRequestId: data.nextRequestId,
  };
}

export async function gasLoadCourierDetail(session: SheetLoginSession, requestId: string): Promise<CourierRecord> {
  const record = await callAuthenticated<CourierRecord>(session, 'getCourierDetail', { requestId });
  return recalculateRecordDelays(record);
}

export function gasCreateCourierRequest(session: SheetLoginSession, record: CourierRecord): Promise<CourierRecord> {
  return callAuthenticated(session, 'createRequest', { record });
}

export function gasUpdateCourierWorkflow(
  session: SheetLoginSession,
  record: CourierRecord,
  workflowAction: string,
): Promise<CourierRecord> {
  return callAuthenticated(session, 'updateWorkflow', { record, workflowAction });
}

export async function gasUploadFile(
  session: SheetLoginSession,
  file: File,
): Promise<{ fileName: string; webViewLink: string }> {
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read attachment file.'));
    reader.readAsDataURL(file);
  });
  return callAuthenticated(session, 'uploadAttachment', {
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    base64Data,
  });
}
