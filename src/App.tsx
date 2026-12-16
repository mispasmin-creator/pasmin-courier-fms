import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Database,
  LayoutDashboard,
  ListChecks,
  Loader2,
  Menu,
  Package,
  Receipt,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ActiveUser,
  CompanyMaster,
  ConfirmationState,
  CourierRecord,
  DashboardSummary,
  DepartmentMaster,
  DropdownOptions,
  PageId,
  PasminDatabase,
  VendorMaster,
  WorkflowHistoryEntry,
} from './types/courier';
import { buildInitialDatabase, isSampleCourierRecord, removeSampleEntries } from './data/seedData';
import {
  formatCurrency,
  getCurrentTimestamp,
  getTodayISO,
  isBillReceivedHistory,
  isBillReceivedPending,
  isMakePaymentHistory,
  isMakePaymentPending,
  isMgmtApprovalHistory,
  isMgmtApprovalPending,
  isTallyEntryHistory,
  isTallyEntryPending,
  recalculateRecordDelays,
} from './utils/delay';
import {
  generateNextHistoryId,
  generateNextMasterId,
} from './utils/schema';
import { canAccessPage, filterRecordsForUser } from './utils/permissions';
import { deriveHistoryFromRecords } from './services/googleSheetsService';
import {
  gasCreateCourierRequest,
  gasLoadCourierPage,
  gasLoadCourierDetail,
  gasLoadDashboard,
  gasLoadDropdownOptions,
  gasLoadNextRequestId,
  gasSignOut,
  SessionExpiredError,
  SheetLoginSession,
  gasUpdateCourierWorkflow,
  gasUploadFile,
} from './services/appsScriptService';
import { ConfirmDialog } from './components/ConfirmDialog';
import { RecordDetailModal } from './components/RecordDetailModal';
import {
  ApprovalActionModal,
  ApprovalPayload,
  BillReceivedModal,
  BillReceivedPayload,
  MakePaymentModal,
  MakePaymentPayload,
  QuickSubmitPayload,
  Step1QuickSubmitModal,
  TallyEntryModal,
  TallyEntryPayload,
} from './components/WorkflowActionModals';
import { SmartActionType } from './components/SmartActionButton';
import { DashboardPage } from './pages/DashboardPage';
import { NewCourierRequestPage } from './pages/NewCourierRequestPage';
import {
  BillReceivedPage,
  CourierRequestListPage,
  MakePaymentPage,
  ManagementApprovalPage,
  SegmentedTabBar,
  TallyEntryPage,
  WorkflowStageTab,
} from './pages/WorkflowStagePages';
import { SheetSignInPage } from './pages/SheetSignInPage';
import { UserManagementPage } from './pages/UserManagementPage';

const LOCAL_DB_KEY = 'pasmin_courier_db_v2';
const LOCAL_MASTERS_KEY = 'pasmin_masters_v1';
const LOCAL_SESSION_KEY = 'pasmin_auth_session_v1';
const SESSION_PAGE_KEY = 'pasmin_active_page_v1';
const SESSION_BOOTSTRAP_KEY = 'pasmin_bootstrap_cache_v1';
const SESSION_DASHBOARD_KEY = 'pasmin_dashboard_cache_v1';

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'request-list', label: 'Courier Request', icon: ListChecks },
  { id: 'management-approval', label: 'Mgmt Approval', icon: ShieldCheck },
  { id: 'bill-received', label: 'Bill Received', icon: Receipt },
  { id: 'make-payment', label: 'Make Payment', icon: CreditCard },
  { id: 'tally-entry', label: 'Tally Entry', icon: ClipboardCheck },
  { id: 'user-management', label: 'User Management', icon: UserCheck },
];

type LocalMastersBundle = Pick<
  PasminDatabase,
  'employees' | 'vendors' | 'companies' | 'departments' | 'approvers' | 'settings'
>;

function loadInitialLocalDb(): PasminDatabase {
  const defaults = buildInitialDatabase();
  let base = defaults;
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PasminDatabase;
      if (parsed && Array.isArray(parsed.records) && Array.isArray(parsed.companies)) {
        base = {
          ...defaults,
          ...parsed,
          records: parsed.records.map(recalculateRecordDelays),
        };
      }
    }
  } catch {
    // Fall back to the empty workspace and default settings.
  }
  try {
    const rawMasters = localStorage.getItem(LOCAL_MASTERS_KEY);
    if (rawMasters) {
      const m = JSON.parse(rawMasters) as Partial<LocalMastersBundle>;
      const mergedSettings =
        Array.isArray(m.settings) && m.settings.length > 0
          ? [
              ...m.settings,
              ...defaults.settings.filter((s) => !m.settings!.some((existing) => existing.key === s.key)),
            ]
          : base.settings;
      base = {
        ...base,
        employees: Array.isArray(m.employees) && m.employees.length > 0 ? m.employees : base.employees,
        vendors: Array.isArray(m.vendors) && m.vendors.length > 0 ? m.vendors : base.vendors,
        companies: Array.isArray(m.companies) && m.companies.length > 0 ? m.companies : base.companies,
        departments: Array.isArray(m.departments) && m.departments.length > 0 ? m.departments : base.departments,
        approvers: Array.isArray(m.approvers) && m.approvers.length > 0 ? m.approvers : base.approvers,
        settings: mergedSettings,
      };
    }
  } catch {
    // ignore
  }
  return removeSampleEntries(base);
}

