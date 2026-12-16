/**
 * PASMIN COURIER MANAGEMENT — OPTIMIZED GOOGLE APPS SCRIPT BACKEND
 * Deploy as Web App: Execute as Me | Access: Anyone
 */

const CONFIG = {
  SPREADSHEET_ID: '', // Optional if script is bound to the Google Sheet
  SHEET_NAME: 'Courier Fms',
  DRIVE_FOLDER_ID: '',
  DRIVE_FOLDER_NAME: 'Pasmin Courier Attachments',
};

const LOGIN_HEADERS = ['name', 'user name', 'password', 'role', 'access type'];
const LOGIN_ROLES = ['Admin', 'Employee', 'Management', 'Accounts / Bill Verification', 'Tally Operator'];
const LOGIN_SESSION_SECONDS = 14400;

const COURIER_SCHEMA = [
  ['requestId', 'Request ID'], ['requestDate', 'Request Date'], ['requestBy', 'Request By'],
  ['department', 'Department'], ['company', 'Company'], ['courierType', 'Courier Type'],
  ['courierCompany', 'Courier Company'], ['fromLocation', 'From Location'], ['toLocation', 'To Location'],
  ['receiverName', 'Receiver Name'], ['receiverMobile', 'Receiver Mobile'], ['courierPurpose', 'Courier Purpose'],
  ['priority', 'Priority'], ['expectedCourierCharges', 'Expected Courier Charges'], ['trackingNumber', 'Tracking Number'],
  ['requestPlanDate', 'Request Plan Date'], ['requestActualDate', 'Request Actual Date'], ['requestDelay', 'Request Delay'],
  ['requestAttachment', 'Request Attachment'], ['requestRemarks', 'Request Remarks'], ['requestStatus', 'Request Status'],
  ['approvalPlanDate', 'Approval Plan Date'], ['approvalActualDate', 'Approval Actual Date'], ['approvalDelay', 'Approval Delay'],
  ['approvalBy', 'Approval By'], ['approvalStatus', 'Approval Status'], ['approvedAmount', 'Approved Amount'],
  ['approvalRemarks', 'Approval Remarks'], ['approvalTimestamp', 'Approval Timestamp'],
  ['billPlanDate', 'Bill Plan Date'], ['billActualDate', 'Bill Actual Date'], ['billDelay', 'Bill Delay'],
  ['billNumber', 'Bill Number'], ['billDate', 'Bill Date'], ['billAmount', 'Bill Amount'],
  ['gstAmount', 'GST Amount'], ['totalBillAmount', 'Total Bill Amount'], ['billAttachment', 'Bill Attachment'],
  ['billVerifiedBy', 'Bill Verified By'], ['billVerificationDate', 'Bill Verification Date'], ['billStatus', 'Bill Status'],
  ['billRemarks', 'Bill Remarks'],
  ['paymentPlanDate', 'Payment Plan Date'], ['paymentActualDate', 'Payment Actual Date'], ['paymentDelay', 'Payment Delay'],
  ['paymentMode', 'Payment Mode'], ['paymentReference', 'Payment Reference No'], ['paymentDate', 'Payment Date'],
  ['paidAmount', 'Paid Amount'], ['paymentBy', 'Payment By'], ['paymentAttachment', 'Payment Attachment'],
  ['paymentStatus', 'Payment Status'], ['paymentRemarks', 'Payment Remarks'],
  ['tallyPlanDate', 'Tally Plan Date'], ['tallyActualDate', 'Tally Actual Date'], ['tallyDelay', 'Tally Delay'],
  ['tallyVoucherNumber', 'Tally Voucher Number'], ['tallyEntryDate', 'Tally Entry Date'], ['tallyEntryBy', 'Tally Entry By'],
  ['ledgerName', 'Ledger Name'], ['costCenter', 'Cost Center'], ['tallyAmount', 'Tally Amount'],
  ['tallyAttachment', 'Tally Attachment'], ['tallyStatus', 'Tally Status'], ['tallyRemarks', 'Tally Remarks'],
  ['currentWorkflowStep', 'Current Workflow Step'], ['overallStatus', 'Overall Status'],
  ['totalWorkflowDelay', 'Total Workflow Delay'], ['createdBy', 'Created By'], ['createdTimestamp', 'Created Timestamp'],
  ['lastUpdatedBy', 'Last Updated By'], ['lastUpdatedTimestamp', 'Last Updated Timestamp'],
  ['finalCompletionDate', 'Final Completion Date'],
];

const COURIER_FIELDS = COURIER_SCHEMA.map(([f]) => f);
const COURIER_HEADERS = COURIER_SCHEMA.map(([, h]) => h);
const NUM_FIELDS = new Set(['expectedCourierCharges', 'approvedAmount', 'billAmount', 'gstAmount', 'totalBillAmount', 'paidAmount', 'tallyAmount', 'totalWorkflowDelay']);
const NULL_NUM_FIELDS = new Set(['requestDelay', 'approvalDelay', 'billDelay', 'paymentDelay', 'tallyDelay']);
const TS_FIELDS = new Set(['approvalTimestamp', 'createdTimestamp', 'lastUpdatedTimestamp']);

const MASTER_DROPDOWN_COLUMNS = [
  ['Request By', 'requestBy', []],
  ['Company', 'companies', []],
  ['Department', 'departments', []],
  ['Courier Type', 'courierTypes', ['Document', 'Parcel', 'Material', 'Other']],
  ['Courier Company / Vendor Name', 'vendors', []],
  ['Priority', 'priorities', ['Normal', 'Urgent']],
  ['Payment Mode', 'paymentModes', ['NEFT / RTGS', 'UPI', 'IMPS', 'Bank Transfer', 'Cheque', 'Cash']],
  ['Role', 'roles', LOGIN_ROLES],
];

