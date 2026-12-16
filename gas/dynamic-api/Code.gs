/**
 * Dynamic Google Sheets JSON Web App
 * Script Properties: SPREADSHEET_ID, EXCLUDE_SHEET_GIDS
 * Optional: READ_API_KEY, WRITE_API_KEY
 *
 * Har eligible tab mein row 1 headers hai. Tab names aur data headers
 * deployment mein fixed nahi hain.
 */

function doGet(e) {
  return apiResponse_(() => {
    const params = e?.parameter || {};
    const caller = Session.getActiveUser().getEmail();
    if (!caller || caller !== Session.getEffectiveUser().getEmail()) {
      throw apiError_('UNAUTHORIZED', 'Open this URL with an authorized Google account.');
    }
    return readRequest_(params.action || 'get', params.sheet);
  });
}

function doPost(e) {
  return apiResponse_(() => {
    let request;
    try {
      request = JSON.parse(e?.postData?.contents || '');
    } catch {
      throw apiError_('BAD_JSON', 'Send a valid JSON request body.');
    }
    if (!request || typeof request !== 'object' || Array.isArray(request)) {
      throw apiError_('BAD_JSON', 'The request body must be a JSON object.');
    }

    const action = request.action || 'get';
    if (action === 'get' || action === 'listSheets') {
      requireKey_(request.key, 'READ_API_KEY');
      return readRequest_(action, request.sheet);
    }
    if (!['append', 'update', 'delete'].includes(action)) {
      throw apiError_('BAD_ACTION', 'Use get, listSheets, append, update or delete.');
    }

    requireKey_(request.key, 'WRITE_API_KEY');
    if (typeof request.sheet !== 'string' || !request.sheet.trim()) {
      throw apiError_('BAD_SHEET', 'A tab name is required for writes.');
    }

    // Concurrent API writes ko serialize karein.
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
      throw apiError_('BUSY', 'Another write is running. Try again shortly.');
    }
    try {
      const { spreadsheet, sheets } = openWorkbook_();
      const result = writeRequest_(findSheet_(sheets, request.sheet), spreadsheet.getSpreadsheetTimeZone(), request);
      SpreadsheetApp.flush();
      return result;
    } finally {
      lock.releaseLock();
    }
  });
}

function apiResponse_(handler) {
  let envelope;
  try {
    envelope = { ok: true, data: handler() };
  } catch (err) {
    if (!err.apiCode) console.error(err);
    envelope = {
      ok: false,
      error: {
        code: err.apiCode || 'WORKBOOK_ERROR',
        message: err.apiCode ? err.message : 'Check the spreadsheet ID and the caller’s Google Sheet permissions.',
      },
    };
  }
  return ContentService.createTextOutput(JSON.stringify(envelope)).setMimeType(ContentService.MimeType.JSON);
}

function apiError_(code, message) {
  const error = new Error(message);
  error.apiCode = code;
  return error;
}

function requireKey_(actual, property) {
  const expected = PropertiesService.getScriptProperties().getProperty(property);
  if (!expected || expected.length < 32) {
    throw apiError_('ACTION_DISABLED', 'This API action is disabled.');
  }
  if (typeof actual !== 'string' || actual.length !== expected.length) {
    throw apiError_('UNAUTHORIZED', 'Invalid API key.');
  }
  let difference = 0;
  for (let i = 0; i < expected.length; i++) {
    difference |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  if (difference !== 0) throw apiError_('UNAUTHORIZED', 'Invalid API key.');
}

function openWorkbook_() {
  const properties = PropertiesService.getScriptProperties();
  const source = (properties.getProperty('SPREADSHEET_ID') || '').trim();
  const id = source.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)/)?.[1] || source;
  const excluded = (properties.getProperty('EXCLUDE_SHEET_GIDS') || '').trim();

  if (!/^[A-Za-z0-9_-]+$/.test(id)) {
    throw apiError_('CONFIG', 'Set SPREADSHEET_ID to the spreadsheet ID or URL.');
  }
  if (!/^(?:none|\d+(?:\s*,\s*\d+)*)$/.test(excluded)) {
    throw apiError_('CONFIG', 'Set EXCLUDE_SHEET_GIDS to private tab gids, or none for a workbook with no private tabs.');
  }

  // GID tab rename hone par bhi same rehta hai. Private tabs metadata mein bhi include nahi hote.
  const excludedIds = new Set(excluded.split(',').map((value) => value.trim()));
  const spreadsheet = SpreadsheetApp.openById(id);
  const sheets = spreadsheet.getSheets().filter((sheet) => !excludedIds.has(String(sheet.getSheetId())));
  return { spreadsheet, sheets };
}

function readRequest_(action, sheetName) {
  if (action !== 'get' && action !== 'listSheets') {
    throw apiError_('BAD_ACTION', 'GET supports get and listSheets.');
  }
  if (sheetName != null && (typeof sheetName !== 'string' || !sheetName.trim())) {
    throw apiError_('BAD_SHEET', 'Provide a valid tab name in sheet.');
  }

  const { spreadsheet, sheets } = openWorkbook_();
  if (action === 'listSheets') {
    return { sheets: sheets.map((sheet) => ({ name: sheet.getName(), gid: sheet.getSheetId() })) };
  }
  const timezone = spreadsheet.getSpreadsheetTimeZone();
  if (sheetName != null) return readTab_(findSheet_(sheets, sheetName), timezone);
  return { sheets: sheets.map((sheet) => readTab_(sheet, timezone)) };
}

