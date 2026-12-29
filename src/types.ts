export type FundCode = 'MOOE' | 'SIIF' | 'SBFP' | 'SBFP-OPEX' | string;

export type MooeCategory = 'ES' | 'JHS' | 'SHS';

export type CheckStatus = 'Issued' | 'Cleared' | 'Cancelled';

export interface Check {
  id: string;
  dvNo: string;
  checkNo: string;
  checkDate: string; // YYYY-MM-DD
  fund: FundCode;
  mooeCategory?: MooeCategory; // ES, JHS, SHS
  fundingId?: string; // Specific encoded Funding record linked as source
  payee: string;
  amount: number;
  status: CheckStatus;
  clearedDate?: string; // YYYY-MM-DD or formatted string e.g. Oct 28, 2026
  particulars: string;
  remarks?: string;
  isArchived?: boolean;
  archivedQuarter?: string; // e.g. "Q1 2026"
  createdAt?: string;
  schoolId?: string;
  createdBy?: string;
  userId?: string;
}

export interface Funding {
  id: string;
  fund: FundCode;
  mooeCategory?: MooeCategory; // ES, JHS, SHS
  dateReceived: string; // YYYY-MM-DD
  amount: number;
  reference: string;
  createdAt?: string;
  schoolId?: string;
  createdBy?: string;
  userId?: string;
}

export interface MooeSubBalance {
  category: MooeCategory;
  name: string;
  received: number;
  cleared: number;
  pending: number;
  balance: number;
  utilizedPercent: number;
}

export interface ArchiveRecord {
  id: string;
  quarter: string; // e.g. "Q1 2026"
  year: number;
  quarterNum: 1 | 2 | 3 | 4;
  checkCount: number;
  totalAmount: number;
  archivedDate: string; // e.g. "4/5/2026"
  checkIds: string[];
}

export interface SchoolSettings {
  schoolName: string;
  schoolId: string;
  region: string;
  division: string;
  district: string;
  disbursingOfficer: string;
  disbursingOfficerTitle: string;
  schoolHead: string;
  schoolHeadTitle: string;
  logoUrl?: string;
  adminPosition?: string;
}

export interface FundMeta {
  code: string;
  name: string;
  colorName: 'blue' | 'green' | 'amber' | 'purple' | 'slate';
  cardBg: string;
  badgeBg: string;
  badgeText: string;
  borderColor: string;
}

export interface FundBalanceSummary {
  fund: FundCode;
  received: number;
  cleared: number;
  pending: number; // Issued
  balance: number;
  utilizedPercent: number;
}

export type UserRole = 'admin' | 'monitor' | 'user';

export interface UserAccount {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  password: string;
  title: string;
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
  schoolName?: string;
  schoolId?: string;
  district?: string;
  region?: string;
  division?: string;
  disbursingOfficer?: string;
  disbursingOfficerTitle?: string;
  schoolHead?: string;
  schoolHeadTitle?: string;
}

export interface AccessLog {
  id: string;
  timestamp: string; // ISO or formatted date
  username: string;
  fullName: string;
  role: UserRole;
  action: 'LOGIN' | 'LOGOUT' | 'FAILED_LOGIN';
  status: 'SUCCESS' | 'FAILED';
  details?: string;
}

export interface BankReconciliationRecord {
  month: string; // YYYY-MM e.g. "2026-10"
  fund: FundCode;
  fundCluster: string;
  bankName: string;
  bankAccountNo: string;
  asOfDate: string;
  
  // Balances
  unadjustedBankBalance?: number;
  
  // Bank Reconciling Items
  depositInTransit: number;
  bankErrorsUnderstating: number;
  bankErrorsOverstating: number;
  
  // Agency Book Reconciling Items
  unrecordedDepositInterest: number;
  bookErrorsUnderstating: number;
  returnedCheckDeposits: number;
  bookErrorsOverstating: number;
  bankCharges: number;
  
  // Explanatory schedule references
  depositInTransitScheduleRef?: string;
  cancelledChecksScheduleRef?: string;
  returnedChecksScheduleRef?: string;
}

export type DvModeOfPayment = 'MDS Check' | 'Commercial Check' | 'ADA' | 'Others';

export interface AccountingEntryRow {
  accountTitle: string;
  uacsCode: string;
  debit: string;
  credit: string;
}

export interface DisbursementVoucherDetails {
  fundCluster: string;
  modeOfPayment: DvModeOfPayment;
  modeOfPaymentOthers?: string;
  tinOrEmployeeNo: string;
  orsBursNo: string;
  address: string;
  responsibilityCenter: string;
  mfoPap: string;
  cashAvailable: boolean;
  subjectToAda: boolean;
  supportingDocsComplete: boolean;
  boxACertifiedBy: string;
  boxACertifiedPosition: string;
  boxADate: string;
  boxCCertifiedBy: string;
  boxCCertifiedPosition: string;
  boxCDate: string;
  boxDApprovedBy: string;
  boxDApprovedPosition: string;
  boxDDate: string;
  bankNameAccountNo: string;
  jevNo: string;
  jevDate: string;
  orNoAndDate: string;
  accountingEntries: AccountingEntryRow[];
}