const BASE_FIELDS = 'requestId requestDate requestBy department company courierCompany currentWorkflowStep overallStatus createdBy';
const PAGE_FIELDS = {
  dashboard: 'requestId requestDate requestBy company expectedCourierCharges requestPlanDate requestActualDate requestStatus approvalPlanDate approvalActualDate approvalStatus approvedAmount billPlanDate billActualDate totalBillAmount billStatus paymentPlanDate paymentActualDate paidAmount paymentStatus tallyPlanDate tallyActualDate tallyAmount tallyStatus overallStatus createdBy',
  'request-list': `${BASE_FIELDS} courierType fromLocation toLocation receiverName receiverMobile courierPurpose priority expectedCourierCharges trackingNumber requestAttachment requestRemarks requestStatus approvalPlanDate approvalActualDate approvalStatus billPlanDate billActualDate billStatus paymentPlanDate paymentActualDate paymentStatus tallyActualDate tallyStatus createdTimestamp`,
  'management-approval': `${BASE_FIELDS} courierPurpose priority expectedCourierCharges requestStatus approvalPlanDate approvalActualDate approvalDelay approvalBy approvalStatus approvedAmount approvalRemarks approvalTimestamp`,
  'bill-received': `${BASE_FIELDS} expectedCourierCharges trackingNumber approvalActualDate approvalStatus approvedAmount billPlanDate billActualDate billDelay billNumber billDate billAmount gstAmount totalBillAmount billAttachment billVerifiedBy billVerificationDate billStatus billRemarks paymentPlanDate paymentStatus`,
  'make-payment': `${BASE_FIELDS} approvalStatus approvedAmount billActualDate billNumber totalBillAmount billAttachment billStatus paymentPlanDate paymentActualDate paymentDelay paymentMode paymentReference paymentDate paidAmount paymentBy paymentAttachment paymentStatus paymentRemarks tallyPlanDate`,
  'tally-entry': `${BASE_FIELDS} approvalStatus billNumber totalBillAmount paymentActualDate paymentMode paymentReference paidAmount paymentStatus tallyPlanDate tallyActualDate tallyDelay tallyVoucherNumber tallyEntryDate tallyEntryBy ledgerName costCenter tallyAmount tallyAttachment tallyStatus tallyRemarks`,
};

const REQUEST_FIELDS = 'requestDate requestBy department company courierType courierCompany fromLocation toLocation receiverName receiverMobile courierPurpose priority expectedCourierCharges trackingNumber requestAttachment requestRemarks requestStatus approvalPlanDate'.split(' ');

const STAGE_RULES = {
  approve: { roles: ['Admin', 'Management'], fields: ['approvedAmount', 'approvalRemarks'] },
  reject: { roles: ['Admin', 'Management'], fields: ['approvedAmount', 'approvalRemarks'] },
  record_bill: { roles: ['Admin', 'Accounts / Bill Verification'], fields: 'billActualDate billNumber billDate billAmount gstAmount totalBillAmount billAttachment billRemarks'.split(' ') },
  make_payment: { roles: ['Admin', 'Accounts / Bill Verification', 'Management'], fields: 'paymentActualDate paymentMode paymentReference paymentDate paidAmount paymentAttachment paymentRemarks'.split(' ') },
  complete_tally: { roles: ['Admin', 'Tally Operator'], fields: 'tallyActualDate tallyVoucherNumber tallyEntryDate ledgerName costCenter tallyAmount tallyAttachment tallyRemarks'.split(' ') },
};

let _ssCache = null;
const norm_ = (v) => String(v || '').trim().toLowerCase();
const tz_ = () => getSpreadsheet_(false).getSpreadsheetTimeZone() || Session.getScriptTimeZone();
const todayStr_ = () => Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
const nowStr_ = () => Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
const cache_ = () => CacheService.getScriptCache();

function cacheGetJson_(key) {
  const raw = cache_().get(key);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}

function cachePutJson_(key, value, ttl) {
  try {
    const json = JSON.stringify(value);
    if (json.length < 90000) cache_().put(key, json, ttl);
  } catch (e) {}
}

function getSpreadsheet_(allowCreate = true) {
  if (_ssCache) return _ssCache;
  const props = PropertiesService.getScriptProperties();
  const id = CONFIG.SPREADSHEET_ID || props.getProperty('PASMIN_SPREADSHEET_ID');
  if (id) return (_ssCache = SpreadsheetApp.openById(id));
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) { props.setProperty('PASMIN_SPREADSHEET_ID', active.getId()); return (_ssCache = active); }
  if (!allowCreate) throw new Error('Configure the spreadsheet ID in Apps Script.');
  const created = SpreadsheetApp.create('Pasmin Courier Management');
  props.setProperty('PASMIN_SPREADSHEET_ID', created.getId());
  return (_ssCache = created);
}

function findExistingCourierTab_(ss) {
  const cacheKey = 'courier-tab-name-v2:' + ss.getId();
  const cachedName = cache_().get(cacheKey);
  if (cachedName) {
    const cachedSheet = ss.getSheetByName(cachedName);
    if (cachedSheet) return cachedSheet;
  }

  const sheets = ss.getSheets();
  const preferredNames = [norm_(CONFIG.SHEET_NAME), 'courier fms', 'courier master'];
  for (const preferred of preferredNames) {
    const match = sheets.find((s) => norm_(s.getName()) === preferred);
    if (match) {
      cache_().put(cacheKey, match.getName(), 3600);
      return match;
    }
  }

  for (const s of sheets) {
    const nameNorm = norm_(s.getName());
    if (nameNorm === 'logins' || nameNorm === 'master') continue;
    const lastRow = s.getLastRow(), lastCol = s.getLastColumn();
    if (lastRow < 1 || lastCol < 1) continue;
    const grid = s.getRange(1, 1, Math.min(10, lastRow), Math.min(10, lastCol)).getValues();
    if (grid.some((row) => row.some((v) => norm_(v) === 'request id'))) {
      cache_().put(cacheKey, s.getName(), 3600);
      return s;
    }
  }
  return null;
}

function getCourierSheet_(create = false) {
  const ss = getSpreadsheet_(create);
  let sheet = findExistingCourierTab_(ss);
  if (sheet) {
    if (create && sheet.getLastRow() === 0) initCourierHeaders_(sheet);
    return sheet;
  }
  if (!create) throw new Error('Courier tab not found: ' + CONFIG.SHEET_NAME);

  const sheets = ss.getSheets();
  if (sheets.length === 1 && sheets[0].getLastRow() === 0) {
    sheets[0].setName(CONFIG.SHEET_NAME);
    sheet = sheets[0];
  } else {
    sheet = ss.insertSheet(CONFIG.SHEET_NAME);
  }
  initCourierHeaders_(sheet);
  return sheet;
}

function initCourierHeaders_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, COURIER_HEADERS.length).setValues([COURIER_HEADERS])
      .setBackground('#DBEAFE').setFontColor('#0F172A').setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  cache_().remove('courier-layout-v3:' + sheet.getSheetId());
}

function setupDatabase() {
  const ss = getSpreadsheet_(true);
  const sheet = getCourierSheet_(true);
  initCourierHeaders_(sheet);
  setupDropdownMaster();
  getAttachmentsFolder_();
  return { spreadsheetId: ss.getId(), spreadsheetUrl: ss.getUrl(), sheetName: sheet.getName() };
}

function getAttachmentsFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = CONFIG.DRIVE_FOLDER_ID || props.getProperty('PASMIN_DRIVE_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const it = DriveApp.getFoldersByName(CONFIG.DRIVE_FOLDER_NAME);
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder(CONFIG.DRIVE_FOLDER_NAME);
  props.setProperty('PASMIN_DRIVE_FOLDER_ID', folder.getId());
  return folder;
}

// --- Auth & Users (logins tab) ---

const publicUser_ = (u) => ({ name: u.name, username: u.username, role: u.role, accessType: u.accessType });
const isLoginEnabled_ = (u) => Boolean(u && u.name && u.verifier && u.accessType === 'Full' && LOGIN_ROLES.includes(u.role));
const findLoginUser_ = (users, key) => {
  const m = users.filter((u) => norm_(u.username) === key);
  return m.length === 1 ? m[0] : null;
};

function readLoginContext_() {
  const sheet = getSpreadsheet_(false).getSheetByName('logins');
  if (!sheet) throw new Error('The logins tab is missing.');
  const lastRow = sheet.getLastRow();
  const values = lastRow > 0 ? sheet.getRange(1, 1, lastRow, LOGIN_HEADERS.length).getValues() : [[]];
  if (lastRow < 1 || !LOGIN_HEADERS.every((h, i) => h === norm_(values[0][i]))) {
    throw new Error('The logins tab must have Name, User Name, Password, Role and Access type in A1:E1.');
  }
  const users = values.slice(1).reduce((acc, r, i) => {
    const username = String(r[1] || '').trim();
    if (username) acc.push({ rowNumber: i + 2, name: String(r[0] || '').trim(), username, verifier: String(r[2] || ''), role: String(r[3] || '').trim(), accessType: String(r[4] || '').trim() });
    return acc;
  }, []);
  return { sheet, users };
}

function passwordVerifier_(password, salt) {
  const props = PropertiesService.getScriptProperties();
  const pepper = props.getProperty('PASMIN_LOGIN_PEPPER') || (() => {
    const next = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('PASMIN_LOGIN_PEPPER', next);
    return next;
  })();
  return 'hmac-v1:' + salt + ':' + Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(salt + ':' + password, pepper));
}

function sameSecret_(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function readLoginUsersCached_(forceRefresh) {
  if (!forceRefresh) {
    const cached = cacheGetJson_('logins-users-v1');
    if (cached) return { sheet: null, users: cached };
  }
  const ctx = readLoginContext_();
  cachePutJson_('logins-users-v1', ctx.users, 60);
  return ctx;
}

function handleLogin_(payload) {
  const username = norm_(payload.username);
  const password = typeof payload.password === 'string' ? payload.password : '';
  if (!username || username.length > 100 || !password || password.length > 256) throw new Error('Invalid username or password.');

  const attemptKey = 'login-attempts:' + username;
  const attempts = Number(cache_().get(attemptKey)) || 0;
  if (attempts >= 5) throw new Error('Too many sign-in attempts. Try again in 15 minutes.');
  cache_().put(attemptKey, String(attempts + 1), 900);

  const { sheet, users } = readLoginUsersCached_(true);
  const user = findLoginUser_(users, username);
  if (!isLoginEnabled_(user)) throw new Error('Invalid username or password.');

  const parts = user.verifier.split(':');
  const hashed = parts[0] === 'hmac-v1';
  if (!sameSecret_(hashed ? passwordVerifier_(password, parts[1]) : password, user.verifier)) {
    throw new Error('Invalid username or password.');
  }
  if (!hashed) {
    const lock = LockService.getScriptLock();
    lock.waitLock(25000);
    try {
      user.verifier = passwordVerifier_(password, Utilities.getUuid());
      sheet.getRange(user.rowNumber, 3).setValue(user.verifier);
      cache_().remove('logins-users-v1');
    } finally {
      if (lock.hasLock()) lock.releaseLock();
    }
  }

  cache_().remove(attemptKey);
  const token = Utilities.getUuid() + Utilities.getUuid();
  cache_().put('login-session:' + token, JSON.stringify({ username, verifier: user.verifier, role: user.role }), LOGIN_SESSION_SECONDS);
  let dropdownOptions = null;
  let nextRequestId = '';
  try { dropdownOptions = readDropdownMaster_(user, false); } catch (e) {}
  try {
    const cSheet = getCourierSheet_(user.role === 'Admin');
    const layout = getCourierLayout_(cSheet, false);
    const count = cSheet.getLastRow() - layout.startRow + 1;
    const ids = count > 0 ? cSheet.getRange(layout.startRow, layout.idCol + 1, count, 1).getValues().map(([v]) => v) : [];
    nextRequestId = computeNextRequestId_(ids, 'PAS-CR');
  } catch (e) {}
  return { token, expiresIn: LOGIN_SESSION_SECONDS, user: publicUser_(user), dropdownOptions, nextRequestId };
}

function requireLogin_(token, forceRefresh = false) {
  const invalid = 'Your session has ended. Sign out and sign in again.';
  if (typeof token !== 'string' || !/^[a-f0-9-]{72}$/.test(token)) throw new Error(invalid);
  const session = cacheGetJson_('login-session:' + token);
  if (!session) throw new Error(invalid);
  const user = findLoginUser_(readLoginUsersCached_(forceRefresh).users, session.username);
  if (!isLoginEnabled_(user) || user.verifier !== session.verifier || user.role !== session.role) throw new Error(invalid);
  return user;
}

function saveLoginUser_(payload, actor) {
  const name = String(payload.name || '').trim(), username = String(payload.username || '').trim();
  const key = norm_(username), original = norm_(payload.originalUsername), role = String(payload.role || '');
  const password = typeof payload.password === 'string' ? payload.password : '';
  if (!name || name.length > 100 || !username || username.length > 100 || /^[=+@-]/.test(name) || /^[=+@-]/.test(username) || !LOGIN_ROLES.includes(role)) {
    throw new Error('Enter a valid name, username and role.');
  }
  if ((!original || password) && (password.length < 6 || password.length > 256)) {
    throw new Error('Use a password between 6 and 256 characters.');
  }
  const { sheet, users } = readLoginContext_();
  const existing = original ? findLoginUser_(users, original) : null;
  if (original && !existing) throw new Error('User not found or username is duplicated.');
  if (users.some((u) => u !== existing && norm_(u.username) === key)) throw new Error('That username already exists.');
  if (original && original === norm_(actor.username) && (key !== original || role !== actor.role)) {
    throw new Error('Ask another Admin to change your username or role.');
  }
  const verifier = password ? passwordVerifier_(password, Utilities.getUuid()) : existing.verifier;
  const row = existing ? existing.rowNumber : sheet.getLastRow() + 1;
  sheet.getRange(row, 1, 1, LOGIN_HEADERS.length).setNumberFormat('@').setValues([[name, username, verifier, role, 'Full']]);
  cache_().remove('logins-users-v1');
  return publicUser_({ name, username, role, accessType: 'Full' });
}

// --- Master Dropdowns (master tab) ---

function getDropdownSheet_(allowCreate) {
  const ss = getSpreadsheet_(false);
  const sheet = ss.getSheetByName('master');
  if (sheet) return sheet;
  if (!allowCreate) throw new Error('Create a tab named master for form dropdowns.');
  return ss.insertSheet('master');
}

function setupDropdownMaster() {
  const sheet = getDropdownSheet_(true);
  const lock = LockService.getScriptLock();
  const ownLock = !lock.hasLock();
  if (ownLock) lock.waitLock(25000);
  try {
    const lastCol = sheet.getLastColumn();
    const names = new Set((lastCol ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : []).map(norm_));
    const missing = MASTER_DROPDOWN_COLUMNS.filter(([header]) => !names.has(header.toLowerCase()));
    if (missing.length) {
      const width = lastCol + missing.length;
      if (width > sheet.getMaxColumns()) sheet.insertColumnsAfter(sheet.getMaxColumns(), width - sheet.getMaxColumns());
      const size = Math.max(...missing.map(([, , defs]) => defs.length));
      const rows = [missing.map(([header]) => header)];
      for (let r = 0; r < size; r++) rows.push(missing.map(([, , defs]) => defs[r] || ''));
      sheet.getRange(1, lastCol + 1, rows.length, missing.length).setValues(rows);
      sheet.getRange(1, lastCol + 1, 1, missing.length).setBackground('#DBEAFE').setFontColor('#0F172A').setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
    cache_().remove('dropdown-master-v1');
    SpreadsheetApp.flush();
  } finally {
    if (ownLock && lock.hasLock()) lock.releaseLock();
  }
}

function readDropdownMaster_(actor) {
  const sheet = getDropdownSheet_(actor.role === 'Admin');
  let data = sheet.getDataRange().getValues();
  if (actor.role === 'Admin') {
    const headerSet = new Set((data[0] || []).map(norm_));
    if (MASTER_DROPDOWN_COLUMNS.some(([header]) => !headerSet.has(header.toLowerCase()))) {
      setupDropdownMaster();
      data = sheet.getDataRange().getValues();
    }
  }
  const headers = (data[0] || []).map(norm_);
  const options = {};
  MASTER_DROPDOWN_COLUMNS.forEach(([header, key, defaults]) => {
    const idx = headers.indexOf(header.toLowerCase());
    if (idx >= 0 && idx !== headers.lastIndexOf(header.toLowerCase())) throw new Error('Duplicate dropdown header in master: ' + header);
    const vals = idx < 0 ? defaults.slice() : Array.from(new Set(data.slice(1).map((r) => String(r[idx] || '').trim()).filter(Boolean)));
    options[key] = key === 'roles' ? vals.filter((r) => LOGIN_ROLES.includes(r)) : vals;
  });
  return options;
}

// --- Courier Queries & Calculations ---

function computeDelayDays_(planStr, actualStr) {
  const pm = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(planStr || '').trim());
  if (!pm) return '';
  const am = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(actualStr || todayStr_()).trim());
  if (!am) return '';
  const diff = Math.floor((new Date(+am[1], +am[2] - 1, +am[3]) - new Date(+pm[1], +pm[2] - 1, +pm[3])) / 86400000);
  return diff > 0 ? diff : 0;
}

