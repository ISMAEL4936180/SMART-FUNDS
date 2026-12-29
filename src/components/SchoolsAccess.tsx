import React, { useMemo, useState } from 'react';
import { Building2, Eye, Search, ShieldAlert, X } from 'lucide-react';
import { Check, Funding, SchoolSettings, UserAccount, UserRole } from '../types';
import {
  calculateFundBalances,
  getEffectiveSchoolSettingsForUser,
  isPrimaryDefaultSchoolUser,
} from '../utils/storage';

interface SchoolsAccessProps {
  users: UserAccount[];
  checks: Check[];
  fundings: Funding[];
  settings?: SchoolSettings;
  userSettingsMap?: Record<string, SchoolSettings>;
  userRole?: UserRole;
}

interface RegisteredSchoolEntry {
  userId: string;
  username: string;
  fullName: string;
  title: string;
  isActive: boolean;
  lastLogin?: string;
  schoolId: string;
  schoolName: string;
  district: string;
  logoUrl?: string;
  disbursingOfficer: string;
  schoolHead: string;
  mooeBalance: number;
  siifBalance: number;
  sbfpBalance: number;
  sbfpOpexBalance: number;
  totalChecks: number;
  hasActiveEntries: boolean;
  schoolChecks: Check[];
}

export const SchoolsAccess: React.FC<SchoolsAccessProps> = ({
  users,
  checks,
  fundings,
  userSettingsMap = {},
  userRole = 'admin',
}) => {
  const [schoolSearch, setSchoolSearch] = useState('');
  const [selectedSchoolFilter, setSelectedSchoolFilter] = useState('ALL');
  const [modalStatusFilter, setModalStatusFilter] = useState<'ALL' | 'Issued' | 'Cleared' | 'Cancelled'>('ALL');
  const [auditSchoolModal, setAuditSchoolModal] = useState<RegisteredSchoolEntry | null>(null);

  // Map ALL registered school users (role === 'user') from User Management with their own isolated school profile
  const registeredSchoolEntries = useMemo<RegisteredSchoolEntry[]>(() => {
    const schoolUsers = users.filter((u) => u.role === 'user');

    return schoolUsers.map((u) => {
      const effective = getEffectiveSchoolSettingsForUser(u, userSettingsMap);
      const isPrimaryUser = isPrimaryDefaultSchoolUser(u);

      const resolvedSchoolId = effective.schoolId?.trim() || '';
      const resolvedSchoolName =
        effective.schoolName?.trim() || `${u.fullName} — School Profile Not Set`;
      const resolvedDistrict = effective.district?.trim() || 'Not Yet Set';

      const matchesRecord = (record: { userId?: string; schoolId?: string; createdBy?: string }) => {
        if (record.userId) {
          return record.userId === u.id;
        }
        if (record.createdBy) {
          if (record.createdBy.toLowerCase() === u.username.toLowerCase()) return true;
        }
        if (record.schoolId && resolvedSchoolId) {
          if (record.schoolId === resolvedSchoolId) return true;
        }
        if (!record.userId && !record.schoolId && !record.createdBy) {
          return isPrimaryUser;
        }
        return false;
      };

      const userChecks = checks.filter((c) => !c.isArchived && matchesRecord(c));
      const userFundings = fundings.filter((f) => matchesRecord(f));
      const userBalances = calculateFundBalances(userFundings, userChecks);

      const hasActiveEntries =
        userChecks.length > 0 ||
        Object.values(userBalances).some((b) => (b?.received || 0) > 0);

      return {
        userId: u.id,
        username: u.username,
        fullName: u.fullName,
        title: u.title || 'School Disbursing Officer',
        isActive: u.isActive,
        lastLogin: u.lastLogin,
        schoolId: resolvedSchoolId || '—',
        schoolName: resolvedSchoolName,
        district: resolvedDistrict,
        logoUrl: effective.logoUrl,
        disbursingOfficer: effective.disbursingOfficer || u.fullName,
        schoolHead: effective.schoolHead || 'Not Yet Set',
        mooeBalance: userBalances.MOOE?.balance || 0,
        siifBalance: userBalances.SIIF?.balance || 0,
        sbfpBalance: userBalances.SBFP?.balance || 0,
        sbfpOpexBalance: userBalances['SBFP-OPEX']?.balance || 0,
        totalChecks: userChecks.length,
        hasActiveEntries,
        schoolChecks: userChecks,
      };
    });
  }, [users, checks, fundings, userSettingsMap]);

  const registeredUserOptions = useMemo(() => {
    return [...registeredSchoolEntries]
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
      .map((s) => {
        const hasSchool = s.schoolName && !s.schoolName.endsWith('— School Profile Not Set');
        const schoolSuffix = hasSchool
          ? ` — ${s.schoolName}${s.schoolId && s.schoolId !== '—' ? ` (${s.schoolId})` : ''}`
          : '';
        return {
          value: s.userId,
          label: `${s.fullName} (@${s.username})${schoolSuffix}`,
        };
      });
  }, [registeredSchoolEntries]);

  const activeUserFilter = registeredUserOptions.some((o) => o.value === selectedSchoolFilter)
    ? selectedSchoolFilter
    : 'ALL';

  const filteredSchools = useMemo(() => {
    const query = schoolSearch.trim().toLowerCase();
    return registeredSchoolEntries.filter((s) => {
      const matchSearch =
        !query ||
        s.schoolName.toLowerCase().includes(query) ||
        s.schoolId.toLowerCase().includes(query) ||
        s.fullName.toLowerCase().includes(query) ||
        s.username.toLowerCase().includes(query);
      const matchUser = activeUserFilter === 'ALL' || s.userId === activeUserFilter;
      return matchSearch && matchUser;
    });
  }, [registeredSchoolEntries, schoolSearch, activeUserFilter]);

  const encodedCount = registeredSchoolEntries.filter((s) => s.hasActiveEntries).length;

  return (
    <div className="space-y-5">
      {/* Division Audit Notice Banner */}
      <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="p-2 sm:p-2.5 rounded-xl bg-amber-200 text-[#7B1113] font-bold shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-amber-950">
                {userRole === 'admin' ? 'System Administrator' : 'Division Monitor'} — Registered School Users Audit Directory
              </h3>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#7B1113] text-amber-200">
                Read-Only Mode
              </span>
            </div>
            <p className="text-xs text-amber-900/90 mt-0.5">
              All registered school users from User Management automatically reflect here in real time. Click any school row or <strong>Check Status</strong> to inspect issued, cleared, and cancelled checks.
            </p>
          </div>
        </div>
      </div>

      {/* SDO Sarangani — Schools with Access to SMART-FUNDS */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 md:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-800 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#7B1113]" />
                <span>SDO Sarangani — Schools with Access to SMART-FUNDS</span>
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-950 border border-emerald-300 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Real-Time Live</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Displaying all registered school user accounts with SMART-FUNDS access.{' '}
              <strong>Click any school row or button to pop up the window for status of checks issued (Issued, Cleared, Cancelled).</strong>
            </p>
          </div>

          {/* Controls: Search, District Filter & Registered / Encoded Count */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search school, ID, or user..."
                value={schoolSearch}
                onChange={(e) => setSchoolSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white w-48 sm:w-56 font-medium"
              />
            </div>

            {/* Registered School Users Filter (strictly registered school users only) */}
            <select
              value={activeUserFilter}
              onChange={(e) => setSelectedSchoolFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white font-medium text-slate-700 max-w-[280px]"
            >
              <option value="ALL" hidden>
                {registeredUserOptions.length === 0
                  ? 'No Registered School Users'
                  : `Registered School Users (${registeredUserOptions.length})`}
              </option>
              {registeredUserOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {activeUserFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedSchoolFilter('ALL')}
                className="px-2 py-1 text-[11px] font-bold rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                title="Show all registered school users"
              >
                Show All
              </button>
            )}

            {/* Count Badges */}
            <div className="flex items-center gap-1.5">
              <span className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                Registered Schools ({registeredSchoolEntries.length})
              </span>
              <span className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 flex items-center gap-1.5 shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>With Encoded Checks ({encodedCount})</span>
              </span>
            </div>
          </div>
        </div>

        {/* Table of Registered School Users */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs min-w-[960px]">
            <thead>
              <tr className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-[10.5px]">
                <th className="py-2.5 px-3">School Name &amp; ID</th>
                <th className="py-2.5 px-3">District</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">MOOE Bal.</th>
                <th className="py-2.5 px-3 text-right">SIIF Bal.</th>
                <th className="py-2.5 px-3 text-right">SBFP Bal.</th>
                <th className="py-2.5 px-3 text-right">SBFP-OPEX</th>
                <th className="py-2.5 px-3 text-right font-black text-slate-900">Total Funds</th>
                <th className="py-2.5 px-3 text-center">Checks</th>
                <th className="py-2.5 px-3">Registered School User</th>
                <th className="py-2.5 px-3 text-center">Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredSchools.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center">
                    <div className="text-slate-400 text-2xl font-bold mb-1">🏫</div>
                    <div className="text-sm font-bold text-slate-700">
                      {registeredSchoolEntries.length === 0
                        ? 'No Registered School Users Yet'
                        : 'No Schools Found Matching Criteria'}
                    </div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                      {registeredSchoolEntries.length === 0
                        ? 'Add a School User account in User Management to reflect them here.'
                        : 'No registered school users match your search query or district selection.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredSchools.map((s) => {
                  const total =
                    s.mooeBalance + s.siifBalance + s.sbfpBalance + s.sbfpOpexBalance;

                  return (
                    <tr
                      key={s.userId}
                      onClick={() => {
                        setModalStatusFilter('ALL');
                        setAuditSchoolModal(s);
                      }}
                      className={`hover:bg-amber-50/75 cursor-pointer transition-colors duration-150 group ${
                        s.hasActiveEntries ? 'bg-emerald-50/40' : ''
                      }`}
                      title={`Click to pop up status of checks issued (Issued, Cleared, Cancelled) for ${s.schoolName}`}
                    >
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          {s.logoUrl ? (
                            <img
                              src={s.logoUrl}
                              alt={s.schoolName}
                              className="w-7 h-7 object-contain shrink-0 rounded"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded bg-slate-100 border border-slate-200 text-[#7B1113] flex items-center justify-center text-[10px] font-bold shrink-0">
                              🏫
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-slate-900 group-hover:text-[#7B1113] transition flex items-center gap-1.5">
                              <span className="group-hover:underline decoration-[#7B1113]">
                                {s.schoolName}
                              </span>
                              <span className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] text-[#7B1113] font-bold">
                                ↗ Pop-up
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              ID: {s.schoolId}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {s.district}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        {!s.isActive ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                            Deactivated
                          </span>
                        ) : s.hasActiveEntries ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                            Active &amp; Encoded
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Access Active
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#0369a1]">
                        ₱{s.mooeBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#15803d]">
                        ₱{s.siifBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#b45309]">
                        ₱{s.sbfpBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#7e22ce]">
                        ₱{s.sbfpOpexBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 bg-slate-50/50">
                        ₱{total.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition ${
                            s.totalChecks > 0
                              ? 'bg-amber-100 text-amber-900 group-hover:bg-[#7B1113] group-hover:text-white'
                              : 'bg-slate-50 text-slate-400'
                          }`}
                        >
                          {s.totalChecks} checks
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 text-[11px] whitespace-nowrap">
                        <div className="font-bold text-slate-800">{s.fullName}</div>
                        <div className="text-[10px] text-slate-500">
                          @{s.username} • {s.title}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setModalStatusFilter('ALL');
                            setAuditSchoolModal(s);
                          }}
                          className="p-1 px-2.5 text-[11px] rounded-lg bg-[#7B1113] hover:bg-[#5B0B0E] text-white font-semibold transition cursor-pointer flex items-center gap-1 mx-auto shadow-2xs"
                          title={`Pop up window for check status (Issued, Cleared, Cancelled) for ${s.schoolName}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Check Status</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* School Checks Audit Modal for Division Auditor */}
      {auditSchoolModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/70 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {auditSchoolModal.logoUrl && (
                  <img
                    src={auditSchoolModal.logoUrl}
                    alt={auditSchoolModal.schoolName}
                    className="w-11 h-11 object-contain shrink-0 mt-0.5"
                  />
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">
                      {auditSchoolModal.schoolName}
                    </h3>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-950 border border-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                      Live SMART-FUNDS Ledger
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      School ID:{' '}
                      <strong className="font-mono text-slate-700">{auditSchoolModal.schoolId}</strong>
                    </span>
                    <span>
                      District: <strong className="text-slate-700">{auditSchoolModal.district}</strong>
                    </span>
                    <span>
                      Disbursing Officer:{' '}
                      <strong className="text-slate-700">{auditSchoolModal.disbursingOfficer}</strong>
                    </span>
                    <span>
                      School Head:{' '}
                      <strong className="text-slate-700">{auditSchoolModal.schoolHead}</strong>
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAuditSchoolModal(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Balances Summary Ribbon */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-3 sm:p-4 bg-slate-100/70 border-b border-slate-200/60 text-xs">
              <div className="bg-white rounded-lg p-2 border border-slate-200">
                <div className="text-[10px] text-slate-500 font-bold uppercase">MOOE</div>
                <div className="font-mono font-bold text-[#0369a1] text-xs sm:text-sm truncate">
                  ₱{auditSchoolModal.mooeBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div className="bg-white rounded-lg p-2 border border-slate-200">
                <div className="text-[10px] text-slate-500 font-bold uppercase">SIIF</div>
                <div className="font-mono font-bold text-[#15803d] text-xs sm:text-sm truncate">
                  ₱{auditSchoolModal.siifBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div className="bg-white rounded-lg p-2 border border-slate-200">
                <div className="text-[10px] text-slate-500 font-bold uppercase">SBFP</div>
                <div className="font-mono font-bold text-[#b45309] text-xs sm:text-sm truncate">
                  ₱{auditSchoolModal.sbfpBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div className="bg-white rounded-lg p-2 border border-slate-200">
                <div className="text-[10px] text-slate-500 font-bold uppercase">SBFP-OPEX</div>
                <div className="font-mono font-bold text-[#7e22ce] text-xs sm:text-sm truncate">
                  ₱{auditSchoolModal.sbfpOpexBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div className="rounded-lg p-2 border border-[#7B1113]/30 bg-[#7B1113]/5 col-span-2 sm:col-span-1">
                <div className="text-[10px] text-[#7B1113] font-bold uppercase">Total Funds</div>
                <div className="font-mono font-black text-[#7B1113] text-xs sm:text-sm truncate">
                  ₱
                  {(
                    auditSchoolModal.mooeBalance +
                    auditSchoolModal.siifBalance +
                    auditSchoolModal.sbfpBalance +
                    auditSchoolModal.sbfpOpexBalance
                  ).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {/* STATUS OF CHECKS ISSUED (Issued, Cleared, Cancelled) Section */}
            {(() => {
              const schoolChecks = auditSchoolModal.schoolChecks;

              const issuedChecks = schoolChecks.filter((c) => c.status === 'Issued');
              const clearedChecks = schoolChecks.filter((c) => c.status === 'Cleared');
              const cancelledChecks = schoolChecks.filter((c) => c.status === 'Cancelled');

              const issuedAmount = issuedChecks.reduce((sum, c) => sum + c.amount, 0);
              const clearedAmount = clearedChecks.reduce((sum, c) => sum + c.amount, 0);
              const cancelledAmount = cancelledChecks.reduce((sum, c) => sum + c.amount, 0);

              const displayedChecks =
                modalStatusFilter === 'ALL'
                  ? schoolChecks
                  : schoolChecks.filter((c) => c.status === modalStatusFilter);

              return (
                <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                  {/* Status of Checks Issued 3-Card Summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 sm:p-4 bg-slate-50/90 border-b border-slate-200">
                    {/* ISSUED (Pending) Card */}
                    <button
                      type="button"
                      onClick={() =>
                        setModalStatusFilter(modalStatusFilter === 'Issued' ? 'ALL' : 'Issued')
                      }
                      className={`text-left p-3 rounded-xl border transition cursor-pointer shadow-2xs ${
                        modalStatusFilter === 'Issued'
                          ? 'bg-amber-100/90 border-amber-500 ring-2 ring-amber-400'
                          : 'bg-white border-amber-200/80 hover:border-amber-400 hover:bg-amber-50/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-amber-900 mb-1">
                        <span className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                          <span>ISSUED (PENDING)</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-black bg-amber-200 text-amber-950">
                          {issuedChecks.length}
                        </span>
                      </div>
                      <div className="text-base sm:text-lg font-black font-mono text-amber-950 truncate">
                        ₱{issuedAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[10px] text-amber-800/80 mt-0.5">
                        Awaiting bank clearance
                      </div>
                    </button>

                    {/* CLEARED Card */}
                    <button
                      type="button"
                      onClick={() =>
                        setModalStatusFilter(modalStatusFilter === 'Cleared' ? 'ALL' : 'Cleared')
                      }
                      className={`text-left p-3 rounded-xl border transition cursor-pointer shadow-2xs ${
                        modalStatusFilter === 'Cleared'
                          ? 'bg-emerald-100/90 border-emerald-500 ring-2 ring-emerald-400'
                          : 'bg-white border-emerald-200/80 hover:border-emerald-400 hover:bg-emerald-50/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-emerald-900 mb-1">
                        <span className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                          <span>CLEARED</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-black bg-emerald-200 text-emerald-950">
                          {clearedChecks.length}
                        </span>
                      </div>
                      <div className="text-base sm:text-lg font-black font-mono text-emerald-950 truncate">
                        ₱{clearedAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[10px] text-emerald-800/80 mt-0.5">
                        Encashment verified with bank
                      </div>
                    </button>

                    {/* CANCELLED Card */}
                    <button
                      type="button"
                      onClick={() =>
                        setModalStatusFilter(
                          modalStatusFilter === 'Cancelled' ? 'ALL' : 'Cancelled'
                        )
                      }
                      className={`text-left p-3 rounded-xl border transition cursor-pointer shadow-2xs ${
                        modalStatusFilter === 'Cancelled'
                          ? 'bg-rose-100/90 border-rose-500 ring-2 ring-rose-400'
                          : 'bg-white border-rose-200/80 hover:border-rose-400 hover:bg-rose-50/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-rose-900 mb-1">
                        <span className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                          <span>CANCELLED</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-black bg-rose-200 text-rose-950">
                          {cancelledChecks.length}
                        </span>
                      </div>
                      <div className="text-base sm:text-lg font-black font-mono text-rose-950 truncate">
                        ₱{cancelledAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[10px] text-rose-800/80 mt-0.5">
                        Spoiled / voided checks
                      </div>
                    </button>
                  </div>

                  {/* Status Filter Tabs Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-slate-100/70 border-b border-slate-200/80 text-xs shrink-0">
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] font-bold text-slate-500 mr-1">
                        Status Filter:
                      </span>
                      <button
                        type="button"
                        onClick={() => setModalStatusFilter('ALL')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                          modalStatusFilter === 'ALL'
                            ? 'bg-slate-800 text-white shadow-2xs'
                            : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
                        }`}
                      >
                        All ({schoolChecks.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalStatusFilter('Issued')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                          modalStatusFilter === 'Issued'
                            ? 'bg-amber-700 text-white shadow-2xs'
                            : 'bg-white text-amber-800 hover:bg-amber-100 border border-amber-200'
                        }`}
                      >
                        Issued ({issuedChecks.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalStatusFilter('Cleared')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                          modalStatusFilter === 'Cleared'
                            ? 'bg-emerald-700 text-white shadow-2xs'
                            : 'bg-white text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                        }`}
                      >
                        Cleared ({clearedChecks.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalStatusFilter('Cancelled')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                          modalStatusFilter === 'Cancelled'
                            ? 'bg-rose-700 text-white shadow-2xs'
                            : 'bg-white text-rose-800 hover:bg-rose-100 border border-rose-200'
                        }`}
                      >
                        Cancelled ({cancelledChecks.length})
                      </button>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Showing {displayedChecks.length} of {schoolChecks.length} checks
                    </div>
                  </div>

                  {/* Checks Table or Clean Empty State */}
                  <div className="p-4 overflow-y-auto flex-1 min-h-[160px]">
                    {schoolChecks.length === 0 ? (
                      <div className="py-10 text-center space-y-2">
                        <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center font-bold">
                          📋
                        </div>
                        <div className="text-sm font-bold text-slate-700">
                          No Check Records Encoded for this School
                        </div>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                          This school user has active access to SMART-FUNDS. Live check issuances encoded by the designated Disbursing Officer will reflect here in real time.
                        </p>
                      </div>
                    ) : displayedChecks.length === 0 ? (
                      <div className="py-8 text-center text-slate-500 text-xs">
                        No checks with status <strong>{modalStatusFilter}</strong> found for this school.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-lg border border-slate-200">
                        <table className="w-full text-left text-xs border-collapse min-w-[620px]">
                          <thead>
                            <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase text-[10px]">
                              <th className="py-2 px-3">Check No.</th>
                              <th className="py-2 px-3">Date</th>
                              <th className="py-2 px-3">DV No.</th>
                              <th className="py-2 px-3">Payee</th>
                              <th className="py-2 px-3">Fund</th>
                              <th className="py-2 px-3 text-right">Amount</th>
                              <th className="py-2 px-3 text-center">Status</th>
                              <th className="py-2 px-3">Particulars</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-medium">
                            {displayedChecks.map((c) => (
                              <tr key={c.id} className="hover:bg-slate-50">
                                <td className="py-2 px-3 font-mono font-bold text-slate-800">
                                  {c.checkNo}
                                </td>
                                <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                                  {c.checkDate}
                                </td>
                                <td className="py-2 px-3 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                                  {c.dvNo || '—'}
                                </td>
                                <td
                                  className="py-2 px-3 text-slate-900 font-medium max-w-[180px] truncate"
                                  title={c.payee}
                                >
                                  {c.payee}
                                </td>
                                <td className="py-2 px-3 whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                                    <span>{c.fund}</span>
                                    {c.fund === 'MOOE' && c.mooeCategory && (
                                      <span className="px-1 py-0.2 rounded-xs bg-[#0369a1] text-white text-[9px] font-extrabold">
                                        {c.mooeCategory}
                                      </span>
                                    )}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-slate-800">
                                  ₱{c.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                </td>
                                <td className="py-2 px-3 text-center whitespace-nowrap">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      c.status === 'Cleared'
                                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                        : c.status === 'Cancelled'
                                        ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                        : 'bg-amber-100 text-amber-800 border border-amber-300'
                                    }`}
                                  >
                                    {c.status}
                                  </span>
                                </td>
                                <td
                                  className="py-2 px-3 text-slate-500 text-[11px] max-w-[200px] truncate"
                                  title={c.particulars}
                                >
                                  {c.particulars || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Modal Footer */}
            <div className="p-3 sm:p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-500 text-[11px]">
                {userRole === 'admin' ? 'System Administrator' : 'Division Monitor'} Audit View — Read-Only
              </span>
              <button
                type="button"
                onClick={() => setAuditSchoolModal(null)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-semibold transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