function loadStoredSession(expectedUrl: string): SheetLoginSession | null {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SheetLoginSession;
    if (
      !parsed ||
      parsed.url !== expectedUrl ||
      !parsed.token ||
      !parsed.user?.username ||
      !parsed.expiresAt ||
      parsed.expiresAt <= Date.now() + 15000
    ) {
      localStorage.removeItem(LOCAL_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveStoredSession(session: SheetLoginSession | null) {
  try {
    if (!session) {
      localStorage.removeItem(LOCAL_SESSION_KEY);
      return;
    }
    const expiresAt = session.expiresAt || Date.now() + session.expiresIn * 1000;
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify({
      url: session.url,
      token: session.token,
      expiresIn: session.expiresIn,
      expiresAt,
      user: session.user,
    }));
  } catch {
    // ignore
  }
}

function clearWorkspaceSessionCache() {
  try {
    sessionStorage.removeItem(SESSION_PAGE_KEY);
    sessionStorage.removeItem(SESSION_BOOTSTRAP_KEY);
    sessionStorage.removeItem(SESSION_DASHBOARD_KEY);
    sessionStorage.removeItem('pasmin_users_cache_v1');
  } catch {
    // ignore
  }
}

function incrementRequestId(id: string, prefix: string): string {
  const match = /^(.*-)(\d+)$/.exec(id.trim());
  if (match) {
    const nextNum = Number(match[2]) + 1;
    return `${match[1]}${String(nextNum).padStart(match[2].length, '0')}`;
  }
  return `${prefix}-${new Date().getFullYear()}-0001`;
}

export default function App() {
  const loginUrl = import.meta.env.VITE_APPSCRIPT_URL?.trim() || '';
  const [session, setSession] = useState<SheetLoginSession | null>(() => loadStoredSession(loginUrl));

  function handleSignIn(nextSession: SheetLoginSession) {
    const normalized: SheetLoginSession = {
      ...nextSession,
      expiresAt: nextSession.expiresAt || Date.now() + nextSession.expiresIn * 1000,
    };
    saveStoredSession(normalized);
    setSession(normalized);
  }

  function signOut() {
    if (session) void gasSignOut(session).catch(() => {});
    saveStoredSession(null);
    clearWorkspaceSessionCache();
    setSession(null);
  }

  useEffect(() => {
    if (!session) return;
    const expiresAt = session.expiresAt || Date.now() + session.expiresIn * 1000;
    const remaining = Math.max(1000, expiresAt - Date.now());
    const timer = window.setTimeout(() => {
      saveStoredSession(null);
      clearWorkspaceSessionCache();
      setSession(null);
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [session]);

  if (!session) {
    return <SheetSignInPage configuredUrl={loginUrl} onSignIn={handleSignIn} />;
  }

  return <CourierWorkspace session={session} onSignOut={signOut} />;
}

function recordBelongsToPage(page: PageId, record: CourierRecord): boolean {
  switch (page) {
    case 'management-approval':
      return isMgmtApprovalPending(record) || isMgmtApprovalHistory(record);
    case 'bill-received':
      return isBillReceivedPending(record) || isBillReceivedHistory(record);
    case 'make-payment':
      return isMakePaymentPending(record) || isMakePaymentHistory(record);
    case 'tally-entry':
      return isTallyEntryPending(record) || isTallyEntryHistory(record);
    default:
      return true;
  }
}

function readBootstrapCache(session: SheetLoginSession): {
  dropdownOptions?: DropdownOptions;
  nextRequestId?: string;
  loadedAt?: number;
} | null {
  try {
    const raw = sessionStorage.getItem(SESSION_BOOTSTRAP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      url: string;
      username: string;
      dropdownOptions?: DropdownOptions;
      nextRequestId?: string;
      loadedAt: number;
    };
    if (parsed.url !== session.url || parsed.username !== session.user.username) return null;
    if (Date.now() - parsed.loadedAt > 600000) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeBootstrapCache(
  session: SheetLoginSession,
  patch: { dropdownOptions?: DropdownOptions; nextRequestId?: string },
) {
  try {
    const prev = readBootstrapCache(session) || {};
    sessionStorage.setItem(SESSION_BOOTSTRAP_KEY, JSON.stringify({
      url: session.url,
      username: session.user.username,
      dropdownOptions: patch.dropdownOptions ?? prev.dropdownOptions,
      nextRequestId: patch.nextRequestId ?? prev.nextRequestId,
      loadedAt: Date.now(),
    }));
  } catch {
    // ignore
  }
}

function readCachedDashboard(session: SheetLoginSession): { summary: DashboardSummary; loadedAt: number } | null {
  try {
    const raw = sessionStorage.getItem(SESSION_DASHBOARD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      url: string;
      username: string;
      summary: DashboardSummary;
      loadedAt: number;
    };
    if (parsed.url !== session.url || parsed.username !== session.user.username) return null;
    if (Date.now() - parsed.loadedAt > 180000) return null;
    return { summary: parsed.summary, loadedAt: parsed.loadedAt };
  } catch {
    return null;
  }
}

function writeCachedDashboard(session: SheetLoginSession, summary: DashboardSummary | null) {
  try {
    if (!summary) {
      sessionStorage.removeItem(SESSION_DASHBOARD_KEY);
      return;
    }
    sessionStorage.setItem(SESSION_DASHBOARD_KEY, JSON.stringify({
      url: session.url,
      username: session.user.username,
      summary,
      loadedAt: Date.now(),
    }));
  } catch {
    // ignore
  }
}

function readStoredPage(role: SheetLoginSession['user']['role']): PageId {
  try {
    const raw = sessionStorage.getItem(SESSION_PAGE_KEY);
    const normalized = (raw === 'new-request' ? 'request-list' : raw) as PageId | null;
    if (normalized && canAccessPage(role, normalized)) return normalized;
  } catch {
    // ignore
  }
  return 'dashboard';
}

function CourierWorkspace({ session, onSignOut }: {
  session: SheetLoginSession;
  onSignOut: () => void;
}) {
  const [db, setDb] = useState<PasminDatabase>(() => ({
    ...loadInitialLocalDb(),
    records: [],
    history: [],
  }));
  const initialBootstrap = useMemo(() => {
    if (session.dropdownOptions || session.nextRequestId) {
      writeBootstrapCache(session, {
        dropdownOptions: session.dropdownOptions || undefined,
        nextRequestId: session.nextRequestId || undefined,
      });
    }
    return readBootstrapCache(session);
  }, [session]);
  const initialDash = useMemo(() => readCachedDashboard(session), [session]);

  const pageCache = useRef(new Map<PageId, { records: CourierRecord[]; loadedAt: number }>());
  const pageRequests = useRef(new Map<PageId, Promise<CourierRecord[]>>());
  const dashboardCache = useRef<{ summary?: DashboardSummary; records?: CourierRecord[]; loadedAt: number } | null>(
    initialDash ? { summary: initialDash.summary, loadedAt: initialDash.loadedAt } : null
  );
  const dashboardRequest = useRef<Promise<{ summary?: DashboardSummary; records?: CourierRecord[] }> | null>(null);
  const detailCache = useRef(new Map<string, { record: CourierRecord; loadedAt: number }>());
  const pageRequestId = useRef(0);
  const detailRequestId = useRef(0);
  const initDropdowns = session.dropdownOptions || initialBootstrap?.dropdownOptions || null;
  const initNextId = session.nextRequestId || initialBootstrap?.nextRequestId || '';
  const dropdownCache = useRef<{ options: DropdownOptions; loadedAt: number } | null>(
    initDropdowns
      ? { options: initDropdowns, loadedAt: session.dropdownOptions ? Date.now() : (initialBootstrap?.loadedAt || 0) }
      : null
  );
  const dropdownRequest = useRef<Promise<DropdownOptions> | null>(null);
  const nextRequestIdRef = useRef(initNextId);
  const prefetchedRef = useRef(false);
  const [recordsPage, setRecordsPage] = useState<PageId | null>(initialDash ? 'dashboard' : null);
  const [dashboardSummary, setDashboardSummary] = useState<DashboardSummary | null>(initialDash?.summary || null);
  const [nextRequestId, setNextRequestId] = useState(initNextId);
  const [dropdownOptions, setDropdownOptions] = useState<DropdownOptions | null>(initDropdowns);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [userRefresh, setUserRefresh] = useState(0);
  const [activePage, setActivePage] = useState<PageId>(() => readStoredPage(session.user.role));
  const [requestTab, setRequestTab] = useState<'new' | 'history'>('new');
  const [stageInitialTab, setStageInitialTab] = useState<WorkflowStageTab>('pending');
  const [stageTabSyncKey, setStageTabSyncKey] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(true);

  const mainScrollRef = useRef<HTMLDivElement | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  // Toast notifications
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modals
  const [viewingRecord, setViewingRecord] = useState<CourierRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<CourierRecord | null>(null);
  const [quickSubmitTarget, setQuickSubmitTarget] = useState<CourierRecord | null>(null);
  const [approvalTarget, setApprovalTarget] = useState<CourierRecord | null>(null);
  const [billTarget, setBillTarget] = useState<CourierRecord | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<CourierRecord | null>(null);
  const [tallyTarget, setTallyTarget] = useState<CourierRecord | null>(null);

  // Explicit Confirmation Dialog (mandatory before workflow actions & Google Sheets/Drive writes)
  const [confirmState, setConfirmState] = useState<ConfirmationState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // Keep saved master values available for the workflow.
  useEffect(() => {
    try {
      const mastersBundle: LocalMastersBundle = {
        employees: db.employees,
        vendors: db.vendors,
        companies: db.companies,
        departments: db.departments,
        approvers: db.approvers,
        settings: db.settings,
      };
      localStorage.setItem(LOCAL_MASTERS_KEY, JSON.stringify(mastersBundle));
    } catch {
      // ignore storage quota errors
    }
  }, [db.employees, db.vendors, db.companies, db.departments, db.approvers, db.settings]);

  // Merges records from the single Google Sheet into app state, auto-derives history,
  // and auto-adds any new Company / Department / Vendor names discovered in sheet rows.
  const applyRemoteRecords = (remoteRecords: CourierRecord[]) => {
    const normalized = remoteRecords.filter((record) => !isSampleCourierRecord(record));

    setDb((prev) => {
      const existingCompanies = new Set(prev.companies.map((c) => c.companyName.toLowerCase()));
      const companyIds = new Set(prev.companies.map((c) => c.companyId));
      const extraCompanies: CompanyMaster[] = [];
      normalized.forEach((r) => {
        const name = r.company.trim();
        if (name && !existingCompanies.has(name.toLowerCase())) {
          existingCompanies.add(name.toLowerCase());
          const companyId = generateNextMasterId('CMP', companyIds);
          companyIds.add(companyId);
          extraCompanies.push({
            companyId,
            companyName: name,
            code: name.slice(0, 4).toUpperCase(),
            location: r.fromLocation || '',
            gstin: '',
            status: 'Active',
          });
        }
      });

      const existingDepts = new Set(prev.departments.map((d) => d.departmentName.toLowerCase()));
      const departmentIds = new Set(prev.departments.map((d) => d.departmentId));
      const extraDepts: DepartmentMaster[] = [];
      normalized.forEach((r) => {
        const name = r.department.trim();
        if (name && !existingDepts.has(name.toLowerCase())) {
          existingDepts.add(name.toLowerCase());
          const departmentId = generateNextMasterId('DEP', departmentIds);
          departmentIds.add(departmentId);
          extraDepts.push({
            departmentId,
            departmentName: name,
            costCenterCode: r.costCenter || `CC-${prev.departments.length + extraDepts.length + 1}`,
            hodName: '',
            status: 'Active',
          });
        }
      });

      const existingVendors = new Set(prev.vendors.map((v) => v.vendorName.toLowerCase()));
      const vendorIds = new Set(prev.vendors.map((v) => v.vendorId));
      const extraVendors: VendorMaster[] = [];
      normalized.forEach((r) => {
        const name = r.courierCompany.trim();
        if (name && !existingVendors.has(name.toLowerCase())) {
          existingVendors.add(name.toLowerCase());
          const vendorId = generateNextMasterId('VND', vendorIds);
          vendorIds.add(vendorId);
          extraVendors.push({
            vendorId,
            vendorName: name,
            contactPerson: '',
            mobile: '',
            email: '',
            gstNumber: '',
            defaultSlaDays: 5,
            status: 'Active',
          });
        }
      });

      return {
        ...prev,
        records: normalized,
        companies: [...prev.companies, ...extraCompanies],
        departments: [...prev.departments, ...extraDepts],
        vendors: [...prev.vendors, ...extraVendors],
      };
    });
  };

  const activeUser: ActiveUser = useMemo(() => {
    const { username, name, role } = session.user;
    const employee = db.employees.find((entry) =>
      entry.email.toLowerCase() === username.toLowerCase() || entry.employeeName.toLowerCase() === name.toLowerCase(),
    );
    return {
      id: username,
      name,
      email: username,
      role,
      department: employee?.department || '',
      company: employee?.company || '',
    };
  }, [db.employees, session.user]);

  // Ensure activePage is permitted when role changes
  useEffect(() => {
    if (!canAccessPage(activeUser.role, activePage)) {
      setActivePage('dashboard');
    }
  }, [activeUser.role, activePage]);

  const visibleRecords = useMemo(
    () => recordsPage === activePage ? filterRecordsForUser(db.records, activeUser) : [],
    [db.records, activeUser, recordsPage, activePage]
  );

  const getSettingText = (key: string, fallback: string): string => {
    const found = db.settings.find((s) => s.key === key);
    return found?.value?.trim() || fallback;
  };

  const requestIdPrefix = getSettingText('REQUEST_ID_PREFIX', 'PAS-CR');
  const defaultLedger = getSettingText('DEFAULT_LEDGER_NAME', 'Courier & Postage Expenses');

  const companyNames = useMemo(
    () => (dropdownOptions ? dropdownOptions.companies : db.companies.map((c) => c.companyName)),
    [db.companies, dropdownOptions],
  );
  const departmentNames = useMemo(
    () => (dropdownOptions ? dropdownOptions.departments : db.departments.map((d) => d.departmentName)),
    [db.departments, dropdownOptions],
  );
  const viewedHistory = useMemo(() => {
    if (!viewingRecord) return [];
    const recorded = db.history.filter((entry) => entry.requestId === viewingRecord.requestId);
    const derived = deriveHistoryFromRecords([viewingRecord]).filter(
      (entry) => !recorded.some((item) => item.workflowStep === entry.workflowStep),
    );
    return [...recorded, ...derived.map((entry) => ({ ...entry, historyId: `derived-${entry.historyId}` }))];
  }, [db.history, viewingRecord]);

  const openConfirmation = (cfg: Omit<ConfirmationState, 'isOpen'>) => {
    setConfirmState({ ...cfg, isOpen: true });
  };

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshDropdownsInBackground();
    };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const updateNextRequestId = (id: string) => {
    if (!id) return;
    nextRequestIdRef.current = id;
    setNextRequestId(id);
    writeBootstrapCache(session, { nextRequestId: id });
  };

  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_PAGE_KEY, activePage);
    } catch {
      // ignore
    }
  }, [activePage]);

  const handleSessionError = (err: unknown): boolean => {
    if (err instanceof SessionExpiredError) {
      onSignOut();
      return true;
    }
    return false;
  };

  const executeConfirmedAction = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } catch (err) {
      if (handleSessionError(err)) return;
      showToast('error', err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setConfirmBusy(false);
    }
  };

  function loadDropdownOptions(force = false): Promise<DropdownOptions> {
    if (dropdownRequest.current && !force) return dropdownRequest.current;
    if (!force && dropdownCache.current && Date.now() - dropdownCache.current.loadedAt < 300000) {
      return Promise.resolve(dropdownCache.current.options);
    }
    if (force && dropdownRequest.current) return dropdownRequest.current;
    const request = gasLoadDropdownOptions(session, force)
      .then((options) => {
        dropdownCache.current = { options, loadedAt: Date.now() };
        setDropdownOptions(options);
        writeBootstrapCache(session, { dropdownOptions: options });
        return options;
      })
      .catch((err) => {
        handleSessionError(err);
        throw err;
      })
      .finally(() => { dropdownRequest.current = null; });
    dropdownRequest.current = request;
    return request;
  }

  function refreshDropdownsInBackground() {
    if (!dropdownCache.current || Date.now() - dropdownCache.current.loadedAt > 5000) {
      void loadDropdownOptions(true).catch(() => {});
    }
  }

  function prefetchPrimaryStage(role: SheetLoginSession['user']['role']) {
    if (prefetchedRef.current) return;
    prefetchedRef.current = true;
    const stage: Exclude<PageId, 'user-management' | 'dashboard'> | null =
      role === 'Admin' || role === 'Employee' ? 'request-list' :
      role === 'Management' ? 'management-approval' :
      role === 'Accounts / Bill Verification' ? 'bill-received' :
      role === 'Tally Operator' ? 'tally-entry' : null;
    if (!stage || pageCache.current.has(stage) || pageRequests.current.has(stage)) return;
    const inFlight = gasLoadCourierPage(session, stage, false)
      .then((res) => {
        pageCache.current.set(stage, { records: res.records, loadedAt: Date.now() });
        if (res.nextRequestId) updateNextRequestId(res.nextRequestId);
        return res.records;
      })
      .catch(() => [] as CourierRecord[])
      .finally(() => {
        if (pageRequests.current.get(stage) === inFlight) pageRequests.current.delete(stage);
      });
    pageRequests.current.set(stage, inFlight);
  }

  async function loadActivePage(page: PageId, force = false) {
    const requestId = ++pageRequestId.current;
    setPageError(null);
    const hasCachedPage =
      (page === 'dashboard' && Boolean(dashboardCache.current && !force && Date.now() - dashboardCache.current.loadedAt < 120000)) ||
      (page === 'user-management' && Boolean(!force && dropdownCache.current)) ||
      (page !== 'dashboard' && page !== 'user-management' &&
        Boolean(pageCache.current.get(page) && !force && Date.now() - pageCache.current.get(page)!.loadedAt < 180000));

    if (!hasCachedPage) setSyncing(true);
    try {
      const needBlockingDropdowns =
        (page === 'user-management' || page === 'request-list') && (force || !dropdownCache.current);
      const dropdownPromise = needBlockingDropdowns ? loadDropdownOptions(force) : null;
      if (!needBlockingDropdowns) {
        if (force) {
          void loadDropdownOptions(true).catch(() => {});
        } else if (!dropdownCache.current) {
          void loadDropdownOptions(false).catch(() => {});
        } else {
          refreshDropdownsInBackground();
        }
      }

      if (page === 'user-management') {
        if (dropdownPromise) await dropdownPromise;
      } else if (page === 'dashboard') {
        const cached = dashboardCache.current;
        let data = cached && !force && Date.now() - cached.loadedAt < 120000 ? cached : null;
        if (!data) {
          let pending = !force ? dashboardRequest.current : null;
          if (!pending) {
            const inFlight = gasLoadDashboard(session, force).finally(() => {
              if (dashboardRequest.current === inFlight) dashboardRequest.current = null;
            });
            dashboardRequest.current = inFlight;
            pending = inFlight;
          }
          const loaded = await pending;
          data = { ...loaded, loadedAt: Date.now() };
          dashboardCache.current = data;
          if (loaded.summary) writeCachedDashboard(session, loaded.summary);
        }
        if (requestId !== pageRequestId.current) return;
        if (data.summary) {
          setDashboardSummary(data.summary);
          setRecordsPage('dashboard');
          if (data.summary.nextRequestId) updateNextRequestId(data.summary.nextRequestId);
        } else if (data.records) {
          setDashboardSummary(null);
          applyRemoteRecords(data.records);
          setRecordsPage('dashboard');
        }
        prefetchPrimaryStage(activeUser.role);
      } else {
        const cached = pageCache.current.get(page);
        let records = cached?.records;
        if (!cached || force || Date.now() - cached.loadedAt >= 180000) {
          let pending = !force ? pageRequests.current.get(page) : undefined;
          if (!pending) {
            const inFlight = gasLoadCourierPage(session, page, force)
              .then((res) => {
                if (res.nextRequestId) updateNextRequestId(res.nextRequestId);
                return res.records;
              })
              .finally(() => {
                if (pageRequests.current.get(page) === inFlight) pageRequests.current.delete(page);
              });
            pageRequests.current.set(page, inFlight);
            pending = inFlight;
          }
          records = await pending;
        }
        if (dropdownPromise) await dropdownPromise;
        if (page === 'request-list' && (force || !nextRequestIdRef.current)) {
          const next = await gasLoadNextRequestId(session, requestIdPrefix);
          if (requestId === pageRequestId.current) updateNextRequestId(next.nextRequestId);
        }
        if (requestId !== pageRequestId.current || !records) return;
        if (records !== cached?.records) pageCache.current.set(page, { records, loadedAt: Date.now() });
        applyRemoteRecords(records);
        setRecordsPage(page);
      }
    } catch (err) {
      if (handleSessionError(err)) return;
      if (requestId === pageRequestId.current) {
        const msg = err instanceof Error ? err.message : 'Could not load this page.';
        setPageError(msg);
        showToast('error', msg);
      }
    } finally {
      if (requestId === pageRequestId.current) setSyncing(false);
    }
  }

  useEffect(() => {
    void loadActivePage(activePage);
    return () => { pageRequestId.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage, session]);

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [activePage, requestTab]);

  const handleRefreshFromBackend = () => {
    detailCache.current.clear();
    writeCachedDashboard(session, null);
    if (activePage === 'user-management') setUserRefresh((key) => key + 1);
    void loadActivePage(activePage, true);
  };

  const openRecord = async (
    record: CourierRecord,
    open: (detail: CourierRecord) => void,
    withDropdowns = false,
  ) => {
    const cachedDetail = detailCache.current.get(record.requestId);
    if (cachedDetail && Date.now() - cachedDetail.loadedAt < 120000) {
      if (withDropdowns && !dropdownCache.current) {
        await loadDropdownOptions().catch(() => {});
      }
      open(cachedDetail.record);
      return;
    }

    const requestId = ++detailRequestId.current;
    setLoadingDetail(true);
    try {
      const [detail] = await Promise.all([
        gasLoadCourierDetail(session, record.requestId),
        withDropdowns ? loadDropdownOptions() : undefined,
      ]);
      detailCache.current.set(record.requestId, { record: detail, loadedAt: Date.now() });
      if (requestId === detailRequestId.current) open(detail);
    } catch (err) {
      if (handleSessionError(err)) return;
      if (requestId === detailRequestId.current) {
        showToast('error', err instanceof Error ? err.message : 'Could not load the courier request.');
      }
    } finally {
      if (requestId === detailRequestId.current) setLoadingDetail(false);
    }
  };

  const openActionModalFast = (
    record: CourierRecord,
    open: (detail: CourierRecord) => void,
    withDropdowns = false,
  ) => {
    if (activePage === 'dashboard' && !dashboardSummary) {
      void openRecord(record, open, withDropdowns);
      return;
    }
    if (withDropdowns && !dropdownOptions) {
      void loadDropdownOptions()
        .then(() => open(record))
        .catch((err) => showToast('error', err instanceof Error ? err.message : 'Could not load dropdown options.'));
      return;
    }
    if (withDropdowns) refreshDropdownsInBackground();
    open(record);
  };

  useEffect(() => () => { detailRequestId.current++; }, [activePage]);

  const openEditRequest = (record: CourierRecord) => {
    if (activePage === 'request-list') {
      setEditingRecord(record);
      setRequestTab('new');
      if (!dropdownCache.current) {
        void loadDropdownOptions().catch(() => {});
      }
      return;
    }
    void openRecord(record, (detail) => {
      setEditingRecord(detail);
      setRequestTab('new');
      setActivePage('request-list');
    }, true);
  };

  const handleUploadAttachment = async (file: File): Promise<string> => {
    const res = await gasUploadFile(session, file);
    showToast('success', `Uploaded "${file.name}" to Google Drive via Apps Script.`);
    return res.webViewLink;
  };

  const persistCourierChange = async (
    isNew: boolean,
    nextRecord: CourierRecord,
    historyEntry: WorkflowHistoryEntry,
    workflowAction: string
  ) => {
    const record = recalculateRecordDelays(nextRecord);
    const saved = isNew
      ? await gasCreateCourierRequest(session, record)
      : await gasUpdateCourierWorkflow(session, record, workflowAction);
    const computedRecord = recalculateRecordDelays(saved);
    detailCache.current.set(computedRecord.requestId, { record: computedRecord, loadedAt: Date.now() });
    dashboardCache.current = null;
    dashboardRequest.current = null;
    writeCachedDashboard(session, null);
    pageRequests.current.clear();
    pageRequestId.current++;
    setSyncing(false);

    // Patch cached stage lists in place to avoid immediate redundant reload round-trips.
    const stagePages: PageId[] = [
      'request-list',
      'management-approval',
      'bill-received',
      'make-payment',
      'tally-entry',
    ];
    stagePages.forEach((p) => {
      const entry = pageCache.current.get(p);
      if (!entry) return;
      const belongs = recordBelongsToPage(p, computedRecord);
      const exists = entry.records.some((r) => r.requestId === computedRecord.requestId);
      let nextRows = entry.records;
      if (belongs && exists) {
        nextRows = entry.records.map((r) => (r.requestId === computedRecord.requestId ? computedRecord : r));
      } else if (belongs && !exists) {
        nextRows = [computedRecord, ...entry.records];
      } else if (!belongs && exists) {
        nextRows = entry.records.filter((r) => r.requestId !== computedRecord.requestId);
      }
      pageCache.current.set(p, { records: nextRows, loadedAt: Date.now() });
    });

    if (isNew) {
      updateNextRequestId(incrementRequestId(computedRecord.requestId, requestIdPrefix));
    }

    setDb((prev) => ({
      ...prev,
      records: isNew
        ? [computedRecord, ...prev.records]
        : prev.records.map((r) => (r.requestId === computedRecord.requestId ? computedRecord : r)),
      history: [{ ...historyEntry, requestId: computedRecord.requestId }, ...prev.history],
    }));
    return computedRecord;
  };

  /* ============================================================================
   * WORKFLOW TRANSITION HANDLERS (STEPS 1 -> 2 -> 3 -> 4 -> 5)
   * ============================================================================ */
  const handleSaveStep1Request = (
    formData: Partial<CourierRecord>,
    mode: 'Draft' | 'Submitted',
    existing: CourierRecord | null
  ) => {
    const isNew = !existing;
    const reqId = existing ? existing.requestId : formData.requestId || nextRequestId;

    if (isNew && db.records.some((r) => r.requestId === reqId)) {
      showToast('error', `Duplicate Request ID (${reqId}) prevented. Please retry.`);
      return;
    }

    const nowTs = getCurrentTimestamp();
    const today = getTodayISO();
    const prevStatus = existing ? existing.overallStatus : 'New';
    const isSubmitting = mode === 'Submitted';

    const tsDate = existing?.createdTimestamp
      ? existing.createdTimestamp.slice(0, 10)
      : today;
    const approvalPlanDate = isSubmitting ? (existing?.approvalPlanDate || tsDate) : '';

    const updatedRecord: CourierRecord = recalculateRecordDelays({
      requestId: reqId,
      requestDate: formData.requestDate || today,
      requestBy: formData.requestBy || activeUser.name,
      department: formData.department || activeUser.department,
      company: formData.company || activeUser.company,
      courierType: formData.courierType || 'Document',
      courierCompany: formData.courierCompany || '',
      fromLocation: formData.fromLocation || '',
      toLocation: formData.toLocation || '',
      receiverName: formData.receiverName || '',
      receiverMobile: formData.receiverMobile || '',
      courierPurpose: formData.courierPurpose || '',
      priority: formData.priority || 'Normal',
      expectedCourierCharges: Number(formData.expectedCourierCharges) || 0,
      trackingNumber: formData.trackingNumber || '',

      requestPlanDate: existing?.requestPlanDate || '',
      requestActualDate: existing?.requestActualDate || '',
      requestDelay: null,
      requestAttachment: formData.requestAttachment || '',
      requestRemarks: formData.requestRemarks || '',
      requestStatus: mode,

      approvalPlanDate,
      approvalActualDate: existing?.approvalActualDate || '',
      approvalDelay: existing?.approvalDelay ?? null,
      approvalBy: existing?.approvalBy || '',
      approvalStatus: existing?.approvalStatus || '',
      approvedAmount: existing?.approvedAmount || 0,
      approvalRemarks: existing?.approvalRemarks || '',
      approvalTimestamp: existing?.approvalTimestamp || '',

      billPlanDate: existing?.billPlanDate || '',
      billActualDate: existing?.billActualDate || '',
      billDelay: existing?.billDelay ?? null,
      billNumber: existing?.billNumber || '',
      billDate: existing?.billDate || '',
      billAmount: existing?.billAmount || 0,
      gstAmount: existing?.gstAmount || 0,
      totalBillAmount: existing?.totalBillAmount || 0,
      billAttachment: existing?.billAttachment || '',
      billVerifiedBy: existing?.billVerifiedBy || '',
      billVerificationDate: existing?.billVerificationDate || '',
      billStatus: existing?.billStatus || '',
      billRemarks: existing?.billRemarks || '',

      paymentPlanDate: existing?.paymentPlanDate || '',
      paymentActualDate: existing?.paymentActualDate || '',
      paymentDelay: existing?.paymentDelay ?? null,
      paymentMode: existing?.paymentMode || '',
      paymentReference: existing?.paymentReference || '',
      paymentDate: existing?.paymentDate || '',
      paidAmount: existing?.paidAmount || 0,
      paymentBy: existing?.paymentBy || '',
      paymentAttachment: existing?.paymentAttachment || '',
      paymentStatus: existing?.paymentStatus || '',
      paymentRemarks: existing?.paymentRemarks || '',

      tallyPlanDate: existing?.tallyPlanDate || '',
      tallyActualDate: existing?.tallyActualDate || '',
      tallyDelay: existing?.tallyDelay ?? null,
      tallyVoucherNumber: existing?.tallyVoucherNumber || '',
      tallyEntryDate: existing?.tallyEntryDate || '',
      tallyEntryBy: existing?.tallyEntryBy || '',
      ledgerName: existing?.ledgerName || '',
      costCenter: existing?.costCenter || '',
      tallyAmount: existing?.tallyAmount || 0,
      tallyAttachment: existing?.tallyAttachment || '',
      tallyStatus: existing?.tallyStatus || '',
      tallyRemarks: existing?.tallyRemarks || '',

      currentWorkflowStep: isSubmitting
        ? existing?.currentWorkflowStep && existing.currentWorkflowStep !== 'Step 1: Courier Request'
          ? existing.currentWorkflowStep
          : 'Step 2: Mgmt Approval'
        : 'Step 1: Courier Request',
      overallStatus: isSubmitting
        ? existing?.overallStatus && existing.overallStatus !== 'Draft'
          ? existing.overallStatus
          : 'Pending Approval'
        : 'Draft',
      totalWorkflowDelay: 0,
      createdBy: existing?.createdBy || activeUser.name,
      createdTimestamp: existing?.createdTimestamp || nowTs,
      lastUpdatedBy: activeUser.name,
      lastUpdatedTimestamp: nowTs,
      finalCompletionDate: existing?.finalCompletionDate || '',
    });

    const historyEntry: WorkflowHistoryEntry = {
      historyId: generateNextHistoryId(db.history),
      requestId: reqId,
      workflowStep: 'Step 1: Courier Request',
      action: isNew
        ? isSubmitting
          ? 'Submitted Request'
          : 'Saved Draft'
        : isSubmitting
        ? 'Updated & Submitted'
        : 'Updated Draft',
      previousStatus: prevStatus,
      newStatus: updatedRecord.overallStatus,
      actionBy: activeUser.name,
      actionDate: today,
      actionTimestamp: nowTs,
      remarks: updatedRecord.requestRemarks || (isSubmitting ? 'Submitted for Mgmt Approval' : 'Draft saved'),
    };

    openConfirmation({
      title: isSubmitting ? `Submit Courier Request ${reqId}?` : `Save Draft ${reqId}?`,
      message: isSubmitting
        ? 'Submitting will lock Courier Request completion date and automatically move this courier request to Mgmt Approval.'
        : 'This request will be saved as Draft so you can edit and submit it later.',
      detailLines: [
        `Request ID: ${reqId}`,
        `Route: ${updatedRecord.fromLocation} -> ${updatedRecord.toLocation}`,
        `Vendor: ${updatedRecord.courierCompany} · Expected: ${formatCurrency(updatedRecord.expectedCourierCharges)}`,
        ...(isSubmitting ? [`Approval Plan Date: ${approvalPlanDate} (Mgmt Approval -> Pending)`] : []),
      ],
      confirmLabel: isSubmitting ? 'Confirm & Submit' : 'Confirm Save Draft',
      variant: isSubmitting ? 'primary' : 'success',
      onConfirm: async () => {
        const saved = await persistCourierChange(isNew, updatedRecord, historyEntry, isNew ? 'create_request' : 'edit_request');
        setEditingRecord(null);
        setRequestTab('history');
        setActivePage('request-list');
        showToast(
          'success',
          isSubmitting
            ? `Courier Request ${saved.requestId} submitted and routed to Mgmt Approval.`
            : `Draft ${saved.requestId} saved successfully.`
        );
      },
    });
  };

  const handleStep2Approval = (record: CourierRecord, payload: ApprovalPayload) => {
    const nowTs = getCurrentTimestamp();
    const today = getTodayISO();
    const isApproved = payload.decision === 'Approved';

    const updated: CourierRecord = recalculateRecordDelays({
      ...record,
      approvalActualDate: record.approvalActualDate || payload.approvalActualDate || today,
      approvalBy: activeUser.name,
      approvalStatus: payload.decision,
      approvedAmount: isApproved ? payload.approvedAmount : 0,
      approvalRemarks: payload.approvalRemarks,
      billPlanDate: isApproved ? (record.billPlanDate || today) : '',
      currentWorkflowStep: isApproved ? 'Step 3: Bill Received' : 'Rejected',
      overallStatus: isApproved ? 'Approved - Bill Pending' : 'Rejected',
    });

    const historyEntry: WorkflowHistoryEntry = {
      historyId: generateNextHistoryId(db.history),
      requestId: record.requestId,
      workflowStep: 'Step 2: Mgmt Approval',
      action: isApproved ? 'Approved' : 'Rejected',
      previousStatus: record.overallStatus,
      newStatus: updated.overallStatus,
      actionBy: activeUser.name,
      actionDate: today,
      actionTimestamp: nowTs,
      remarks: payload.approvalRemarks || (isApproved ? `Approved INR ${payload.approvedAmount}` : 'Rejected'),
    };

    openConfirmation({
      title: isApproved
        ? `Approve Courier Request ${record.requestId}?`
        : `Reject Courier Request ${record.requestId}?`,
      message: isApproved
        ? 'Approving will advance this request to Bill Received.'
        : 'Rejecting will permanently stop this courier request from moving to Bill Received, Make Payment, or Tally Entry.',
      detailLines: [
        `Request ID: ${record.requestId}`,
        `Approver: ${activeUser.name}`,
        isApproved
          ? `Approved Amount: ${formatCurrency(payload.approvedAmount)} · Actual Date: ${updated.approvalActualDate}`
          : `Rejection Remarks: ${payload.approvalRemarks}`,
      ],
      confirmLabel: isApproved ? 'Approve Request' : 'Reject Request',
      variant: isApproved ? 'success' : 'danger',
      onConfirm: async () => {
        await persistCourierChange(false, updated, historyEntry, isApproved ? 'approve' : 'reject');
        setApprovalTarget(null);
        showToast(
          'success',
          isApproved
            ? `${record.requestId} approved and moved to Bill Received.`
            : `${record.requestId} rejected. Workflow stopped.`
        );
      },
    });
  };

  const handleStep3BillReceived = (record: CourierRecord, payload: BillReceivedPayload) => {
    const nowTs = getCurrentTimestamp();
    const today = getTodayISO();

    const updated: CourierRecord = recalculateRecordDelays({
      ...record,
      billActualDate: record.billActualDate || payload.billActualDate || today,
      billNumber: payload.billNumber,
      billDate: payload.billDate,
      billAmount: payload.billAmount,
      gstAmount: payload.gstAmount,
      totalBillAmount: payload.totalBillAmount,
      billAttachment: payload.billAttachment,
      billVerifiedBy: activeUser.name,
      billVerificationDate: today,
      billStatus: 'Received',
      billRemarks: payload.billRemarks,
      paymentPlanDate: record.paymentPlanDate || today,
      currentWorkflowStep: 'Step 4: Make Payment',
      overallStatus: 'Bill Received - Payment Pending',
    });

    const historyEntry: WorkflowHistoryEntry = {
      historyId: generateNextHistoryId(db.history),
      requestId: record.requestId,
      workflowStep: 'Step 3: Bill Received',
      action: 'Bill Recorded',
      previousStatus: record.overallStatus,
      newStatus: updated.overallStatus,
      actionBy: activeUser.name,
      actionDate: today,
      actionTimestamp: nowTs,
      remarks: `Bill #${payload.billNumber} recorded (${formatCurrency(payload.totalBillAmount)}). ${payload.billRemarks}`,
    };

    openConfirmation({
      title: `Save Bill Details for ${record.requestId}?`,
      message: 'This will record the vendor bill and automatically move the request to Make Payment.',
      detailLines: [
        `Bill Number: ${payload.billNumber} (${payload.billDate})`,
        `Base: ${formatCurrency(payload.billAmount)} + GST: ${formatCurrency(payload.gstAmount)} = Total: ${formatCurrency(payload.totalBillAmount)}`,
        `Bill Actual Date: ${updated.billActualDate}`,
      ],
      confirmLabel: 'Save & Move to Payment',
      variant: 'primary',
      onConfirm: async () => {
        await persistCourierChange(false, updated, historyEntry, 'record_bill');
        setBillTarget(null);
        showToast('success', `Bill #${payload.billNumber} recorded and routed to Make Payment.`);
      },
    });
  };

  const handleStep4MakePayment = (record: CourierRecord, payload: MakePaymentPayload) => {
    const nowTs = getCurrentTimestamp();
    const today = getTodayISO();

    const updated: CourierRecord = recalculateRecordDelays({
      ...record,
      paymentActualDate: record.paymentActualDate || payload.paymentActualDate || today,
      paymentMode: payload.paymentMode,
      paymentReference: payload.paymentReference,
      paymentDate: payload.paymentDate,
      paidAmount: payload.paidAmount,
      paymentBy: activeUser.name,
      paymentAttachment: payload.paymentAttachment,
      paymentStatus: 'Paid',
      paymentRemarks: payload.paymentRemarks,
      tallyPlanDate: record.tallyPlanDate || today,
      currentWorkflowStep: 'Step 5: Tally Entry',
      overallStatus: 'Payment Done - Tally Pending',
    });

    const historyEntry: WorkflowHistoryEntry = {
      historyId: generateNextHistoryId(db.history),
      requestId: record.requestId,
      workflowStep: 'Step 4: Make Payment',
      action: 'Payment Completed',
      previousStatus: record.overallStatus,
      newStatus: updated.overallStatus,
      actionBy: activeUser.name,
      actionDate: today,
      actionTimestamp: nowTs,
      remarks: `${payload.paymentMode} · UTR ${payload.paymentReference} (${formatCurrency(payload.paidAmount)}). ${payload.paymentRemarks}`,
    };

    openConfirmation({
      title: `Confirm Payment for ${record.requestId}?`,
      message: 'Recording this payment will automatically unlock Tally Entry with the planned posting date.',
      detailLines: [
        `Mode: ${payload.paymentMode} · UTR / Ref: ${payload.paymentReference}`,
        `Paid Amount: ${formatCurrency(payload.paidAmount)} (${payload.paymentDate})`,
        `Payment Actual Date: ${updated.paymentActualDate}`,
      ],
      confirmLabel: 'Confirm Payment & Move to Tally',
      variant: 'success',
      onConfirm: async () => {
        await persistCourierChange(false, updated, historyEntry, 'make_payment');
        setPaymentTarget(null);
        showToast('success', `Payment (${payload.paymentReference}) saved. ${record.requestId} moved to Tally Entry.`);
      },
    });
  };

  const handleStep5TallyComplete = (record: CourierRecord, payload: TallyEntryPayload) => {
    const nowTs = getCurrentTimestamp();
    const today = getTodayISO();

    const updated: CourierRecord = recalculateRecordDelays({
      ...record,
      tallyActualDate: record.tallyActualDate || payload.tallyActualDate || today,
      tallyVoucherNumber: payload.tallyVoucherNumber,
      tallyEntryDate: payload.tallyEntryDate,
      tallyEntryBy: activeUser.name,
      ledgerName: payload.ledgerName,
      costCenter: payload.costCenter,
      tallyAmount: payload.tallyAmount,
      tallyAttachment: payload.tallyAttachment,
      tallyStatus: 'Completed',
      tallyRemarks: payload.tallyRemarks,
      currentWorkflowStep: 'Completed',
      overallStatus: 'Completed',
      finalCompletionDate: payload.tallyActualDate || today,
      lastUpdatedBy: activeUser.name,
      lastUpdatedTimestamp: nowTs,
    });

    const historyEntry: WorkflowHistoryEntry = {
      historyId: generateNextHistoryId(db.history),
      requestId: record.requestId,
      workflowStep: 'Step 5: Tally Entry',
      action: 'Tally Completed',
      previousStatus: record.overallStatus,
      newStatus: 'Completed',
      actionBy: activeUser.name,
      actionDate: today,
      actionTimestamp: nowTs,
      remarks: `Voucher ${payload.tallyVoucherNumber} posted (${formatCurrency(payload.tallyAmount)}). ${payload.tallyRemarks}`,
    };

    openConfirmation({
      title: `Complete Tally Entry for ${record.requestId}?`,
      message: 'Posting this Tally voucher will automatically mark the overall courier request status as Completed.',
      detailLines: [
        `Voucher Number: ${payload.tallyVoucherNumber}`,
        `Ledger: ${payload.ledgerName} · Cost Center: ${payload.costCenter}`,
        `Tally Amount: ${formatCurrency(payload.tallyAmount)}`,
      ],
      confirmLabel: 'Complete & Close Request',
      variant: 'success',
      onConfirm: async () => {
        await persistCourierChange(false, updated, historyEntry, 'complete_tally');
        setTallyTarget(null);
        showToast('success', `Tally Voucher ${payload.tallyVoucherNumber} posted. ${record.requestId} is Completed.`);
      },
    });
  };

  const handleSmartAction = (
    record: CourierRecord,
    actionType: Exclude<SmartActionType, null>,
  ) => {
    const targets = {
      submit_draft: setQuickSubmitTarget,
      approve_reject: setApprovalTarget,
      record_bill: setBillTarget,
      make_payment: setPaymentTarget,
      complete_tally: setTallyTarget,
    };
    openActionModalFast(
      record,
      targets[actionType],
      actionType === 'record_bill' || actionType === 'make_payment'
    );
  };

  const handleQuickSubmitDraft = (record: CourierRecord, payload: QuickSubmitPayload) => {
    const nowTs = getCurrentTimestamp();
    const today = getTodayISO();
    const approvalPlanDate =
      record.approvalPlanDate ||
      (record.createdTimestamp ? record.createdTimestamp.slice(0, 10) : today);

    const updated: CourierRecord = recalculateRecordDelays({
      ...record,
      expectedCourierCharges: payload.expectedCourierCharges,
      trackingNumber: payload.trackingNumber,
      requestAttachment: payload.requestAttachment,
      requestRemarks: payload.requestRemarks,
      requestStatus: 'Submitted',
      approvalPlanDate,
      currentWorkflowStep: 'Step 2: Mgmt Approval',
      overallStatus: 'Pending Approval',
    });

    const historyEntry: WorkflowHistoryEntry = {
      historyId: generateNextHistoryId(db.history),
      requestId: record.requestId,
      workflowStep: 'Step 1: Courier Request',
      action: 'Submitted Request',
      previousStatus: record.overallStatus,
      newStatus: 'Pending Approval',
      actionBy: activeUser.name,
      actionDate: today,
      actionTimestamp: nowTs,
      remarks: payload.requestRemarks || 'Submitted draft for Mgmt Approval',
    };

    openConfirmation({
      title: `Submit Courier Request ${record.requestId}?`,
      message: 'Submitting will automatically advance this courier request to Mgmt Approval.',
      detailLines: [
        `Request ID: ${record.requestId}`,
        `Expected Charges: ${formatCurrency(payload.expectedCourierCharges)}`,
        `Approval Plan Date: ${approvalPlanDate} (Mgmt Approval -> Pending)`,
      ],
      confirmLabel: 'Confirm & Submit',
      variant: 'primary',
      onConfirm: async () => {
        await persistCourierChange(false, updated, historyEntry, 'edit_request');
        setQuickSubmitTarget(null);
        showToast('success', `${record.requestId} submitted and routed to Mgmt Approval.`);
      },
    });
  };

  const allowedNavItems = NAV_ITEMS.filter((item) => canAccessPage(activeUser.role, item.id));
  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activePage);

  const renderSidebarContent = (compact = false) => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 overflow-hidden">
      <div className={`flex items-center h-16 shrink-0 border-b border-slate-200 ${compact ? 'justify-center' : 'justify-between px-5'}`}>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-sky-700 text-white flex items-center justify-center shrink-0">
            <Package className="w-4.5 h-4.5" />
          </div>
          {!compact && (
            <div className="leading-tight">
              <div className="text-sm font-bold text-slate-950 tracking-tight whitespace-nowrap">
                Pasmin Courier
              </div>
              <div className="text-[11px] text-slate-500 whitespace-nowrap">
                Workflow Management
              </div>
            </div>
          )}
        </div>
        {!compact && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="sm:hidden p-1 text-slate-500 hover:text-slate-900"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className={`flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden py-3 [scrollbar-gutter:stable] ${compact ? 'px-2' : 'px-3'}`}>
        {allowedNavItems.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          const label = item.label.replace(/^[1-5]\. /, '');
          return (
            <button
              key={item.id}
              type="button"
              aria-label={label}
              title={compact ? label : undefined}
              onClick={() => {
                setEditingRecord(null);
                if (item.id === 'request-list') {
                  setRequestTab('new');
                } else {
                  setStageInitialTab('pending');
                  setStageTabSyncKey((k) => k + 1);
                }
                setActivePage(item.id);
                setMobileMenuOpen(false);
              }}
              className={`flex min-h-10 w-full shrink-0 items-center rounded-md border py-[clamp(0.5rem,1.2dvh,0.875rem)] text-left text-xs font-medium transition-colors ${
                compact ? 'justify-center px-0' : 'gap-2.5 px-2.5'
              } ${
                active
                  ? 'border-sky-200 bg-sky-50 text-sky-900'
                  : 'border-transparent text-slate-700 hover:bg-slate-50 hover:text-slate-950'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-700' : 'text-slate-500'}`} />
              {!compact && <span className="min-w-0 break-words">{label}</span>}
            </button>
          );
        })}
      </nav>

      <div className={`flex shrink-0 border-t border-slate-200 bg-slate-50/70 p-3.5 ${compact ? 'justify-center' : ''}`}>
        <span title={compact ? 'Apps Script Live' : undefined} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
          <Database className="w-3.5 h-3.5 shrink-0 text-slate-500" />
          {!compact && <span>Apps Script Live</span>}
        </span>
      </div>
    </div>
  );

  return (
    <div className="h-dvh overflow-hidden flex bg-slate-50/60 text-slate-950">
      <aside
        id="desktop-navigation"
        className={`hidden sm:block shrink-0 h-full overflow-hidden transition-[width] duration-200 motion-reduce:transition-none ${desktopMenuOpen ? 'w-64' : 'w-16'}`}
      >
        {renderSidebarContent(!desktopMenuOpen)}
      </aside>

      <div
        inert={!mobileMenuOpen}
        className={`fixed inset-0 z-40 sm:hidden ${mobileMenuOpen ? '' : 'pointer-events-none'}`}
      >
        <button
          type="button"
          aria-label="Close navigation overlay"
          tabIndex={-1}
          onClick={() => setMobileMenuOpen(false)}
          className={`absolute inset-0 bg-slate-950/35 transition-opacity duration-200 motion-reduce:transition-none ${mobileMenuOpen ? 'opacity-100' : 'opacity-0'}`}
        />
        <aside
          id="mobile-navigation"
          className={`relative w-64 max-w-[82vw] h-full shadow-xl transition-transform duration-200 motion-reduce:transition-none ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          {renderSidebarContent()}
        </aside>
      </div>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="shrink-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="sm:hidden p-2 -ml-1 text-slate-700 hover:bg-slate-100 rounded-md"
              aria-label="Toggle navigation menu"
              aria-controls="mobile-navigation"
              aria-expanded={mobileMenuOpen}
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setDesktopMenuOpen((open) => !open)}
              className="hidden sm:inline-flex p-2 -ml-1 text-slate-700 hover:bg-slate-100 rounded-md"
              aria-label={desktopMenuOpen ? 'Collapse navigation menu' : 'Expand navigation menu'}
              aria-controls="desktop-navigation"
              aria-expanded={desktopMenuOpen}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-950 truncate">
                {currentNavMeta?.label || 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={syncing}
              onClick={handleRefreshFromBackend}
              title="Sync from Google Apps Script"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-sky-900 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync</span>
            </button>

            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1">
              <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="hidden sm:inline text-xs font-medium text-slate-900 truncate max-w-[190px]">
                {activeUser.name} · {activeUser.role}
              </span>
              <button type="button" onClick={onSignOut} className="text-xs font-medium text-sky-700 hover:underline whitespace-nowrap">
                Sign Out
              </button>
            </div>
          </div>
        </header>

        {/* Sync Banner / Toast */}
        {toast && (
          <div className="shrink-0 px-4 sm:px-6 pt-3">
            <div
              className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-md border text-xs font-medium ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-rose-50 border-rose-200 text-rose-950'
              }`}
            >
              <span className="flex items-center gap-2">
                {toast.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                )}
                <span>{toast.message}</span>
              </span>
              <button type="button" onClick={() => setToast(null)} className="p-0.5 hover:opacity-70">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Viewport Content */}
        <div ref={mainScrollRef} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden [scrollbar-gutter:stable]">
          <main className="p-4 sm:p-6 pb-10">
          {(syncing || loadingDetail) && (
            <div className="mb-4 flex items-center gap-2 px-3.5 py-2 bg-sky-50 border border-sky-200 rounded-md text-xs text-sky-900">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{loadingDetail ? 'Loading courier request...' : 'Synchronizing with Google Sheets database...'}</span>
            </div>
          )}

          {pageError && !syncing && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-900">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>Could not load Google Sheet data: {pageError}</span>
              </span>
              <button
                type="button"
                onClick={handleRefreshFromBackend}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-rose-700 hover:bg-rose-800 rounded-md shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {activePage === 'dashboard' && (
            <DashboardPage
              records={visibleRecords}
              summary={recordsPage === 'dashboard' ? dashboardSummary : null}
              role={activeUser.role}
              onNavigate={(p, subTab) => {
                setEditingRecord(null);
                if (p === 'request-list') {
                  setRequestTab(subTab === 'history' ? 'history' : 'new');
                } else if (subTab) {
                  setStageInitialTab(subTab);
                  setStageTabSyncKey((k) => k + 1);
                }
                setActivePage(p);
              }}
              onViewRecord={(record) => void openRecord(record, setViewingRecord)}
              onSmartAction={handleSmartAction}
            />
          )}

          {activePage === 'request-list' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SegmentedTabBar
                  activeTab={requestTab}
                  onChange={(nextTab) => {
                    if (nextTab === 'history') setEditingRecord(null);
                    setRequestTab(nextTab);
                  }}
                  tabs={[
                    { id: 'new', label: editingRecord ? 'Edit Request' : 'New Request' },
                    {
                      id: 'history',
                      label: 'History',
                      count: recordsPage === 'request-list' ? visibleRecords.length : undefined,
                    },
                  ]}
                />
                <span className="text-xs text-slate-500">
                  {requestTab === 'new'
                    ? 'Submit requests to move them into History and Mgmt Approval Pending.'
                    : 'View all saved Drafts and Submitted courier requests.'}
                </span>
              </div>

              {requestTab === 'new' ? (
                dropdownOptions && (editingRecord || nextRequestId) ? (
                  <NewCourierRequestPage
                    nextRequestId={nextRequestId}
                    editingRecord={editingRecord}
                    activeUser={activeUser}
                    options={dropdownOptions}
                    onUploadFile={handleUploadAttachment}
                    onSaveRequest={handleSaveStep1Request}
                    onCancelEdit={() => {
                      setEditingRecord(null);
                      setRequestTab('history');
                    }}
                  />
                ) : (
                  <div className="mx-auto max-w-5xl rounded-lg border border-slate-200 bg-white p-6 flex items-center justify-between gap-4">
                    <div className="text-xs text-slate-600">
                      {syncing
                        ? 'Loading form fields and dropdown options from Google Sheet...'
                        : 'Could not load form data from Google Sheet. Check the error banner above and retry.'}
                    </div>
                    {!syncing && (
                      <button
                        type="button"
                        onClick={handleRefreshFromBackend}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-md shrink-0"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Retry</span>
                      </button>
                    )}
                  </div>
                )
              ) : (
                <CourierRequestListPage
                  records={visibleRecords}
                  activeUser={activeUser}
                  companies={companyNames}
                  departments={departmentNames}
                  onView={(record) => void openRecord(record, setViewingRecord)}
                  onCreateNew={() => {
                    setEditingRecord(null);
                    setRequestTab('new');
                  }}
                  onEditDraft={openEditRequest}
                  onSmartAction={handleSmartAction}
                />
              )}
            </div>
          )}

          {activePage === 'management-approval' && (
            <ManagementApprovalPage
              records={visibleRecords}
              activeUser={activeUser}
              companies={companyNames}
              departments={departmentNames}
              initialTab={stageInitialTab}
              tabSyncKey={stageTabSyncKey}
              onView={(record) => void openRecord(record, setViewingRecord)}
              onOpenApproval={(record) => openActionModalFast(record, setApprovalTarget)}
            />
          )}

          {activePage === 'bill-received' && (
            <BillReceivedPage
              records={visibleRecords}
              activeUser={activeUser}
              companies={companyNames}
              departments={departmentNames}
              initialTab={stageInitialTab}
              tabSyncKey={stageTabSyncKey}
              onView={(record) => void openRecord(record, setViewingRecord)}
              onOpenBillModal={(record) => openActionModalFast(record, setBillTarget)}
            />
          )}

          {activePage === 'make-payment' && (
            <MakePaymentPage
              records={visibleRecords}
              activeUser={activeUser}
              companies={companyNames}
              departments={departmentNames}
              initialTab={stageInitialTab}
              tabSyncKey={stageTabSyncKey}
              onView={(record) => void openRecord(record, setViewingRecord)}
              onOpenPaymentModal={(record) => openActionModalFast(record, setPaymentTarget, true)}
            />
          )}

          {activePage === 'tally-entry' && (
            <TallyEntryPage
              records={visibleRecords}
              activeUser={activeUser}
              companies={companyNames}
              departments={departmentNames}
              initialTab={stageInitialTab}
              tabSyncKey={stageTabSyncKey}
              onView={(record) => void openRecord(record, setViewingRecord)}
              onOpenTallyModal={(record) => openActionModalFast(record, setTallyTarget)}
            />
          )}

          {activePage === 'user-management' && activeUser.role === 'Admin' && (
            <UserManagementPage session={session} roles={dropdownOptions?.roles || []} refreshKey={userRefresh} onSignOut={onSignOut} />
          )}

          </main>
        </div>
      </div>

      {/* Modals */}
      <RecordDetailModal
        record={viewingRecord}
        history={viewedHistory}
        onClose={() => setViewingRecord(null)}
      />

      <Step1QuickSubmitModal
        record={quickSubmitTarget}
        activeUser={activeUser}
        onUploadFile={handleUploadAttachment}
        onEditFull={(rec) => {
          setEditingRecord(rec);
          setRequestTab('new');
          setActivePage('request-list');
        }}
        onClose={() => setQuickSubmitTarget(null)}
        onSubmit={handleQuickSubmitDraft}
      />

      <ApprovalActionModal
        record={approvalTarget}
        activeUser={activeUser}
        onClose={() => setApprovalTarget(null)}
        onSubmit={handleStep2Approval}
      />

      <BillReceivedModal
        record={billTarget}
        activeUser={activeUser}
        onUploadFile={handleUploadAttachment}
        onClose={() => setBillTarget(null)}
        onSubmit={handleStep3BillReceived}
      />

      <MakePaymentModal
        record={paymentTarget}
        activeUser={activeUser}
        paymentModes={dropdownOptions?.paymentModes || []}
        onUploadFile={handleUploadAttachment}
        onClose={() => setPaymentTarget(null)}
        onSubmit={handleStep4MakePayment}
      />

      <TallyEntryModal
        record={tallyTarget}
        activeUser={activeUser}
        departments={db.departments}
        defaultLedgerName={defaultLedger}
        onUploadFile={handleUploadAttachment}
        onClose={() => setTallyTarget(null)}
        onSubmit={handleStep5TallyComplete}
      />

      <ConfirmDialog
        state={confirmState}
        busy={confirmBusy}
        onCancel={() => !confirmBusy && setConfirmState(null)}
        onConfirm={executeConfirmedAction}
      />
    </div>
  );
}
