import { Check, Funding, ArchiveRecord, SchoolSettings, FundMeta, UserAccount, AccessLog } from '../types';

export const INITIAL_SCHOOL_SETTINGS: SchoolSettings = {
  schoolName: 'SAN JOSE ELEMENTARY SCHOOL',
  schoolId: '123456',
  region: 'Region XII – SOCCSKSARGEN',
  division: 'Schools Division of Sarangani',
  district: 'Alabel District',
  disbursingOfficer: 'MARIA S. SANTOS',
  disbursingOfficerTitle: 'School Disbursing Officer / Bookkeeper',
  schoolHead: 'JUAN D. DELA CRUZ',
  schoolHeadTitle: 'School Head / Principal',
};

export const FUND_METAS: Record<string, FundMeta> = {
  MOOE: {
    code: 'MOOE',
    name: 'Maintenance & Other Operating Expenses',
    colorName: 'blue',
    cardBg: 'from-[#1e6091] to-[#124268]',
    badgeBg: 'bg-[#e0f2fe]',
    badgeText: 'text-[#0369a1]',
    borderColor: 'border-[#0284c7]',
  },
  SIIF: {
    code: 'SIIF',
    name: 'School Improvement & Innovation Fund',
    colorName: 'green',
    cardBg: 'from-[#1e824c] to-[#145a32]',
    badgeBg: 'bg-[#dcfce7]',
    badgeText: 'text-[#15803d]',
    borderColor: 'border-[#16a34a]',
  },
  SBFP: {
    code: 'SBFP',
    name: 'School-Based Feeding Program',
    colorName: 'amber',
    cardBg: 'from-[#d48806] to-[#b77405]',
    badgeBg: 'bg-[#fef3c7]',
    badgeText: 'text-[#b45309]',
    borderColor: 'border-[#d97706]',
  },
  'SBFP-OPEX': {
    code: 'SBFP-OPEX',
    name: 'SBFP Operational Expenses',
    colorName: 'purple',
    cardBg: 'from-[#793c8a] to-[#592867]',
    badgeBg: 'bg-[#f3e8ff]',
    badgeText: 'text-[#7e22ce]',
    borderColor: 'border-[#9333ea]',
  },
};

// System is cleared and ready for live production encoding: all financial arrays start empty
export const INITIAL_FUNDINGS: Funding[] = [];

export const INITIAL_CHECKS: Check[] = [];

export const INITIAL_ARCHIVES: ArchiveRecord[] = [];

// User Management accounts are strictly preserved
export const INITIAL_USERS: UserAccount[] = [
  {
    id: 'usr-admin-1',
    username: 'admin',
    fullName: 'JUAN D. DELA CRUZ',
    role: 'admin',
    password: 'admin123',
    title: 'School Principal / System Administrator',
    isActive: true,
    createdAt: '2026-01-01',
    lastLogin: '2026-10-28 08:30 AM',
  },
  {
    id: 'usr-monitor-1',
    username: 'monitor',
    fullName: 'ISMAEL VILLALUZ',
    role: 'monitor',
    password: 'monitor123',
    title: 'Division Monitor / EPS II',
    isActive: true,
    createdAt: '2026-01-01',
    lastLogin: '2026-10-28 09:00 AM',
  },
  {
    id: 'usr-user-1',
    username: 'user',
    fullName: 'MARIA S. SANTOS',
    role: 'user',
    password: 'user123',
    title: 'School Disbursing Officer / Finance Clerk',
    schoolName: 'SAN JOSE ELEMENTARY SCHOOL',
    schoolId: '123456',
    district: 'Alabel District',
    region: 'Region XII – SOCCSKSARGEN',
    division: 'Schools Division of Sarangani',
    disbursingOfficer: 'MARIA S. SANTOS',
    disbursingOfficerTitle: 'School Disbursing Officer / Bookkeeper',
    schoolHead: 'JUAN D. DELA CRUZ',
    schoolHeadTitle: 'School Head / Principal',
    isActive: true,
    createdAt: '2026-01-01',
    lastLogin: '2026-10-28 09:15 AM',
  },
];

export const INITIAL_ACCESS_LOGS: AccessLog[] = [
  {
    id: 'log-1',
    timestamp: '2026-10-28 08:30:14 AM',
    username: 'admin',
    fullName: 'JUAN D. DELA CRUZ',
    role: 'admin',
    action: 'LOGIN',
    status: 'SUCCESS',
    details: 'System Administrator logged in from Primary Terminal',
  },
  {
    id: 'log-2',
    timestamp: '2026-10-28 09:15:22 AM',
    username: 'user',
    fullName: 'MARIA S. SANTOS',
    role: 'user',
    action: 'LOGIN',
    status: 'SUCCESS',
    details: 'Standard User logged in for check disbursement encoding',
  },
];