const formatCell_ = (val, field, tz) =>
  val == null || val === '' ? '' : val instanceof Date ? Utilities.formatDate(val, tz, TS_FIELDS.has(field) ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd') : String(val);

function timestampDate_(val, tz) {
  if (val instanceof Date) return Utilities.formatDate(val, tz || tz_(), 'yyyy-MM-dd');
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(val || '').trim());
  return m ? m[1] : todayStr_();
}

function deriveStageMeta_(obj) {
  const isRejected = obj.approvalStatus === 'Rejected';
  if (isRejected) return { step: 'Rejected', status: 'Rejected' };
  if (obj.tallyActualDate || obj.tallyStatus === 'Completed') return { step: 'Completed', status: 'Completed' };
  if (obj.paymentActualDate || obj.paymentStatus === 'Paid') return { step: 'Step 5: Tally Entry', status: 'Payment Done - Tally Pending' };
  if (obj.billActualDate || obj.billStatus === 'Received' || obj.billStatus === 'Verified') return { step: 'Step 4: Make Payment', status: 'Bill Received - Payment Pending' };
  if (obj.approvalActualDate || obj.approvalStatus === 'Approved') return { step: 'Step 3: Bill Received', status: 'Approved - Bill Pending' };
  if (obj.approvalPlanDate || obj.requestStatus === 'Submitted') return { step: 'Step 2: Mgmt Approval', status: 'Pending Approval' };
  return { step: 'Step 1: Courier Request', status: 'Draft' };
}

function rowToObj_(arr) {
  const obj = {};
  COURIER_FIELDS.forEach((f, i) => {
    const v = arr[i];
    obj[f] = NUM_FIELDS.has(f) ? (Number(v) || 0) : NULL_NUM_FIELDS.has(f) ? (v === '' || v == null ? null : Number(v)) : (v == null ? '' : v);
  });
  return obj;
}

function userCanReadCourier_(rec, actor) {
  if (actor.role !== 'Employee') return true;
  const keys = [norm_(actor.name), norm_(actor.username)];
  return keys.includes(norm_(rec.createdBy)) || keys.includes(norm_(rec.requestBy));
}

const HEADER_TO_FIELD = (() => {
  const map = {};
  COURIER_SCHEMA.forEach(([field, header]) => {
    const n = norm_(header);
    map[n] = field;
    map[n.replace(/[^a-z0-9]/g, '')] = field;
  });
  Object.assign(map, {
    requestid: 'requestId',
    'courier company / vendor name': 'courierCompany',
    couriercompanyvendorname: 'courierCompany',
    couriervendor: 'courierCompany',
    'receiver mobile number': 'receiverMobile',
    receivermobilenumber: 'receiverMobile',
    'payment ref no': 'paymentReference',
    paymentrefno: 'paymentReference',
    'utr / ref no': 'paymentReference',
  });
  return map;
})();

