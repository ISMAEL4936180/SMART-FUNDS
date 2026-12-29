import { Check, Funding, ArchiveRecord, SchoolSettings, FundBalanceSummary, FundCode, UserAccount, AccessLog, UserRole, BankReconciliationRecord, MooeCategory, MooeSubBalance, DisbursementVoucherDetails } from '../types';
import { INITIAL_CHECKS, INITIAL_FUNDINGS, INITIAL_ARCHIVES, INITIAL_SCHOOL_SETTINGS, INITIAL_USERS, INITIAL_ACCESS_LOGS } from '../data/initialData';

const STORAGE_KEYS = {
  CHECKS: 'deped_monitor_checks_v2',
  FUNDINGS: 'deped_monitor_fundings_v2',
  ARCHIVES: 'deped_monitor_archives_v2',
  SETTINGS: 'deped_monitor_settings_v2',
  USER_SCHOOL_SETTINGS: 'deped_monitor_user_school_settings_v1',
  LAST_BACKUP: 'deped_monitor_last_backup_v2',
  SYSTEM_MODE: 'deped_system_mode_v2',
  DEMO_USED: 'deped_demo_used_v2',
  USERS: 'deped_monitor_users_v2',
  CURRENT_USER: 'deped_monitor_current_user_v2',
  ACCESS_LOGS: 'deped_monitor_access_logs_v2',
  BANK_RECON: 'deped_monitor_bank_recon_v2',
  DV_DETAILS: 'deped_monitor_dv_details_v1',
};

export function loadSystemMode(): 'demo' | 'production' {
  return 'production';
}

export function saveSystemMode(mode: 'demo' | 'production'): void {
  localStorage.setItem(STORAGE_KEYS.SYSTEM_MODE, mode);
}

export function isDemoUsed(): boolean {
  return true;
}

export function markDemoUsed(): void {
  localStorage.setItem(STORAGE_KEYS.DEMO_USED, 'true');
}

export function loadSettings(): SchoolSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load settings', e);
  }
  return INITIAL_SCHOOL_SETTINGS;
}

export function saveSettings(settings: SchoolSettings): void {
  localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
}

export function loadAllUserSchoolSettings(): Record<string, SchoolSettings> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER_SCHOOL_SETTINGS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load per-user school settings', e);
  }
  return {};
}

export function saveAllUserSchoolSettings(map: Record<string, SchoolSettings>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.USER_SCHOOL_SETTINGS, JSON.stringify(map));
  } catch (e) {
    console.error('Failed to save per-user school settings', e);
  }
}

export function saveUserSchoolSettingsLocal(userId: string, settings: SchoolSettings): Record<string, SchoolSettings> {
  const current = loadAllUserSchoolSettings();
  const updated = { ...current, [userId]: settings };
  saveAllUserSchoolSettings(updated);
  return updated;
}

export function isPrimaryDefaultSchoolUser(user: Pick<UserAccount, 'id' | 'username'>): boolean {
  return user.id === 'usr-user-1' || user.username.toLowerCase() === 'user';
}

export function buildDefaultSchoolSettingsForUser(user: UserAccount): SchoolSettings {
  if (user.role !== 'user') {
    return loadSettings();
  }

  if (isPrimaryDefaultSchoolUser(user)) {
    return {
      schoolName: user.schoolName ?? INITIAL_SCHOOL_SETTINGS.schoolName,
      schoolId: user.schoolId ?? INITIAL_SCHOOL_SETTINGS.schoolId,
      region: user.region ?? INITIAL_SCHOOL_SETTINGS.region,
      division: user.division ?? INITIAL_SCHOOL_SETTINGS.division,
      district: user.district ?? INITIAL_SCHOOL_SETTINGS.district,
      disbursingOfficer: user.disbursingOfficer ?? user.fullName ?? INITIAL_SCHOOL_SETTINGS.disbursingOfficer,
      disbursingOfficerTitle:
        user.disbursingOfficerTitle ?? user.title ?? INITIAL_SCHOOL_SETTINGS.disbursingOfficerTitle,
      schoolHead: user.schoolHead ?? INITIAL_SCHOOL_SETTINGS.schoolHead,
      schoolHeadTitle: user.schoolHeadTitle ?? INITIAL_SCHOOL_SETTINGS.schoolHeadTitle,
      logoUrl: undefined,
    };
  }

  return {
    schoolName: user.schoolName || '',
    schoolId: user.schoolId || '',
    region: user.region || 'Region XII – SOCCSKSARGEN',
    division: user.division || 'Schools Division of Sarangani',
    district: user.district || '',
    disbursingOfficer: user.disbursingOfficer || user.fullName || '',
    disbursingOfficerTitle:
      user.disbursingOfficerTitle || user.title || 'School Disbursing Officer / Bookkeeper',
    schoolHead: user.schoolHead || '',
    schoolHeadTitle: user.schoolHeadTitle || 'School Head / Principal',
    logoUrl: undefined,
  };
}