export interface SchoolFinancialStatus {
  schoolId: string;
  schoolName: string;
  district: string;
  mooeBalance: number;
  siifBalance: number;
  sbfpBalance: number;
  sbfpOpexBalance: number;
  totalChecks: number;
  disbursingOfficer: string;
  disbursingOfficerTitle: string;
  schoolHead: string;
  schoolHeadTitle: string;
}

export const SDO_SARANGANI_SCHOOLS_STATUS: SchoolFinancialStatus[] = [
  {
    schoolId: '123456',
    schoolName: 'SAN JOSE ELEMENTARY SCHOOL',
    district: 'Alabel District',
    mooeBalance: 0,
    siifBalance: 0,
    sbfpBalance: 0,
    sbfpOpexBalance: 0,
    totalChecks: 0,
    disbursingOfficer: 'MARIA S. SANTOS',
    disbursingOfficerTitle: 'School Disbursing Officer / Bookkeeper',
    schoolHead: 'JUAN D. DELA CRUZ',
    schoolHeadTitle: 'School Head / Principal',
  },
  {
    schoolId: '304567',
    schoolName: 'ALEGRIA NATIONAL HIGH SCHOOL',
    district: 'Alabel District',
    mooeBalance: 0,
    siifBalance: 0,
    sbfpBalance: 0,
    sbfpOpexBalance: 0,
    totalChecks: 0,
    disbursingOfficer: 'CARMEN L. REYES',
    disbursingOfficerTitle: 'Disbursing Officer II',
    schoolHead: 'NOLASCO B. VILLA',
    schoolHeadTitle: 'Secondary School Principal II',
  },
  {
    schoolId: '304588',
    schoolName: 'MALAPATAN NATIONAL HIGH SCHOOL',
    district: 'Malapatan District',
    mooeBalance: 0,
    siifBalance: 0,
    sbfpBalance: 0,
    sbfpOpexBalance: 0,
    totalChecks: 0,
    disbursingOfficer: 'EDUARDO B. GOMEZ',
    disbursingOfficerTitle: 'Administrative Officer II / Cashier',
    schoolHead: 'EMERITA C. ALVAREZ',
    schoolHeadTitle: 'Secondary School Principal I',
  },
  {
    schoolId: '304599',
    schoolName: 'GLAN PADIDU NATIONAL HIGH SCHOOL',
    district: 'Glan District',
    mooeBalance: 0,
    siifBalance: 0,
    sbfpBalance: 0,
    sbfpOpexBalance: 0,
    totalChecks: 0,
    disbursingOfficer: 'TERESITA M. DIAZ',
    disbursingOfficerTitle: 'Disbursing Officer II',
    schoolHead: 'ROLANDO S. TANGALIN',
    schoolHeadTitle: 'Secondary School Principal III',
  },
  {
    schoolId: '304612',
    schoolName: 'KIAMBA NATIONAL HIGH SCHOOL',
    district: 'Kiamba District',
    mooeBalance: 0,
    siifBalance: 0,
    sbfpBalance: 0,
    sbfpOpexBalance: 0,
    totalChecks: 0,
    disbursingOfficer: 'RODOLFO P. CASTRO',
    disbursingOfficerTitle: 'Administrative Assistant III',
    schoolHead: 'GLORIA M. SOLIS',
    schoolHeadTitle: 'Secondary School Principal II',
  },
  {
    schoolId: '123789',
    schoolName: 'MAASIM CENTRAL ELEMENTARY SCHOOL',
    district: 'Maasim District',
    mooeBalance: 0,
    siifBalance: 0,
    sbfpBalance: 0,
    sbfpOpexBalance: 0,
    totalChecks: 0,
    disbursingOfficer: 'FE R. VILLANUEVA',
    disbursingOfficerTitle: 'Disbursing Officer I',
    schoolHead: 'BERNARDO F. AQUINO',
    schoolHeadTitle: 'Elementary School Principal II',
  },
  {
    schoolId: '304625',
    schoolName: 'MAITUM VOCATIONAL HIGH SCHOOL',
    district: 'Maitum District',
    mooeBalance: 0,
    siifBalance: 0,
    sbfpBalance: 0,
    sbfpOpexBalance: 0,
    totalChecks: 0,
    disbursingOfficer: 'ANTONIO G. MENDOZA',
    disbursingOfficerTitle: 'Administrative Officer II',
    schoolHead: 'VIRGILIO L. PACIS',
    schoolHeadTitle: 'Vocational School Administrator I',
  },
];

// Helper to get school checks for division monitoring & audit
export const getSchoolMonthlyChecks = (
  schoolId: string,
  defaultChecks: Check[],
  _isLive: boolean = true
): Check[] => {
  if (schoolId === '123456') {
    return defaultChecks;
  }
  return [];
};