function findSheet_(sheets, name) {
  const found = sheets.find((sheet) => sheet.getName() === name);
  if (!found) throw apiError_('SHEET_NOT_FOUND', 'The requested tab is unavailable.');
  return found;
}

function readGrid_(sheet) {
  // Ek bulk read. getDataRange khud last used row aur column tak jaata hai.
  const values = sheet.getDataRange().getValues();
  const columns = new Map();
  (values[0] || []).forEach((cell, index) => {
    const header = String(cell).trim();
    if (!header) return;
    if (columns.has(header)) {
      throw apiError_('DUPLICATE_HEADER', 'Duplicate header "' + header + '" in tab "' + sheet.getName() + '".');
    }
    columns.set(header, index);
  });
  return { rows: values.slice(1), columns };
}

function readTab_(sheet, timezone) {
  const { columns, rows } = readGrid_(sheet);
  const exported = [];
  for (const row of rows) {
    const entries = Array.from(columns, ([header, index]) => [header, jsonValue_(row[index], timezone)]);
    if (entries.some(([, value]) => !isBlank_(value))) exported.push(Object.fromEntries(entries));
  }
  return { name: sheet.getName(), gid: sheet.getSheetId(), headers: Array.from(columns.keys()), rows: exported };
}

function isBlank_(value) {
  return value == null || (typeof value === 'string' && !value.trim());
}

function jsonValue_(value, timezone) {
  if (value instanceof Date) {
    return Utilities.formatDate(value, timezone, "yyyy-MM-dd'T'HH:mm:ss.SSSXXX");
  }
  return value ?? '';
}

function scalar_(value) {
  if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) return value;
  throw apiError_('BAD_VALUE', 'Cell values must be strings, numbers, booleans or null.');
}

function entriesToWrite_(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw apiError_('BAD_ROW', 'Provide a JSON object in row.');
  }
  const entries = new Map();
  for (const [key, value] of Object.entries(input)) {
    const header = key.trim();
    if (!header || entries.has(header)) throw apiError_('BAD_HEADER', 'Row keys must be non-blank and unique.');
    entries.set(header, scalar_(value));
  }
  if (!entries.size) throw apiError_('BAD_ROW', 'Provide at least one column value.');
  return entries;
}

function findOneRow_(grid, match, timezone) {
  if (!match || typeof match.header !== 'string' || isBlank_(match.value)) {
    throw apiError_('BAD_MATCH', 'Provide match with an existing header and a non-blank value.');
  }
  const column = grid.columns.get(match.header.trim());
  if (column === undefined) throw apiError_('HEADER_NOT_FOUND', 'Match header does not exist.');
  const value = scalar_(match.value);
  const matching = grid.rows.flatMap((row, index) => jsonValue_(row[column], timezone) === value ? [index + 2] : []);
  if (matching.length !== 1) {
    throw apiError_(matching.length ? 'AMBIGUOUS_MATCH' : 'ROW_NOT_FOUND', 'Expected exactly one matching data row.');
  }
  return matching[0];
}

function literalCell_(value) {
  // App se aane wala formula-like text Sheet mein formula execute na kare.
  return typeof value === 'string' && /^[=']/.test(value) ? "'" + value : value ?? '';
}

function writeRequest_(sheet, timezone, request) {
  const grid = readGrid_(sheet);
  const columns = grid.columns;
  if (request.action === 'delete') {
    const rowNumber = findOneRow_(grid, request.match, timezone);
    sheet.deleteRow(rowNumber);
    return { sheet: sheet.getName(), action: 'delete', rowNumber };
  }

  const entries = entriesToWrite_(request.row);
  if (request.action === 'append' && Array.from(entries.values()).every(isBlank_)) {
    throw apiError_('BAD_ROW', 'Enter at least one non-blank cell value.');
  }
  const rowNumber = request.action === 'append'
    ? Math.max(2, sheet.getLastRow() + 1)
    : findOneRow_(grid, request.match, timezone);

  let width = sheet.getLastColumn();
  const addedHeaders = [];
  for (const key of entries.keys()) {
    if (columns.has(key)) continue;
    columns.set(key, width++);
    addedHeaders.push(key);
  }

  const maxColumns = sheet.getMaxColumns();
  if (width > maxColumns) sheet.insertColumnsAfter(maxColumns, width - maxColumns);
  if (addedHeaders.length) {
    sheet.getRange(1, width - addedHeaders.length + 1, 1, addedHeaders.length)
      .setValues([addedHeaders.map(literalCell_)]);
  }

  const maxRows = sheet.getMaxRows();
  if (rowNumber > maxRows) sheet.insertRowsAfter(maxRows, rowNumber - maxRows);
  if (request.action === 'append') {
    const row = Array(width).fill('');
    for (const [key, value] of entries) row[columns.get(key)] = literalCell_(value);
    sheet.getRange(rowNumber, 1, 1, width).setValues([row]);
  } else {
    // Sirf supplied columns update karein. Baaki cells aur formulas touch nahi hote.
    const updates = Array.from(entries, ([key, value]) => [columns.get(key), literalCell_(value)]);
    updates.sort(([left], [right]) => left - right);
    for (let start = 0; start < updates.length;) {
      let end = start + 1;
      while (end < updates.length && updates[end][0] === updates[end - 1][0] + 1) end++;
      const values = updates.slice(start, end).map(([, value]) => value);
      sheet.getRange(rowNumber, updates[start][0] + 1, 1, values.length).setValues([values]);
      start = end;
    }
  }
  return { sheet: sheet.getName(), action: request.action, rowNumber, addedHeaders };
}