export function getEffectiveSchoolSettingsForUser(
  user: UserAccount,
  userSettingsMap: Record<string, SchoolSettings>
): SchoolSettings {
  if (user.role !== 'user') {
    return userSettingsMap['division'] || loadSettings();
  }

  const base = buildDefaultSchoolSettingsForUser(user);
  const stored = userSettingsMap[user.id];
  if (!stored) return base;

  return {
    ...base,
    ...stored,
    schoolName: stored.schoolName ?? base.schoolName,
    schoolId: stored.schoolId ?? base.schoolId,
    region: stored.region || base.region,
    division: stored.division || base.division,
    district: stored.district ?? base.district,
    disbursingOfficer: stored.disbursingOfficer ?? base.disbursingOfficer,
    disbursingOfficerTitle: stored.disbursingOfficerTitle || base.disbursingOfficerTitle,
    schoolHead: stored.schoolHead ?? base.schoolHead,
    schoolHeadTitle: stored.schoolHeadTitle || base.schoolHeadTitle,
    logoUrl: stored.logoUrl,
  };
}

export function validateUniqueSchoolProfile(
  candidate: Partial<SchoolSettings>,
  currentUserId: string | undefined,
  users: UserAccount[],
  userSettingsMap: Record<string, SchoolSettings>
): string | null {
  const norm = (val?: string) => (val || '').trim().replace(/\s+/g, ' ').toUpperCase();

  const candSchoolName = norm(candidate.schoolName);
  const candSchoolId = norm(candidate.schoolId);
  const candDisbursing = norm(candidate.disbursingOfficer);
  const candSchoolHead = norm(candidate.schoolHead);

  const otherSchoolUsers = users.filter((u) => u.role === 'user' && u.id !== currentUserId);

  for (const other of otherSchoolUsers) {
    const otherSettings = getEffectiveSchoolSettingsForUser(other, userSettingsMap);
    const otherSchoolName = norm(otherSettings.schoolName);
    const otherSchoolId = norm(otherSettings.schoolId);
    const otherDisbursing = norm(otherSettings.disbursingOfficer);
    const otherSchoolHead = norm(otherSettings.schoolHead);

    if (candSchoolId && otherSchoolId && candSchoolId === otherSchoolId) {
      return `School ID "${candidate.schoolId?.trim()}" is already used by ${other.fullName} (@${other.username}). School ID must be unique for each School User.`;
    }

    if (candSchoolName && otherSchoolName && candSchoolName === otherSchoolName) {
      return `School Name "${candidate.schoolName?.trim()}" is already used by ${other.fullName} (@${other.username}). School Name must be unique for each School User.`;
    }

    if (
      candDisbursing &&
      ((otherDisbursing && candDisbursing === otherDisbursing) ||
        (otherSchoolHead && candDisbursing === otherSchoolHead))
    ) {
      return `Signatory "${candidate.disbursingOfficer?.trim()}" is already assigned to another school (${otherSettings.schoolName || other.username}). Official Report Signatories must not be the same across School Users.`;
    }

    if (
      candSchoolHead &&
      ((otherSchoolHead && candSchoolHead === otherSchoolHead) ||
        (otherDisbursing && candSchoolHead === otherDisbursing))
    ) {
      return `School Head signatory "${candidate.schoolHead?.trim()}" is already assigned to another school (${otherSettings.schoolName || other.username}). Official Report Signatories must not be the same across School Users.`;
    }
  }

  return null;
}

export function loadFundings(): Funding[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FUNDINGS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load fundings', e);
  }
  return INITIAL_FUNDINGS;
}

export function saveFundings(fundings: Funding[]): void {
  localStorage.setItem(STORAGE_KEYS.FUNDINGS, JSON.stringify(fundings));
}

export function loadChecks(): Check[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CHECKS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load checks', e);
  }
  return INITIAL_CHECKS;
}

export function saveChecks(checks: Check[]): void {
  localStorage.setItem(STORAGE_KEYS.CHECKS, JSON.stringify(checks));
}

