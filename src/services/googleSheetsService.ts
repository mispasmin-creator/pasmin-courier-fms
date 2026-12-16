import { CourierRecord, WorkflowHistoryEntry } from '../types/courier';
import {
  COURIER_MASTER_HEADERS,
  courierRecordToRow,
  rowToCourierRecord,
  SHEET_NAMES,
} from '../utils/schema';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3/files';

async function apiFetch<T>(url: string, accessToken: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `Google API Error (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) {
        message = errJson.error.message;
      }
    } catch {
      // ignore non-json body
    }
    if (res.status === 401) {
      throw new Error('Google session expired. Please sign in with Google again.');
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

/**
 * Creates a dedicated Google Drive folder for Pasmin Courier attachments.
 */
export async function createAttachmentsFolder(
  accessToken: string,
  folderName = 'Pasmin Courier Attachments'
): Promise<string> {
  const data = await apiFetch<{ id: string }>(`${DRIVE_BASE}/files`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  return data.id;
}

/**
 * Uploads a photo/PDF attachment to Google Drive using drive.file scope and returns webViewLink.
 */
export async function uploadAttachmentToDrive(
  accessToken: string,
  file: File,
  folderId?: string
): Promise<{ fileId: string; fileName: string; webViewLink: string }> {
  const metadata: Record<string, unknown> = {
    name: `${Date.now()}_${file.name}`,
    mimeType: file.type || 'application/octet-stream',
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const boundary = 'pasmin_upload_boundary_' + Date.now();
  const fileBuffer = await file.arrayBuffer();
  const encoder = new TextEncoder();

  const metaPart = encoder.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\nContent-Type: ${file.type || 'application/octet-stream'}\r\n\r\n`
  );
  const closingPart = encoder.encode(`\r\n--${boundary}--`);

  const combined = new Uint8Array(metaPart.byteLength + fileBuffer.byteLength + closingPart.byteLength);
  combined.set(metaPart, 0);
  combined.set(new Uint8Array(fileBuffer), metaPart.byteLength);
  combined.set(closingPart, metaPart.byteLength + fileBuffer.byteLength);

  const uploaded = await apiFetch<{ id: string; name: string; webViewLink?: string }>(
    `${DRIVE_UPLOAD_BASE}?uploadType=multipart&fields=id,name,webViewLink`,
    accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: combined,
    }
  );

  return {
    fileId: uploaded.id,
    fileName: file.name,
    webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
  };
}

/**
 * Creates a brand-new SINGLE-SHEET Google Spreadsheet ("Courier Master" with all 62 columns),
 * formats the frozen header row, optionally writes initial courier records, and creates a
 * Google Drive folder for attachments.
 */
export async function createSingleSheetPasminDatabase(
  accessToken: string,
  title: string,
  initialRecords: CourierRecord[] = []
): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  sheetName: string;
  driveFolderId: string;
}> {
  const sheetName = SHEET_NAMES.COURIER_MASTER;

  const created = await apiFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>(SHEETS_BASE, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: sheetName,
            index: 0,
            gridProperties: {
              frozenRowCount: 1,
              columnCount: COURIER_MASTER_HEADERS.length + 2,
            },
          },
        },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  const spreadsheetUrl = created.spreadsheetUrl;
  const sheetId = created.sheets[0].properties.sheetId;

  // Format Row 1 headers with crisp light-blue tint & bold dark ink text
  await apiFetch(`${SHEETS_BASE}/${spreadsheetId}:batchUpdate`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requests: [
        {
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: 0,
              endRowIndex: 1,
            },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.859, green: 0.918, blue: 0.996 },
                textFormat: { bold: true, foregroundColor: { red: 0.059, green: 0.09, blue: 0.165 } },
              },
            },
            fields: 'userEnteredFormat(backgroundColor,textFormat)',
          },
        },
      ],
    }),
  });

  // Write the 62 exact headers + optional initial records in 1 single API call
  const values: (string | number)[][] = [
    COURIER_MASTER_HEADERS,
    ...initialRecords.map(courierRecordToRow),
  ];

  await apiFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(`'${sheetName}'!A1`)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values }),
    }
  );

  // Create Drive attachments folder
  const driveFolderId = await createAttachmentsFolder(accessToken, `${title} - Attachments`);

  return { spreadsheetId, spreadsheetUrl, sheetName, driveFolderId };
}