function matchHeaderField_(cell) {
  const n = norm_(cell);
  return HEADER_TO_FIELD[n] || HEADER_TO_FIELD[n.replace(/[^a-z0-9]/g, '')] || null;
}

function getCourierLayout_(sheet, forceRefresh = false) {
  const cacheKey = 'courier-layout-v3:' + sheet.getSheetId();
  if (!forceRefresh) {
    const cached = cacheGetJson_(cacheKey);
    if (cached && cached.colMap && cached.colMap.requestId != null) return cached;
  }
  const lastRow = sheet.getLastRow(), lastCol = sheet.getLastColumn();
  if (lastRow === 0 || lastCol === 0) {
    initCourierHeaders_(sheet);
    const colMap = Object.fromEntries(COURIER_FIELDS.map((f, i) => [f, i]));
    const layout = { headerRow: 1, startRow: 2, lastCol: COURIER_HEADERS.length, idCol: 0, timestampCol: null, colMap };
    cachePutJson_(cacheKey, layout, 300);
    return layout;
  }
  const scan = sheet.getRange(1, 1, Math.min(10, lastRow), lastCol).getValues();
  let headerIdx = -1;
  for (let r = 0; r < scan.length; r++) {
    if (scan[r].some((v) => matchHeaderField_(v) === 'requestId')) { headerIdx = r; break; }
  }
  if (headerIdx === -1) {
    throw new Error(sheet.getName() + ' must have a "Request ID" header in rows 1–10.');
  }
  const colMap = {};
  let timestampCol = null;
  scan[headerIdx].forEach((h, c) => {
    if (norm_(h) === 'timestamp') timestampCol = c;
    const f = matchHeaderField_(h);
    if (f && colMap[f] === undefined) colMap[f] = c;
  });
  const layout = { headerRow: headerIdx + 1, startRow: headerIdx + 2, lastCol, idCol: colMap.requestId, timestampCol, colMap };
  cachePutJson_(cacheKey, layout, 300);
  return layout;
}

const courierVer_ = () => cache_().get('courier-ver-v3') || (cache_().put('courier-ver-v3', '1', 21600), '1');
const bumpCourierVer_ = () => cache_().put('courier-ver-v3', Utilities.getUuid().slice(0, 8), 21600);

function computeNextRequestId_(ids, prefix) {
  const base = String(prefix || 'PAS-CR') + '-' + new Date().getFullYear() + '-';
  const max = ids.reduce((hi, v) => {
    const id = String(v || '').trim(), s = id.slice(base.length);
    return id.startsWith(base) && /^\d+$/.test(s) ? Math.max(hi, Number(s)) : hi;
  }, 0);
  return base + String(max + 1).padStart(4, '0');
}

function rowObjFromRaw_(raw, layout, tz) {
  const obj = rowToObj_(COURIER_FIELDS.map((f) => {
    const c = layout.colMap[f];
    return c === undefined ? '' : formatCell_(raw[c], f, tz);
  }));
  if (!obj.createdTimestamp && layout.timestampCol !== null) {
    obj.createdTimestamp = formatCell_(raw[layout.timestampCol], 'createdTimestamp', tz);
  }
  const meta = deriveStageMeta_(obj);
  if (!obj.currentWorkflowStep) obj.currentWorkflowStep = meta.step;
  if (!obj.overallStatus) obj.overallStatus = meta.status;
  return obj;
}

function readCourierColumns_(sheet, layout, count, columns, tz) {
  const values = sheet.getRange(layout.startRow, 1, count, layout.lastCol).getValues();
  return values.map((row) => columns.map((c) => {
    const f = COURIER_FIELDS[c], colIdx = layout.colMap[f];
    if (colIdx === undefined) {
      return f === 'createdTimestamp' && layout.timestampCol !== null
        ? formatCell_(row[layout.timestampCol], f, tz)
        : '';
    }
    return formatCell_(row[colIdx], f, tz);
  }));
}