export function loadArchives(): ArchiveRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ARCHIVES);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load archives', e);
  }
  return INITIAL_ARCHIVES;
}

export function saveArchives(archives: ArchiveRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.ARCHIVES, JSON.stringify(archives));
}

export function loadLastBackup(): string {
  return localStorage.getItem(STORAGE_KEYS.LAST_BACKUP) || 'Oct 28, 2026';
}

export function saveLastBackup(dateStr: string): void {
  localStorage.setItem(STORAGE_KEYS.LAST_BACKUP, dateStr);
}

export function loadUsers(): UserAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USERS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load users', e);
  }
  return INITIAL_USERS;
}

export function saveUsers(users: UserAccount[]): void {
  localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
}

export function loadCurrentUser(): UserAccount | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load current user', e);
  }
  // Default to first user (Admin) so the user has immediate access or can switch
  return INITIAL_USERS[0];
}

export function saveCurrentUser(user: UserAccount | null): void {
  if (!user) {
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
  } else {
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
  }
}

export function loadAccessLogs(): AccessLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ACCESS_LOGS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load access logs', e);
  }
  return INITIAL_ACCESS_LOGS;
}

export function saveAccessLogs(logs: AccessLog[]): void {
  localStorage.setItem(STORAGE_KEYS.ACCESS_LOGS, JSON.stringify(logs));
}

export function recordAccessLog(
  username: string,
  fullName: string,
  role: UserRole,
  action: 'LOGIN' | 'LOGOUT' | 'FAILED_LOGIN',
  status: 'SUCCESS' | 'FAILED',
  details?: string
): AccessLog {
  const currentLogs = loadAccessLogs();
  const now = new Date();
  const timeFormatted = now.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }) + ' ' + now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const newLog: AccessLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    timestamp: timeFormatted,
    username,
    fullName,
    role,
    action,
    status,
    details: details || `${action === 'LOGIN' ? 'Logged in' : 'Logged out'} successfully`,
  };

  const updatedLogs = [newLog, ...currentLogs].slice(0, 100); // keep up to 100 recent logs
  saveAccessLogs(updatedLogs);
  return newLog;
}

export function calculateFundBalances(
  fundings: Funding[],
  checks: Check[],
  fundList: FundCode[] = ['MOOE', 'SIIF', 'SBFP', 'SBFP-OPEX']
): Record<string, FundBalanceSummary> {
  const summaries: Record<string, FundBalanceSummary> = {};

  for (const fund of fundList) {
    const received = fundings
      .filter((f) => f.fund === fund)
      .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);

    const cleared = checks
      .filter((c) => c.fund === fund && c.status === 'Cleared' && !c.isArchived)
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

    const pending = checks
      .filter((c) => c.fund === fund && c.status === 'Issued' && !c.isArchived)
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

    const balance = Math.max(0, received - cleared - pending);
    const totalSpent = cleared + pending;
    const utilizedPercent = received > 0 ? (totalSpent / received) * 100 : 0;

    summaries[fund] = {
      fund,
      received,
      cleared,
      pending,
      balance,
      utilizedPercent,
    };
  }

  return summaries;
}

export function checkDuplicateCheckNo(
  checks: Check[],
  checkNo: string,
  fund: FundCode,
  excludeId?: string
): boolean {
  const normalizedNo = checkNo.trim();
  if (!normalizedNo) return false;
  return checks.some(
    (c) =>
      c.id !== excludeId &&
      c.fund === fund &&
      c.checkNo.trim() === normalizedNo &&
      c.status !== 'Cancelled'
  );
}

export function getAvailableBalanceForFund(
  fundings: Funding[],
  checks: Check[],
  fund: FundCode,
  excludeCheckId?: string,
  mooeCategory?: MooeCategory
): number {
  const matchCategory = (item: { fund: FundCode; mooeCategory?: MooeCategory }) => {
    if (fund !== 'MOOE') return item.fund === fund;
    if (!mooeCategory) return item.fund === 'MOOE';
    return item.fund === 'MOOE' && item.mooeCategory === mooeCategory;
  };

  const received = fundings
    .filter(matchCategory)
    .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);

  const cleared = checks
    .filter((c) => c.id !== excludeCheckId && matchCategory(c) && c.status === 'Cleared' && !c.isArchived)
    .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

  const pending = checks
    .filter((c) => c.id !== excludeCheckId && matchCategory(c) && c.status === 'Issued' && !c.isArchived)
    .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

  return Math.max(0, received - cleared - pending);
}