/**
 * Connects to an existing Google Spreadsheet as a SINGLE-SHEET database:
 * - Uses "Courier Master" if it exists, otherwise uses the first tab (renaming it to
 *   "Courier Master" if empty and ensuring the 62 headers exist in Row 1).
 */
export async function verifyAndEnsureSingleSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<{ spreadsheetUrl: string; sheetName: string; initializedHeaders: boolean }> {
  const meta = await apiFetch<{
    spreadsheetUrl: string;
    sheets: Array<{ properties: { sheetId: number; title: string } }>;
  }>(`${SHEETS_BASE}/${spreadsheetId}?fields=spreadsheetUrl,sheets.properties(sheetId,title)`, accessToken);

  if (!meta.sheets || meta.sheets.length === 0) {
    throw new Error('The selected Google Spreadsheet has no sheets.');
  }

  const exactMatch = meta.sheets.find((s) => s.properties.title === SHEET_NAMES.COURIER_MASTER);
  const targetSheet = exactMatch || meta.sheets[0];
  let activeSheetName = targetSheet.properties.title;

  // Check if Row 1 already has headers
  const headerCheck = await apiFetch<{ values?: string[][] }>(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(`'${activeSheetName}'!A1:BU1`)}`,
    accessToken
  );

  let initializedHeaders = false;
  const hasAnyHeader = Boolean(headerCheck.values && headerCheck.values[0] && headerCheck.values[0].some((c) => String(c).trim() !== ''));

  if (!hasAnyHeader) {
    // If empty single tab with default name like Sheet1, rename it cleanly to Courier Master
    if (!exactMatch && meta.sheets.length === 1) {
      await apiFetch(`${SHEETS_BASE}/${spreadsheetId}:batchUpdate`, accessToken, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: [
            {
              updateSheetProperties: {
                properties: {
                  sheetId: targetSheet.properties.sheetId,
                  title: SHEET_NAMES.COURIER_MASTER,
                  gridProperties: {
                    frozenRowCount: 1,
                    columnCount: COURIER_MASTER_HEADERS.length + 2,
                  },
                },
                fields: 'title,gridProperties.frozenRowCount,gridProperties.columnCount',
              },
            },
          ],
        }),
      });
      activeSheetName = SHEET_NAMES.COURIER_MASTER;
    }

    await apiFetch(
      `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(`'${activeSheetName}'!A1`)}?valueInputOption=USER_ENTERED`,
      accessToken,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: [COURIER_MASTER_HEADERS] }),
      }
    );
    initializedHeaders = true;
  }

  return {
    spreadsheetUrl: meta.spreadsheetUrl,
    sheetName: activeSheetName,
    initializedHeaders,
  };
}

/**
 * Single fast API call to load all Courier Master rows from the single sheet.
 */
export async function loadRecordsFromSingleSheet(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string = SHEET_NAMES.COURIER_MASTER
): Promise<CourierRecord[]> {
  const res = await apiFetch<{ values?: unknown[][] }>(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(`'${sheetName}'!A2:BU5000`)}`,
    accessToken
  );
  return (res.values || []).filter((r) => r[0]).map(rowToCourierRecord);
}

/**
 * Appends a new CourierRecord to the single sheet (preventing duplicate Request IDs).
 */
export async function appendCourierRecordToSheet(
  accessToken: string,
  spreadsheetId: string,
  record: CourierRecord,
  sheetName: string = SHEET_NAMES.COURIER_MASTER
): Promise<void> {
  const idCheck = await apiFetch<{ values?: string[][] }>(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(`'${sheetName}'!A2:A5000`)}`,
    accessToken
  );
  const existingIds = new Set((idCheck.values || []).map((r) => (r[0] || '').trim()));
  if (existingIds.has(record.requestId)) {
    throw new Error(`Duplicate Request ID detected (${record.requestId}). Submission blocked.`);
  }

  await apiFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(`'${sheetName}'!A1`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [courierRecordToRow(record)] }),
    }
  );
}

/**
 * Updates an existing CourierRecord row in the single sheet by exact Request ID match.
 */
export async function updateCourierRecordInSheet(
  accessToken: string,
  spreadsheetId: string,
  record: CourierRecord,
  sheetName: string = SHEET_NAMES.COURIER_MASTER
): Promise<void> {
  const idCol = await apiFetch<{ values?: string[][] }>(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(`'${sheetName}'!A2:A5000`)}`,
    accessToken
  );
  const rows = idCol.values || [];
  const idx = rows.findIndex((r) => (r[0] || '').trim() === record.requestId);
  if (idx === -1) {
    throw new Error(`Request ID ${record.requestId} not found in Google Sheet.`);
  }
  const sheetRowNumber = idx + 2;
  const targetRange = `'${sheetName}'!A${sheetRowNumber}:BU${sheetRowNumber}`;

  await apiFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(targetRange)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [courierRecordToRow(record)] }),
    }
  );
}