function buildDashboardResponse_(sheet, layout, count, tz, actor, prefix) {
  const metrics = { total: 0, todays: 0, pending: 0, approvalPending: 0, approved: 0, rejected: 0, billReceivedPending: 0, paymentPending: 0, tallyPending: 0, completed: 0, overdue: 0, totalExpenses: 0 };
  const stepDelayData = [
    { step: '1. Request', totalDelay: 0, delayedCount: 0, color: '#0284C7' },
    { step: '2. Approval', totalDelay: 0, delayedCount: 0, color: '#2563EB' },
    { step: '3. Bill', totalDelay: 0, delayedCount: 0, color: '#0D9488' },
    { step: '4. Payment', totalDelay: 0, delayedCount: 0, color: '#D97706' },
    { step: '5. Tally', totalDelay: 0, delayedCount: 0, color: '#16A34A' },
  ];
  if (count < 1) {
    return { dashboard: { metrics, companyChartData: [], stepDelayData, attentionRecords: [], nextRequestId: computeNextRequestId_([], prefix) } };
  }

  const rawValues = sheet.getRange(layout.startRow, 1, count, layout.lastCol).getValues();
  const today = todayStr_(), companyMap = {}, activeCandidates = [], allIds = [];
  const val = (raw, f) => {
    const c = layout.colMap[f];
    return c === undefined ? '' : raw[c];
  };
  const cell = (raw, f) => {
    const c = layout.colMap[f];
    return c === undefined ? '' : formatCell_(raw[c], f, tz);
  };

  rawValues.forEach((raw) => {
    const reqId = String(val(raw, 'requestId') || '').trim();
    if (!reqId) return;
    allIds.push(reqId);
    if (!userCanReadCourier_({ createdBy: cell(raw, 'createdBy'), requestBy: cell(raw, 'requestBy') }, actor)) return;

    metrics.total++;
    if (cell(raw, 'requestDate') === today) metrics.todays++;

    const appS = cell(raw, 'approvalStatus'), tallyS = cell(raw, 'tallyStatus');
    const appPlan = cell(raw, 'approvalPlanDate'), appActual = cell(raw, 'approvalActualDate');
    const billPlan = cell(raw, 'billPlanDate'), billActual = cell(raw, 'billActualDate');
    const payPlan = cell(raw, 'paymentPlanDate'), payActual = cell(raw, 'paymentActualDate');
    const tallyPlan = cell(raw, 'tallyPlanDate'), tallyActual = cell(raw, 'tallyActualDate');
    const isRejected = appS === 'Rejected';
    const isCompleted = Boolean(tallyActual) || tallyS === 'Completed';
    if (isCompleted) metrics.completed++; else if (isRejected) metrics.rejected++; else metrics.pending++;
    if (appPlan && !appActual) metrics.approvalPending++;
    if (appS === 'Approved') metrics.approved++;
    if (!isRejected && appActual && billPlan && !billActual) metrics.billReceivedPending++;
    if (!isRejected && billActual && payPlan && !payActual) metrics.paymentPending++;
    if (!isRejected && payActual && tallyPlan && !tallyActual) metrics.tallyPending++;
    const reqActualForDelay = appPlan || cell(raw, 'requestActualDate');

    const amt = Number(val(raw, 'tallyAmount')) || Number(val(raw, 'paidAmount')) || Number(val(raw, 'totalBillAmount')) ||
      Number(val(raw, 'approvedAmount')) || Number(val(raw, 'expectedCourierCharges')) || 0;
    if (!isRejected) metrics.totalExpenses += amt;

    const shortName = String(val(raw, 'company') || '').trim().replace('Pasmin ', '').replace(' Pvt. Ltd.', '');
    if (!companyMap[shortName]) companyMap[shortName] = { name: shortName, requests: 0, expense: 0 };
    companyMap[shortName].requests++;
    if (!isRejected) companyMap[shortName].expense += amt;

    let overdue = false;
    [[cell(raw, 'requestPlanDate'), reqActualForDelay], [appPlan, appActual],
     [isRejected ? '' : billPlan, billActual], [isRejected ? '' : payPlan, payActual],
     [isRejected ? '' : tallyPlan, tallyActual]].forEach(([plan, actual], s) => {
      const d = Number(computeDelayDays_(plan, actual)) || 0;
      if (d > 0) { stepDelayData[s].totalDelay += d; stepDelayData[s].delayedCount++; }
      if (!isCompleted && !isRejected && plan && !actual && d > 0) overdue = true;
    });
    if (overdue) metrics.overdue++;
    if (!isCompleted && !isRejected) activeCandidates.push({ raw, overdue: overdue ? 1 : 0 });
  });

  const attentionRecords = activeCandidates.sort((a, b) => b.overdue - a.overdue).slice(0, 6).map(({ raw }) => rowObjFromRaw_(raw, layout, tz));
  return {
    dashboard: {
      metrics,
      companyChartData: Object.values(companyMap),
      stepDelayData,
      attentionRecords,
      nextRequestId: computeNextRequestId_(allIds, prefix),
    },
  };
}

function readCourierPage_(payload, actor) {
  const page = payload.page;
  if (page !== 'new-request' && !Object.prototype.hasOwnProperty.call(PAGE_FIELDS, page)) throw new Error('Unknown courier page.');

  if (page !== 'new-request' && !payload.refresh) {
    const cacheKey = `page:${courierVer_()}:${page}:${actor.role === 'Employee' ? 'emp:' + norm_(actor.username) : 'all'}`;
    const cached = cacheGetJson_(cacheKey);
    if (cached) return cached;
  }

  const sheet = getCourierSheet_(actor.role === 'Admin');
  const layout = getCourierLayout_(sheet, Boolean(payload.refresh));
  const count = sheet.getLastRow() - layout.startRow + 1, tz = tz_();

  if (page === 'new-request') {
    const ids = count > 0 ? sheet.getRange(layout.startRow, layout.idCol + 1, count, 1).getValues().map(([v]) => v) : [];
    return { nextRequestId: computeNextRequestId_(ids, payload.prefix) };
  }

  const cacheKey = `page:${courierVer_()}:${page}:${actor.role === 'Employee' ? 'emp:' + norm_(actor.username) : 'all'}`;
  const needed = new Set(PAGE_FIELDS[page].split(' '));
  const columns = COURIER_FIELDS.map((f, i) => (needed.has(f) ? i : -1)).filter((i) => i >= 0);
  let result;
  if (page === 'dashboard') {
    result = buildDashboardResponse_(sheet, layout, count, tz, actor, payload.prefix);
  } else if (count < 1) {
    result = { columns, rows: [], nextRequestId: page === 'request-list' ? computeNextRequestId_([], payload.prefix) : undefined };
  } else {
    const rows = readCourierColumns_(sheet, layout, count, columns, tz);
    const off = Object.fromEntries(columns.map((c, i) => [COURIER_FIELDS[c], i]));
    const stageOk = (r) =>
      page === 'management-approval' ? Boolean(r[off.approvalPlanDate] || r[off.approvalActualDate]) :
      page === 'bill-received' ? r[off.approvalStatus] !== 'Rejected' && Boolean(r[off.approvalActualDate]) && Boolean(r[off.billPlanDate] || r[off.billActualDate]) :
      page === 'make-payment' ? r[off.approvalStatus] !== 'Rejected' && Boolean(r[off.billActualDate]) && Boolean(r[off.paymentPlanDate] || r[off.paymentActualDate]) :
      page === 'tally-entry' ? r[off.approvalStatus] !== 'Rejected' && Boolean(r[off.paymentActualDate]) && Boolean(r[off.tallyPlanDate] || r[off.tallyActualDate]) : true;
    result = {
      columns,
      rows: rows.filter((r) => r[off.requestId].trim() && userCanReadCourier_({ createdBy: r[off.createdBy], requestBy: r[off.requestBy] }, actor) && stageOk(r)),
      nextRequestId: page === 'request-list' ? computeNextRequestId_(rows.map((r) => r[off.requestId]), payload.prefix) : undefined,
    };
  }
  cachePutJson_(cacheKey, result, 45);
  return result;
}

function findCourierRow_(sheet, layout, requestId) {
  const count = sheet.getLastRow() - layout.startRow + 1, target = String(requestId || '').trim();
  if (count < 1 || !target) throw new Error('Courier record not found.');
  const ids = sheet.getRange(layout.startRow, layout.idCol + 1, count, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0] || '').trim() === target) return layout.startRow + i;
  throw new Error('Request ID not found: ' + target);
}

function readCourierDetail_(payload, actor) {
  const sheet = getCourierSheet_(false), layout = getCourierLayout_(sheet, false), row = findCourierRow_(sheet, layout, payload.requestId), tz = tz_();
  const record = rowObjFromRaw_(sheet.getRange(row, 1, 1, layout.lastCol).getValues()[0], layout, tz);
  if (!userCanReadCourier_(record, actor)) throw new Error('Request is outside your access.');
  return record;
}

