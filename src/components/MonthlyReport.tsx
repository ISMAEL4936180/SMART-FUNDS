import React, { useState, useMemo } from 'react';
import { Check, Funding, SchoolSettings, FundBalanceSummary, UserRole, UserAccount } from '../types';
import { formatNumber, formatReportDate, getMonthLabel } from '../utils/formatters';
import {
  calculateFundBalances,
  getEffectiveSchoolSettingsForUser,
  isPrimaryDefaultSchoolUser,
} from '../utils/storage';
import { Printer, Download, FileCode, Landmark, FileSpreadsheet, BookOpen, ShieldCheck } from 'lucide-react';
import { Appendix81Reconciliation } from './Appendix81Reconciliation';
import { CheckDisbursementRegistry } from './CheckDisbursementRegistry';

interface MonthlyReportProps {
  checks: Check[];
  fundings: Funding[];
  balances: Record<string, FundBalanceSummary>;
  settings: SchoolSettings;
  userRole?: UserRole;
  users?: UserAccount[];
  userSettingsMap?: Record<string, SchoolSettings>;
  systemMode?: 'demo' | 'production';
}

export const MonthlyReport: React.FC<MonthlyReportProps> = ({
  checks,
  fundings,
  balances,
  settings,
  userRole = 'user',
  users = [],
  userSettingsMap = {},
}) => {
  const [subTab, setSubTab] = useState<'summary' | 'bank-recon' | 'registry'>('summary');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    if (checks.length > 0 && checks[0].checkDate) {
      return checks[0].checkDate.slice(0, 7);
    }
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [fundFilter, setFundFilter] = useState<string>('ALL');

  const isDivisionUser = userRole === 'admin' || userRole === 'monitor';

  const registeredSchoolProfiles = useMemo(() => {
    return users
      .filter((u) => u.role === 'user')
      .map((u) => ({
        user: u,
        settings: getEffectiveSchoolSettingsForUser(u, userSettingsMap),
      }));
  }, [users, userSettingsMap]);

  const [selectedSchoolUserId, setSelectedSchoolUserId] = useState<string>(() => {
    const firstSchoolUser = users.find((u) => u.role === 'user');
    return firstSchoolUser?.id || '';
  });

  const activeSchoolProfile = useMemo(() => {
    if (!isDivisionUser || registeredSchoolProfiles.length === 0) return null;
    return (
      registeredSchoolProfiles.find((p) => p.user.id === selectedSchoolUserId) ||
      registeredSchoolProfiles[0]
    );
  }, [isDivisionUser, registeredSchoolProfiles, selectedSchoolUserId]);

  const activeSettings: SchoolSettings = activeSchoolProfile
    ? activeSchoolProfile.settings
    : settings;

  const matchesActiveSchool = (record: { userId?: string; schoolId?: string; createdBy?: string }) => {
    if (!isDivisionUser || !activeSchoolProfile) return true;
    const u = activeSchoolProfile.user;
    const sId = activeSchoolProfile.settings.schoolId?.trim();
    if (record.userId) return record.userId === u.id;
    if (record.createdBy) return record.createdBy.toLowerCase() === u.username.toLowerCase();
    if (record.schoolId && sId) return record.schoolId === sId;
    return isPrimaryDefaultSchoolUser(u);
  };

  const activeChecks = isDivisionUser ? checks.filter(matchesActiveSchool) : checks;
  const activeFundings = isDivisionUser ? fundings.filter(matchesActiveSchool) : fundings;
  const activeBalances = isDivisionUser
    ? calculateFundBalances(activeFundings, activeChecks)
    : balances;

  // Filter checks for this month (including MOOE sub-categories)
  const monthChecks = activeChecks
    .filter((c) => c.checkDate?.startsWith(selectedMonth))
    .filter((c) => {
      if (fundFilter === 'ALL') return true;
      if (fundFilter === 'MOOE') return c.fund === 'MOOE';
      if (fundFilter === 'MOOE-ES') return c.fund === 'MOOE' && c.mooeCategory === 'ES';
      if (fundFilter === 'MOOE-JHS') return c.fund === 'MOOE' && c.mooeCategory === 'JHS';
      if (fundFilter === 'MOOE-SHS') return c.fund === 'MOOE' && c.mooeCategory === 'SHS';
      return c.fund === fundFilter;
    })
    .sort((a, b) => a.checkDate.localeCompare(b.checkDate) || a.dvNo.localeCompare(b.dvNo));

  // Grand total excluding cancelled
  const nonCancelledChecks = monthChecks.filter((c) => c.status !== 'Cancelled');
  const grandTotal = nonCancelledChecks.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

  // Fund breakdown
  const fundsList = ['MOOE', 'SIIF', 'SBFP', 'SBFP-OPEX'];
  const fundBreakdown = fundsList
    .map((fundCode) => {
      const fundChecks = nonCancelledChecks.filter((c) => c.fund === fundCode);
      const count = fundChecks.length;
      const total = fundChecks.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
      return { fund: fundCode, count, total };
    })
    .filter((item) => (fundFilter === 'ALL' ? item.count > 0 : item.fund === fundFilter));

  const monthLabel = getMonthLabel(selectedMonth);

  // Print handler
  const handlePrint = () => {
    window.print();
  };

  // CSV Export
  const handleExportCSV = () => {
    const headers = [
      'NO.',
      'DATE',
      'CHECK NO.',
      'DV NO.',
      'FUND',
      'PAYEE',
      'PARTICULARS / PURPOSE',
      'AMOUNT',
      'STATUS',
      'REMARKS',
    ];

    const rows = monthChecks.map((c, index) => [
      index + 1,
      `"${formatReportDate(c.checkDate)}"`,
      `"${c.checkNo}"`,
      `"${c.dvNo}"`,
      `"${c.fund}"`,
      `"${c.payee.replace(/"/g, '""')}"`,
      `"${c.particulars.replace(/"/g, '""')}"`,
      c.amount.toFixed(2),
      `"${c.status}"`,
      `"${(c.remarks || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [
      `"REPUBLIC OF THE PHILIPPINES"`,
      `"DEPARTMENT OF EDUCATION"`,
      `"${activeSettings.region}"`,
      `"${activeSettings.division}"`,
      `"${activeSettings.district}"`,
      `"School: ${activeSettings.schoolName}", "School ID: ${activeSettings.schoolId}"`,
      `"MONTHLY SUMMARY OF CHECKS ISSUED - ${monthLabel}"`,
      '',
      headers.join(','),
      ...rows.map((r) => r.join(',')),
      '',
      `"GRAND TOTAL (excluding cancelled)",,,,,,,${grandTotal.toFixed(2)}`,
      '',
      '"FUND","NO. OF CHECKS","TOTAL AMOUNT"',
      ...fundBreakdown.map((fb) => `"${fb.fund}",${fb.count},${fb.total.toFixed(2)}`),
      '',
      `"Prepared by: ${activeSettings.disbursingOfficer} (${activeSettings.disbursingOfficerTitle})"`,
      `"Certified Correct: ${activeSettings.schoolHead} (${activeSettings.schoolHeadTitle})"`,
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Monthly_Report_${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // HTML Export
  const handleExportHTML = () => {
    const tableRowsHtml = monthChecks
      .map(
        (c, idx) => `
        <tr ${c.status === 'Cancelled' ? 'style="text-decoration: line-through; color: #888;"' : ''}>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${idx + 1}</td>
          <td style="border: 1px solid #000; padding: 4px 6px;">${formatReportDate(c.checkDate)}</td>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${c.checkNo}</td>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${c.dvNo}</td>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${c.fund}${c.fund === 'MOOE' && c.mooeCategory ? ` (${c.mooeCategory})` : ''}</td>
          <td style="border: 1px solid #000; padding: 4px 6px;">${c.payee}</td>
          <td style="border: 1px solid #000; padding: 4px 6px;">${c.particulars}</td>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: right;">${formatNumber(c.amount)}</td>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${c.status}</td>
          <td style="border: 1px solid #000; padding: 4px 6px;">${c.remarks || '-'}</td>
        </tr>`
      )
      .join('');

    const breakdownRowsHtml = fundBreakdown
      .map(
        (fb) => `
        <tr>
          <td style="border: 1px solid #000; padding: 4px 8px; font-weight: bold;">${fb.fund}</td>
          <td style="border: 1px solid #000; padding: 4px 8px; text-align: center;">${fb.count}</td>
          <td style="border: 1px solid #000; padding: 4px 8px; text-align: right;">${formatNumber(fb.total)}</td>
        </tr>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Monthly Summary of Checks - ${monthLabel}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 30px; font-size: 11px; color: #000; }
    .header { text-align: center; margin-bottom: 15px; }
    .header h2, .header h3 { margin: 2px 0; }
    .region-box { display: inline-block; border: 1.5px solid #000; padding: 3px 15px; font-weight: bold; margin: 4px 0; }
    .meta-row { display: flex; justify-content: space-between; border-bottom: 2px solid #000; padding-bottom: 4px; margin-bottom: 12px; font-weight: bold; }
    .banner { background: #5B0B0E; color: #fff; text-align: center; padding: 6px; font-weight: bold; font-size: 13px; margin-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
    th { background: #5B0B0E; color: #fff; border: 1px solid #000; padding: 5px; font-size: 10px; }
    .total-bar { background: #5B0B0E; color: #fff; font-weight: bold; }
    .signatories { display: flex; justify-content: space-between; margin-top: 40px; }
    .sig-block { width: 280px; text-align: center; }
    .sig-line { border-bottom: 1px solid #000; margin-bottom: 4px; font-weight: bold; padding-bottom: 2px; }
  </style>
</head>
<body>
  <div class="header">
    <h3>REPUBLIC OF THE PHILIPPINES</h3>
    <h3>DEPARTMENT OF EDUCATION</h3>
    <div><span class="region-box">${activeSettings.region}</span></div>
    <div>${activeSettings.division}</div>
    <div>${activeSettings.district}</div>
  </div>

  <div class="meta-row">
    <div>School: ${activeSettings.schoolName}</div>
    <div>School ID: ${activeSettings.schoolId}</div>
  </div>

  <div class="banner">
    MONTHLY SUMMARY OF CHECKS ISSUED — ${monthLabel}
  </div>

  <table>
    <thead>
      <tr>
        <th>NO.</th>
        <th>DATE</th>
        <th>CHECK NO.</th>
        <th>DV NO.</th>
        <th>FUND</th>
        <th>PAYEE</th>
        <th>PARTICULARS / PURPOSE</th>
        <th>AMOUNT OF CHECK</th>
        <th>STATUS</th>
        <th>REMARKS</th>
      </tr>
    </thead>
    <tbody>
      ${tableRowsHtml}
    </tbody>
    <tfoot>
      <tr class="total-bar">
        <td colspan="7" style="border: 1px solid #000; padding: 6px; text-align: right;">GRAND TOTAL (excluding cancelled)</td>
        <td style="border: 1px solid #000; padding: 6px; text-align: right;">${formatNumber(grandTotal)}</td>
        <td colspan="2" style="border: 1px solid #000;"></td>
      </tr>
    </tfoot>
  </table>

  <table style="width: 320px;">
    <thead>
      <tr>
        <th>FUND</th>
        <th>NO. OF CHECKS</th>
        <th>TOTAL AMOUNT</th>
      </tr>
    </thead>
    <tbody>
      ${breakdownRowsHtml}
    </tbody>
  </table>

  <div class="signatories">
    <div class="sig-block">
      <div style="text-align: left; margin-bottom: 30px;">Prepared by:</div>
      <div class="sig-line">${activeSettings.disbursingOfficer}</div>
      <div>${activeSettings.disbursingOfficerTitle}</div>
    </div>
    <div class="sig-block">
      <div style="text-align: left; margin-bottom: 30px;">Certified Correct:</div>
      <div class="sig-line">${activeSettings.schoolHead}</div>
      <div>${activeSettings.schoolHeadTitle}</div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Monthly_Report_${selectedMonth}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 print:space-y-0">
      {/* Sub-Tab Navigation: Checks Summary vs Bank Reconciliation (Appendix 81) */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/80 shadow-xs p-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('summary')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-bold transition cursor-pointer ${
              subTab === 'summary'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
            <span>Summary of Checks Issued</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('bank-recon')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-bold transition cursor-pointer ${
              subTab === 'bank-recon'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Landmark className="w-4 h-4 text-emerald-600" />
            <span>Bank Reconciliation (Appendix 81)</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
              GAM
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('registry')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs md:text-sm font-bold transition cursor-pointer ${
              subTab === 'registry'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-4 h-4 text-purple-600" />
            <span>Check Disbursement Registry</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-purple-100 text-purple-800">
              CDR
            </span>
          </button>
        </div>
      </div>

      {subTab === 'registry' ? (
        <CheckDisbursementRegistry
          checks={activeChecks}
          fundings={activeFundings}
          settings={activeSettings}
          selectedMonth={selectedMonth}
          onMonthChange={setSelectedMonth}
        />
      ) : subTab === 'bank-recon' ? (
        <Appendix81Reconciliation
          checks={activeChecks}
          fundings={activeFundings}
          balances={activeBalances}
          settings={activeSettings}
          selectedMonth={selectedMonth}
          onMonthChange={setSelectedMonth}
          userRole={userRole}
        />
      ) : (
        <>
          {/* Top Controls Card */}
          <div className="no-print bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-slate-800 flex items-center gap-1.5">
                  <span>📅</span> Monthly Checks Summary
                </span>
              </div>

              {/* School Selector for Division-level users (strictly registered school users) */}
              {isDivisionUser && (
                <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                  <label className="text-xs font-bold text-[#5B0B0E] flex items-center gap-1">
                    <Landmark className="w-3.5 h-3.5 text-[#7B1113]" />
                    <span>School:</span>
                  </label>
                  <select
                    value={activeSchoolProfile?.user.id || ''}
                    onChange={(e) => setSelectedSchoolUserId(e.target.value)}
                    className="px-3 py-1.5 text-xs md:text-sm rounded-lg border-2 border-amber-400 bg-amber-50/70 text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs max-w-[300px]"
                  >
                    {registeredSchoolProfiles.length === 0 ? (
                      <option value="">No Registered School Users</option>
                    ) : (
                      registeredSchoolProfiles.map(({ user, settings: scSettings }) => (
                        <option key={user.id} value={user.id}>
                          {scSettings.schoolName || `${user.fullName} (@${user.username})`}
                          {scSettings.schoolId ? ` (${scSettings.schoolId})` : ''}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                <label className="text-xs font-bold text-slate-600">Month:</label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-3 py-1.5 text-xs md:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium"
                />
              </div>

              <div>
                <select
                  value={fundFilter}
                  onChange={(e) => setFundFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs md:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium"
                >
                  <option value="ALL">All Funds</option>
                  <option value="MOOE">MOOE (All Levels)</option>
                  <option value="MOOE-ES">MOOE — ES (Elementary)</option>
                  <option value="MOOE-JHS">MOOE — JHS (Junior High)</option>
                  <option value="MOOE-SHS">MOOE — SHS (Senior High)</option>
                  <option value="SIIF">SIIF</option>
                  <option value="SBFP">SBFP</option>
                  <option value="SBFP-OPEX">SBFP-OPEX</option>
                </select>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-xs transition cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-xs transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
              <button
                onClick={handleExportHTML}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-xs transition cursor-pointer"
              >
                <FileCode className="w-3.5 h-3.5" />
                <span>HTML</span>
              </button>
            </div>
          </div>

          {/* Division Audit Notice */}
          {isDivisionUser && (
            <div className="no-print bg-amber-50 border border-amber-200/90 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-100 text-amber-900 shrink-0">
                  <ShieldCheck className="w-4 h-4 text-amber-800" />
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-950 flex items-center gap-2">
                    <span>Division Audit Mode: Viewing Summary of Checks Issued</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-amber-200 text-amber-900">
                      {userRole === 'admin' ? 'System Administrator' : 'Division Monitor'}
                    </span>
                  </div>
                  <div className="text-[11px] text-amber-800 font-medium">
                    School: <strong className="text-amber-950 uppercase">{activeSettings.schoolName}</strong> (School ID: {activeSettings.schoolId} · {activeSettings.district})
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-bold text-amber-900 bg-white px-2.5 py-1 rounded-lg border border-amber-300 shrink-0 shadow-2xs">
                {monthChecks.length} checks issued
              </span>
            </div>
          )}

          {/* Printable Official Document */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 md:p-10 print-page overflow-x-auto">
            <div className="min-w-[760px] mx-auto text-slate-900 font-sans">
              {/* Official DepEd Header */}
              <div className="text-center space-y-0.5 mb-5 relative">
                {activeSettings.logoUrl && (
                  <img
                    src={activeSettings.logoUrl}
                    alt={activeSettings.schoolName || 'School Logo'}
                    className="w-14 h-14 object-contain mx-auto mb-1"
                  />
                )}
                <p className="text-xs font-bold tracking-widest text-slate-700 uppercase">
                  Republic of the Philippines
                </p>
                <p className="text-sm font-extrabold tracking-wider text-slate-800 uppercase">
                  Department of Education
                </p>
                <div className="py-1">
                  <span className="inline-block border border-slate-800 px-4 py-0.5 text-xs font-bold text-slate-900">
                    {activeSettings.region}
                  </span>
                </div>
                <p className="text-xs font-bold text-slate-700">{activeSettings.division}</p>
                <p className="text-xs font-medium text-slate-600">{activeSettings.district || '—'}</p>
              </div>

              {/* School & ID Row */}
              <div className="flex justify-between items-end border-b-2 border-slate-800 pb-1.5 mb-4 text-xs font-bold">
                <div>
                  <span className="text-slate-600 font-normal">School: </span>
                  <span className="uppercase text-slate-900 font-bold">{activeSettings.schoolName || 'SCHOOL PROFILE NOT SET'}</span>
                </div>
                <div>
                  <span className="text-slate-600 font-normal">School ID: </span>
                  <span className="text-slate-900 font-bold">{activeSettings.schoolId || '—'}</span>
                </div>
              </div>

          {/* Document Title Banner */}
          <div className="bg-[#5B0B0E] text-white text-center py-2 px-4 rounded-xs font-bold text-xs md:text-sm tracking-wider uppercase mb-3 shadow-xs">
            Monthly Summary of Checks Issued — {monthLabel}
          </div>

          {/* Checks Table */}
          <table className="w-full text-left border-collapse text-[11px] border border-slate-400 mb-4">
            <thead>
              <tr className="bg-[#5B0B0E] text-white font-bold text-[10px] tracking-wider uppercase">
                <th className="border border-slate-400 p-1.5 text-center w-8">NO.</th>
                <th className="border border-slate-400 p-1.5 text-center">DATE</th>
                <th className="border border-slate-400 p-1.5 text-center">CHECK NO.</th>
                <th className="border border-slate-400 p-1.5 text-center">DV NO.</th>
                <th className="border border-slate-400 p-1.5 text-center">FUND</th>
                <th className="border border-slate-400 p-1.5">PAYEE</th>
                <th className="border border-slate-400 p-1.5">PARTICULARS / PURPOSE</th>
                <th className="border border-slate-400 p-1.5 text-right">AMOUNT OF CHECK</th>
                <th className="border border-slate-400 p-1.5 text-center">STATUS</th>
                <th className="border border-slate-400 p-1.5">REMARKS</th>
              </tr>
            </thead>
            <tbody>
              {monthChecks.length === 0 ? (
                <tr>
                  <td colSpan={10} className="border border-slate-400 p-6 text-center text-slate-400 italic">
                    No checks issued for {monthLabel}.
                  </td>
                </tr>
              ) : (
                monthChecks.map((c, index) => {
                  const isCancelled = c.status === 'Cancelled';
                  return (
                    <tr
                      key={c.id}
                      className={isCancelled ? 'line-through text-slate-400 bg-slate-50' : 'text-slate-900'}
                    >
                      <td className="border border-slate-300 p-1.5 text-center font-medium">
                        {index + 1}
                      </td>
                      <td className="border border-slate-300 p-1.5 text-center whitespace-nowrap">
                        {formatReportDate(c.checkDate)}
                      </td>
                      <td className="border border-slate-300 p-1.5 text-center font-mono">
                        {c.checkNo}
                      </td>
                      <td className="border border-slate-300 p-1.5 text-center font-medium whitespace-nowrap">
                        {c.dvNo}
                      </td>
                      <td className="border border-slate-300 p-1.5 text-center font-bold whitespace-nowrap">
                        {c.fund}{c.fund === 'MOOE' && c.mooeCategory ? ` (${c.mooeCategory})` : ''}
                      </td>
                      <td className="border border-slate-300 p-1.5 font-medium">
                        {c.payee}
                      </td>
                      <td className="border border-slate-300 p-1.5 text-slate-700">
                        {c.particulars}
                      </td>
                      <td className="border border-slate-300 p-1.5 text-right font-bold whitespace-nowrap">
                        {formatNumber(c.amount)}
                      </td>
                      <td className="border border-slate-300 p-1.5 text-center font-medium">
                        {c.status}
                      </td>
                      <td className="border border-slate-300 p-1.5 text-slate-600">
                        {c.remarks || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#5B0B0E] text-white font-bold text-xs">
                <td colSpan={7} className="border border-slate-400 p-2 text-right uppercase tracking-wider">
                  Grand Total (excluding cancelled)
                </td>
                <td className="border border-slate-400 p-2 text-right whitespace-nowrap font-extrabold text-sm">
                  {formatNumber(grandTotal)}
                </td>
                <td colSpan={2} className="border border-slate-400 p-2"></td>
              </tr>
            </tfoot>
          </table>

          {/* Fund Breakdown Mini-Table */}
          <div className="w-72 mt-4">
            <table className="w-full text-left border-collapse text-[11px] border border-slate-400">
              <thead>
                <tr className="bg-[#5B0B0E] text-white font-bold text-[10px] tracking-wider uppercase">
                  <th className="border border-slate-400 p-1.5">FUND</th>
                  <th className="border border-slate-400 p-1.5 text-center">NO. OF CHECKS</th>
                  <th className="border border-slate-400 p-1.5 text-right">TOTAL AMOUNT</th>
                </tr>
              </thead>
              <tbody>
                {fundBreakdown.map((fb) => (
                  <tr key={fb.fund} className="text-slate-900">
                    <td className="border border-slate-300 p-1.5 font-bold">{fb.fund}</td>
                    <td className="border border-slate-300 p-1.5 text-center">{fb.count}</td>
                    <td className="border border-slate-300 p-1.5 text-right font-bold">
                      {formatNumber(fb.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Signatories */}
          <div className="mt-12 grid grid-cols-2 gap-12 text-xs">
            <div>
              <p className="text-slate-600 mb-8">Prepared by:</p>
              <div className="border-b border-slate-900 pb-1 font-bold uppercase text-slate-900 text-center">
                {activeSettings.disbursingOfficer}
              </div>
              <p className="text-[11px] text-slate-600 text-center mt-1">
                {activeSettings.disbursingOfficerTitle}
              </p>
            </div>

            <div>
              <p className="text-slate-600 mb-8">Certified Correct:</p>
              <div className="border-b border-slate-900 pb-1 font-bold uppercase text-slate-900 text-center">
                {activeSettings.schoolHead}
              </div>
              <p className="text-[11px] text-slate-600 text-center mt-1">
                {activeSettings.schoolHeadTitle}
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  )}
</div>
  );
};