/**
 * Derives Workflow History entries automatically from the single Courier Master sheet's
 * step timestamps & statuses so full audit history works with a single Google Sheet.
 */
export function deriveHistoryFromRecords(records: CourierRecord[]): WorkflowHistoryEntry[] {
  const entries: WorkflowHistoryEntry[] = [];
  let seq = 1;
  const nextId = () => `HIS-${String(seq++).padStart(5, '0')}`;

  records.forEach((r) => {
    entries.push({
      historyId: nextId(),
      requestId: r.requestId,
      workflowStep: 'Step 1: Courier Request',
      action: r.requestStatus === 'Submitted' ? 'Submitted Request' : 'Saved Draft',
      previousStatus: 'New',
      newStatus: r.requestStatus === 'Submitted' ? 'Pending Approval' : 'Draft',
      actionBy: r.createdBy || r.requestBy,
      actionDate: r.requestDate,
      actionTimestamp: r.createdTimestamp || `${r.requestDate} 09:00:00`,
      remarks: r.requestRemarks || r.courierPurpose,
    });

    if (r.approvalStatus === 'Approved' || r.approvalStatus === 'Rejected') {
      entries.push({
        historyId: nextId(),
        requestId: r.requestId,
        workflowStep: 'Step 2: Mgmt Approval',
        action: r.approvalStatus,
        previousStatus: 'Pending Approval',
        newStatus: r.approvalStatus === 'Approved' ? 'Approved - Bill Pending' : 'Rejected',
        actionBy: r.approvalBy || 'Management',
        actionDate: r.approvalActualDate || r.requestDate,
        actionTimestamp: r.approvalTimestamp || `${r.approvalActualDate || r.requestDate} 11:00:00`,
        remarks: r.approvalRemarks || (r.approvalStatus === 'Approved' ? `Approved ₹${r.approvedAmount}` : 'Rejected'),
      });
    }

    if (r.billNumber || r.billActualDate) {
      entries.push({
        historyId: nextId(),
        requestId: r.requestId,
        workflowStep: 'Step 3: Bill Received',
        action: 'Bill Received',
        previousStatus: 'Approved - Bill Pending',
        newStatus: 'Bill Received - Payment Pending',
        actionBy: r.billVerifiedBy || r.lastUpdatedBy || 'Accounts',
        actionDate: r.billActualDate || r.billDate || r.requestDate,
        actionTimestamp: `${r.billActualDate || r.billDate || r.requestDate} 14:00:00`,
        remarks: `Bill #${r.billNumber} (₹${r.totalBillAmount})`,
      });
    }

    if (r.paymentStatus === 'Paid' || r.paymentActualDate) {
      entries.push({
        historyId: nextId(),
        requestId: r.requestId,
        workflowStep: 'Step 4: Make Payment',
        action: 'Payment Done',
        previousStatus: 'Bill Received - Payment Pending',
        newStatus: 'Payment Done - Tally Pending',
        actionBy: r.paymentBy || 'Accounts',
        actionDate: r.paymentDate || r.paymentActualDate || r.requestDate,
        actionTimestamp: `${r.paymentActualDate || r.paymentDate || r.requestDate} 15:30:00`,
        remarks: `Paid ₹${r.paidAmount} via ${r.paymentMode || 'Bank'} (${r.paymentReference || 'Ref'})`,
      });
    }

    if (r.tallyStatus === 'Completed') {
      entries.push({
        historyId: nextId(),
        requestId: r.requestId,
        workflowStep: 'Step 5: Tally Entry',
        action: 'Tally Completed',
        previousStatus: 'Payment Done - Tally Pending',
        newStatus: 'Completed',
        actionBy: r.tallyEntryBy || 'Tally Operator',
        actionDate: r.tallyEntryDate || r.tallyActualDate || r.finalCompletionDate || r.requestDate,
        actionTimestamp: r.lastUpdatedTimestamp || `${r.tallyEntryDate || r.requestDate} 17:00:00`,
        remarks: `Voucher ${r.tallyVoucherNumber} posted (₹${r.tallyAmount})`,
      });
    }
  });

  return entries;
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(trimmed);
  return match ? match[1] : trimmed;
}