// --- Create & Workflow Updates ---

const applyFields_ = (target, source, fields) => fields.forEach((f) => { if (Object.prototype.hasOwnProperty.call(source, f)) target[f] = source[f]; });
const literalVal_ = (v) => (v == null ? '' : typeof v === 'string' && v.startsWith('=') ? "'" + v : v);

function ensureColumns_(sheet, layout, fields) {
  const missing = fields.filter((f) => layout.colMap[f] === undefined);
  if (!missing.length) return;
  const width = layout.lastCol + missing.length;
  if (width > sheet.getMaxColumns()) sheet.insertColumnsAfter(sheet.getMaxColumns(), width - sheet.getMaxColumns());
  const headers = missing.map((f) => COURIER_HEADERS[COURIER_FIELDS.indexOf(f)]);
  const headerRange = sheet.getRange(layout.headerRow, layout.lastCol + 1, 1, missing.length);
  headerRange.setValues([headers]);
  sheet.getRange(layout.headerRow, layout.idCol + 1).copyFormatToRange(sheet, layout.lastCol + 1, width, layout.headerRow, layout.headerRow);
  missing.forEach((f, i) => { layout.colMap[f] = layout.lastCol + i; });
  layout.lastCol = width;
  cache_().remove('courier-layout-v3:' + sheet.getSheetId());
}

function writeMappedFields_(sheet, layout, rowIndex, rec, fields, timestampValue) {
  ensureColumns_(sheet, layout, fields);
  const updates = [];
  if (timestampValue !== undefined && layout.timestampCol !== null) {
    updates.push([layout.timestampCol, literalVal_(timestampValue)]);
  }
  fields.forEach((f) => {
    const col = layout.colMap[f];
    if (col !== undefined) updates.push([col, literalVal_(rec[f])]);
  });
  updates.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < updates.length;) {
    let end = i + 1;
    while (end < updates.length && updates[end][0] === updates[end - 1][0] + 1) end++;
    const vals = updates.slice(i, end).map(([, v]) => v);
    sheet.getRange(rowIndex, updates[i][0] + 1, 1, vals.length).setValues([vals]);
    i = end;
  }
}

function hasFormulaInCol_(sheet, layout, rowIndex, field) {
  const col = layout.colMap[field];
  if (col === undefined) return false;
  const checkRows = Array.from(new Set([layout.headerRow, layout.startRow, rowIndex]));
  return checkRows.some((r) => Boolean(sheet.getRange(r, col + 1).getFormula()));
}

function setRequestStage_(rec, actor, tsVal, tz) {
  if (rec.requestStatus !== 'Draft' && rec.requestStatus !== 'Submitted') throw new Error('Invalid courier request status.');
  if (actor.role === 'Employee') rec.requestBy = actor.name;
  rec.approvalPlanDate = rec.requestStatus === 'Submitted' ? timestampDate_(tsVal, tz) : '';
}

function handleCreateRequest_(payload) {
  const submitted = payload.record || {}, actor = payload.actor;
  if (actor.role !== 'Admin' && actor.role !== 'Employee') throw new Error('Unauthorized: Only Admin or Employee roles can create courier requests.');
  const rec = { requestId: String(submitted.requestId || '').trim() };
  if (!/^.+-\d{4}-\d{4,}$/.test(rec.requestId)) throw new Error('Invalid Request ID.');

  const sheet = getCourierSheet_(true);
  const layout = getCourierLayout_(sheet, false);
  const tz = tz_(), nowTs = nowStr_();

  applyFields_(rec, submitted, REQUEST_FIELDS);
  setRequestStage_(rec, actor, nowTs, tz);

  const lastRow = sheet.getLastRow();
  let targetRow = layout.startRow;
  if (lastRow >= layout.startRow) {
    const colVals = sheet.getRange(layout.startRow, layout.idCol + 1, lastRow - layout.startRow + 1, 1).getValues();
    let lastIdIdx = -1;
    const ids = colVals.map(([v], idx) => {
      const id = String(v || '').trim();
      if (id) lastIdIdx = idx;
      return id;
    });
    targetRow = layout.startRow + lastIdIdx + 1;
    if (ids.includes(rec.requestId)) {
      const base = rec.requestId.replace(/\d+$/, '');
      const max = ids.reduce((hi, id) => (id.startsWith(base) ? Math.max(hi, Number(id.slice(base.length)) || 0) : hi), 0);
      rec.requestId = base + String(max + 1).padStart(4, '0');
    }
  }

  const createFields = ['requestId', ...REQUEST_FIELDS];
  if (targetRow > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), targetRow - sheet.getMaxRows());
  writeMappedFields_(sheet, layout, targetRow, rec, createFields, nowTs);
  SpreadsheetApp.flush();
  bumpCourierVer_();
  return rowObjFromRaw_(sheet.getRange(targetRow, 1, 1, layout.lastCol).getValues()[0], layout, tz);
}