/**
 * Calculates disbursed and remaining balance for every encoded Funding record.
 * Active checks (Issued/Cleared, non-archived) linked via `fundingId` are deducted
 * directly from that funding first; legacy checks without a `fundingId` are
 * allocated chronologically (FIFO) within the matching fund / MOOE sub-category.
 */
export function calculatePerFundingBalances(
  fundings: Funding[],
  checks: Check[],
  excludeCheckId?: string
): Record<string, { disbursed: number; balance: number }> {
  const getBucketKey = (item: { fund: FundCode; mooeCategory?: MooeCategory }) =>
    item.fund === 'MOOE' && item.mooeCategory ? `MOOE__${item.mooeCategory}` : item.fund;

  const fundingById = new Map<string, Funding>();
  const directDisbursed: Record<string, number> = {};
  for (const f of fundings) {
    fundingById.set(f.id, f);
    directDisbursed[f.id] = 0;
  }

  const legacySpentByBucket: Record<string, number> = {};
  for (const c of checks) {
    if (c.id === excludeCheckId || c.status === 'Cancelled' || c.isArchived) continue;
    const amt = Number(c.amount) || 0;
    if (c.fundingId && fundingById.has(c.fundingId)) {
      directDisbursed[c.fundingId] = (directDisbursed[c.fundingId] || 0) + amt;
    } else {
      const key = getBucketKey(c);
      legacySpentByBucket[key] = (legacySpentByBucket[key] || 0) + amt;
    }
  }

  const sortedFundings = [...fundings].sort((a, b) => {
    const dateCmp = (a.dateReceived || '').localeCompare(b.dateReceived || '');
    if (dateCmp !== 0) return dateCmp;
    return a.id.localeCompare(b.id);
  });

  const result: Record<string, { disbursed: number; balance: number }> = {};
  const remainingLegacy: Record<string, number> = { ...legacySpentByBucket };

  for (const f of sortedFundings) {
    const key = getBucketKey(f);
    const amt = Number(f.amount) || 0;
    const direct = directDisbursed[f.id] || 0;
    const availAfterDirect = Math.max(0, amt - direct);
    const legacyToDeduct = Math.min(availAfterDirect, remainingLegacy[key] || 0);
    remainingLegacy[key] = Math.max(0, (remainingLegacy[key] || 0) - legacyToDeduct);

    const totalDisbursed = direct + legacyToDeduct;
    result[f.id] = {
      disbursed: totalDisbursed,
      balance: Math.max(0, amt - totalDisbursed),
    };
  }

  return result;
}

export function calculateMooeSubBalances(
  fundings: Funding[],
  checks: Check[]
): Record<MooeCategory, MooeSubBalance> {
  const categories: { key: MooeCategory; name: string }[] = [
    { key: 'ES', name: 'Elementary School (ES)' },
    { key: 'JHS', name: 'Junior High School (JHS)' },
    { key: 'SHS', name: 'Senior High School (SHS)' },
  ];

  const result: Record<string, MooeSubBalance> = {};

  for (const cat of categories) {
    const received = fundings
      .filter((f) => f.fund === 'MOOE' && f.mooeCategory === cat.key)
      .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);

    const cleared = checks
      .filter((c) => c.fund === 'MOOE' && c.mooeCategory === cat.key && c.status === 'Cleared' && !c.isArchived)
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

    const pending = checks
      .filter((c) => c.fund === 'MOOE' && c.mooeCategory === cat.key && c.status === 'Issued' && !c.isArchived)
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

    const balance = Math.max(0, received - cleared - pending);
    const totalSpent = cleared + pending;
    const utilizedPercent = received > 0 ? (totalSpent / received) * 100 : 0;

    result[cat.key] = {
      category: cat.key,
      name: cat.name,
      received,
      cleared,
      pending,
      balance,
      utilizedPercent,
    };
  }

  return result as Record<MooeCategory, MooeSubBalance>;
}

export function clearAllForRealTimeUse(): void {
  localStorage.setItem(STORAGE_KEYS.CHECKS, JSON.stringify([]));
  localStorage.setItem(STORAGE_KEYS.FUNDINGS, JSON.stringify([]));
  localStorage.setItem(STORAGE_KEYS.ARCHIVES, JSON.stringify([]));
  localStorage.setItem(STORAGE_KEYS.BANK_RECON, JSON.stringify({}));
  saveSystemMode('production');
  markDemoUsed();

  const todayStr = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());
  saveLastBackup(todayStr);
}