function handleUpdateWorkflow_(payload) {
  const rec = payload.record || {}, action = payload.workflowAction, actor = payload.actor;
  const sheet = getCourierSheet_(false), layout = getCourierLayout_(sheet, false);
  const rowIndex = findCourierRow_(sheet, layout, rec.requestId), tz = tz_();
  const rawRow = sheet.getRange(rowIndex, 1, 1, layout.lastCol).getValues()[0];
  const existing = rowObjFromRaw_(rawRow, layout, tz);
  if (!userCanReadCourier_(existing, actor)) throw new Error('Request is outside your access.');
  if (existing.approvalStatus === 'Rejected' && action !== 'edit_request') throw new Error('Rejected requests cannot proceed to subsequent workflow stages.');

  const rowTs = layout.timestampCol !== null && rawRow[layout.timestampCol] ? rawRow[layout.timestampCol] : existing.createdTimestamp;
  const next = Object.assign({}, existing);
  let touched = [];
  if (action === 'edit_request') {
    if (!['Admin', 'Employee'].includes(actor.role) || existing.requestStatus !== 'Draft') throw new Error('Only Admin or the requesting Employee can edit a draft.');
    applyFields_(next, rec, REQUEST_FIELDS);
    setRequestStage_(next, actor, rowTs, tz);
    touched = [...REQUEST_FIELDS];
  } else {
    const rule = STAGE_RULES[action];
    if (!rule) throw new Error('Unsupported workflow action.');
    if (!rule.roles.includes(actor.role)) throw new Error('Unauthorized role for workflow action: ' + action);
    if (action === 'approve' || action === 'reject') {
      if (action === 'reject' && !String(rec.approvalRemarks || '').trim()) throw new Error('Rejection remarks are mandatory.');
      if (!existing.approvalPlanDate || existing.approvalActualDate) throw new Error('This request is not pending Mgmt Approval.');
      applyFields_(next, rec, rule.fields);
      const ok = action === 'approve';
      const approvalActualDate = existing.approvalActualDate || rec.approvalActualDate || todayStr_();
      Object.assign(next, {
        approvedAmount: ok ? (Number(next.approvedAmount) || 0) : 0,
        approvalBy: actor.name,
        approvalStatus: ok ? 'Approved' : 'Rejected',
        approvalActualDate,
      });
      touched = ['approvedAmount', 'approvalRemarks', 'approvalBy', 'approvalStatus', 'approvalActualDate'];
      if (ok && !existing.billPlanDate && !hasFormulaInCol_(sheet, layout, rowIndex, 'billPlanDate')) {
        next.billPlanDate = String(rec.billPlanDate || '').trim() || approvalActualDate;
        touched.push('billPlanDate');
      }
    } else if (action === 'record_bill') {
      if (!existing.approvalActualDate || !existing.billPlanDate || existing.billActualDate) {
        throw new Error('Bill Received requires Approval Actual Date and Bill Plan Date to be filled, and Bill Actual Date to be empty.');
      }
      applyFields_(next, rec, rule.fields);
      const billActualDate = existing.billActualDate || rec.billActualDate || todayStr_();
      Object.assign(next, {
        billActualDate,
        billVerifiedBy: actor.name,
        billVerificationDate: todayStr_(),
        billStatus: 'Received',
      });
      touched = ['billActualDate', 'billNumber', 'billDate', 'billAmount', 'gstAmount', 'totalBillAmount', 'billAttachment', 'billVerifiedBy', 'billVerificationDate', 'billStatus', 'billRemarks'];
      if (!existing.paymentPlanDate && !hasFormulaInCol_(sheet, layout, rowIndex, 'paymentPlanDate')) {
        next.paymentPlanDate = String(rec.paymentPlanDate || '').trim() || billActualDate;
        touched.push('paymentPlanDate');
      }
    } else if (action === 'make_payment') {
      if (!existing.billActualDate || !existing.paymentPlanDate || existing.paymentActualDate) {
        throw new Error('Make Payment requires Bill Actual Date and Payment Plan Date to be filled, and Payment Actual Date to be empty.');
      }
      applyFields_(next, rec, rule.fields);
      const paymentActualDate = existing.paymentActualDate || rec.paymentActualDate || todayStr_();
      Object.assign(next, {
        paymentActualDate,
        paymentBy: actor.name,
        paymentStatus: 'Paid',
      });
      touched = ['paymentActualDate', 'paymentMode', 'paymentReference', 'paymentDate', 'paidAmount', 'paymentBy', 'paymentAttachment', 'paymentStatus', 'paymentRemarks'];
      if (!existing.tallyPlanDate && !hasFormulaInCol_(sheet, layout, rowIndex, 'tallyPlanDate')) {
        next.tallyPlanDate = String(rec.tallyPlanDate || '').trim() || paymentActualDate;
        touched.push('tallyPlanDate');
      }
    } else if (action === 'complete_tally') {
      if (!existing.paymentActualDate || !existing.tallyPlanDate || existing.tallyActualDate) {
        throw new Error('Tally Entry requires Payment Actual Date and Tally Plan Date to be filled, and Tally Actual Date to be empty.');
      }
      applyFields_(next, rec, rule.fields);
      Object.assign(next, {
        tallyActualDate: existing.tallyActualDate || rec.tallyActualDate || todayStr_(),
        tallyEntryBy: actor.name,
        tallyStatus: 'Completed',
      });
      touched = ['tallyActualDate', 'tallyVoucherNumber', 'tallyEntryDate', 'tallyEntryBy', 'ledgerName', 'costCenter', 'tallyAmount', 'tallyAttachment', 'tallyStatus', 'tallyRemarks'];
    }
  }

  writeMappedFields_(sheet, layout, rowIndex, next, Array.from(new Set(touched)));
  SpreadsheetApp.flush();
  bumpCourierVer_();
  return rowObjFromRaw_(sheet.getRange(rowIndex, 1, 1, layout.lastCol).getValues()[0], layout, tz);
}

function handleUploadAttachment_(payload) {
  const file = getAttachmentsFolder_().createFile(
    Utilities.newBlob(Utilities.base64Decode(payload.base64Data), payload.mimeType || 'application/octet-stream', Date.now() + '_' + payload.fileName)
  );
  return { fileId: file.getId(), fileName: payload.fileName, webViewLink: file.getUrl() };
}

// --- HTTP Entrypoints ---

const jsonOut_ = (obj) => ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);

function doGet() {
  return jsonOut_({ success: true, message: 'Pasmin Single-Sheet 5-Step Courier API is active.' });
}

function doPost(e) {
  let lock;
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    const action = body.action, payload = body.payload || {};
    if (['saveUser', 'initDatabase', 'createRequest', 'updateWorkflow', 'uploadAttachment'].includes(action)) {
      lock = LockService.getScriptLock();
      lock.waitLock(25000);
    }
    if (action === 'login') return jsonOut_({ success: true, data: handleLogin_(payload) });

    const actor = requireLogin_(body.sessionToken, Boolean(payload.refresh));
    payload.actor = actor;
    const admin = () => { if (actor.role !== 'Admin') throw new Error('Only Admin can manage users or initialize the database.'); };

    const handlers = {
      logout: () => (cache_().remove('login-session:' + body.sessionToken), undefined),
      listUsers: () => (admin(), readLoginContext_().users.map(publicUser_)),
      saveUser: () => (admin(), saveLoginUser_(payload, actor)),
      initDatabase: () => (admin(), setupDatabase()),
      getCourierPage: () => readCourierPage_(payload, actor),
      getCourierDetail: () => readCourierDetail_(payload, actor),
      getDropdownOptions: () => readDropdownMaster_(actor),
      createRequest: () => handleCreateRequest_(payload),
      updateWorkflow: () => handleUpdateWorkflow_(payload),
      uploadAttachment: () => handleUploadAttachment_(payload),
    };
    if (!Object.prototype.hasOwnProperty.call(handlers, action)) throw new Error('Unsupported action: ' + action);
    return jsonOut_({ success: true, data: handlers[action]() });
  } catch (err) {
    return jsonOut_({ success: false, error: err.message || String(err) });
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}