export function resetToDemoData(): boolean {
  if (isDemoUsed()) {
    return false; // Pilot test / demo practice was already completed and is only allowed once!
  }
  localStorage.setItem(STORAGE_KEYS.CHECKS, JSON.stringify(INITIAL_CHECKS));
  localStorage.setItem(STORAGE_KEYS.FUNDINGS, JSON.stringify(INITIAL_FUNDINGS));
  localStorage.setItem(STORAGE_KEYS.ARCHIVES, JSON.stringify(INITIAL_ARCHIVES));
  localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(INITIAL_SCHOOL_SETTINGS));
  localStorage.setItem(STORAGE_KEYS.LAST_BACKUP, 'Oct 28, 2026');
  saveSystemMode('demo');
  return true;
}

export function loadAllBankReconciliations(): Record<string, BankReconciliationRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BANK_RECON);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load bank reconciliation records', e);
  }
  return {};
}

export function saveBankReconciliation(record: BankReconciliationRecord): void {
  const current = loadAllBankReconciliations();
  const key = `${record.month}_${record.fund}`;
  current[key] = record;
  localStorage.setItem(STORAGE_KEYS.BANK_RECON, JSON.stringify(current));
}

export function loadBankReconciliation(month: string, fund: FundCode): Partial<BankReconciliationRecord> {
  const current = loadAllBankReconciliations();
  const key = `${month}_${fund}`;
  return current[key] || {};
}

/**
 * Generates the next continuous Disbursement Voucher number for the year
 * using the COA GAM format: YYYY-MM-000.
 * The trailing sequence runs continuously across all months of the same year
 * (Jan 1 through Dec 31) and resets to 001 on Jan 1 of the next year.
 */
export function generateNextDvNo(checks: Check[], checkDate: string): string {
  const datePart = /^\d{4}-\d{2}/.test(checkDate || '')
    ? checkDate.slice(0, 7)
    : new Date().toISOString().slice(0, 7);
  const [year, month] = datePart.split('-');

  let maxSeq = 0;
  const monthlyRegex = new RegExp(`^${year}-(?:0[1-9]|1[0-2])-(\\d+)$`);
  const legacyYearlyRegex = new RegExp(`^${year}-(\\d+)$`);

  for (const c of checks) {
    if (!c.dvNo) continue;
    const trimmed = c.dvNo.trim();
    const monthlyMatch = trimmed.match(monthlyRegex);
    if (monthlyMatch) {
      const seq = parseInt(monthlyMatch[1], 10);
      if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
      continue;
    }
    const legacyMatch = trimmed.match(legacyYearlyRegex);
    if (legacyMatch) {
      const seq = parseInt(legacyMatch[1], 10);
      if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
    }
  }

  const nextSeq = (maxSeq + 1).toString().padStart(3, '0');
  return `${year}-${month}-${nextSeq}`;
}

export function loadAllDvDetails(): Record<string, DisbursementVoucherDetails> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DV_DETAILS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to load disbursement voucher details', e);
  }
  return {};
}

export function loadDvDetails(checkId: string): Partial<DisbursementVoucherDetails> {
  if (!checkId) return {};
  const all = loadAllDvDetails();
  return all[checkId] || {};
}

export function saveDvDetails(checkId: string, details: DisbursementVoucherDetails): void {
  if (!checkId) return;
  try {
    const all = loadAllDvDetails();
    all[checkId] = details;
    localStorage.setItem(STORAGE_KEYS.DV_DETAILS, JSON.stringify(all));
  } catch (e) {
    console.error('Failed to save disbursement voucher details', e);
  }
}

export interface BackupData {
  version: string;
  timestamp: string;
  settings: SchoolSettings;
  fundings: Funding[];
  checks: Check[];
  archives: ArchiveRecord[];
  users?: UserAccount[];
  accessLogs?: AccessLog[];
  bankReconciliations?: Record<string, BankReconciliationRecord>;
}

export function exportBackupData(): void {
  const data: BackupData = {
    version: '1.0',
    timestamp: new Date().toISOString(),
    settings: loadSettings(),
    fundings: loadFundings(),
    checks: loadChecks(),
    archives: loadArchives(),
    users: loadUsers(),
    accessLogs: loadAccessLogs(),
    bankReconciliations: loadAllBankReconciliations(),
  };

  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `deped_fund_backup_${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);

  const todayStr = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());
  saveLastBackup(todayStr);
}
