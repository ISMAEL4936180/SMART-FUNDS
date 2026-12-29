import React, { useState } from 'react';
import { Check, SchoolSettings, ArchiveRecord, UserRole } from '../types';
import { formatNumber, formatReportDate, getQuarterMonths, getQuarterLabel } from '../utils/formatters';
import { Printer, Download, FileCode, Archive } from 'lucide-react';

interface QuarterlyReportProps {
  checks: Check[];
  settings: SchoolSettings;
  userRole?: UserRole;
  onArchiveQuarter: (record: ArchiveRecord) => void;
  showToast: (message: string, type: 'error' | 'success' | 'warning') => void;
}

export const QuarterlyReport: React.FC<QuarterlyReportProps> = ({
  checks,
  settings,
  userRole = 'user',
  onArchiveQuarter,
  showToast,
}) => {
  const isDivisionAuditor = userRole === 'admin' || userRole === 'monitor';
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedQuarter, setSelectedQuarter] = useState<1 | 2 | 3 | 4>(4);
  const [fundFilter, setFundFilter] = useState<string>('ALL');

  const quarterMonths = getQuarterMonths(selectedQuarter);
  const quarterTag = `Q${selectedQuarter} ${selectedYear}`;

  // Filter checks for this year & quarter (active or archived)
  const quarterChecks = checks
    .filter((c) => {
      if (!c.checkDate) return false;
      const [y, m] = c.checkDate.split('-').map((v) => parseInt(v, 10));
      return y === selectedYear && quarterMonths.includes(m);
    })
    .filter((c) => fundFilter === 'ALL' || c.fund === fundFilter)
    .sort((a, b) => a.checkDate.localeCompare(b.checkDate) || a.dvNo.localeCompare(b.dvNo));

  const nonCancelledChecks = quarterChecks.filter((c) => c.status !== 'Cancelled');
  const grandTotal = nonCancelledChecks.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

  // Fund breakdown
  const fundsList = ['MOOE', 'SIIF', 'SBFP', 'SBFP-OPEX'];
  const fundBreakdown = fundsList
    .map((fundCode) => {
      const fChecks = nonCancelledChecks.filter((c) => c.fund === fundCode);
      const count = fChecks.length;
      const total = fChecks.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
      return { fund: fundCode, count, total };
    })
    .filter((item) => (fundFilter === 'ALL' ? item.count > 0 : item.fund === fundFilter));

  // Check if this quarter has unarchived checks
  const unarchivedChecks = quarterChecks.filter((c) => !c.isArchived);

  // Archive Handler
  const handleArchive = () => {
    if (isDivisionAuditor) {
      showToast('Division Auditors cannot archive or modify financial records', 'error');
      return;
    }

    if (unarchivedChecks.length === 0) {
      showToast(`No active checks to archive for ${quarterTag}`, 'warning');
      return;
    }

    const todayStr = new Intl.DateTimeFormat('en-US', {
      month: 'numeric',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date());

    const record: ArchiveRecord = {
      id: `arch-q${selectedQuarter}-${selectedYear}-${Date.now()}`,
      quarter: quarterTag,
      year: selectedYear,
      quarterNum: selectedQuarter,
      checkCount: nonCancelledChecks.length,
      totalAmount: grandTotal,
      archivedDate: todayStr,
      checkIds: quarterChecks.map((c) => c.id),
    };

    onArchiveQuarter(record);
    showToast(`Archived ${quarterTag} (${unarchivedChecks.length} checks)`, 'success');
  };

  const handlePrint = () => {
    window.print();
  };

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

    const rows = quarterChecks.map((c, index) => [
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
      `"${settings.region}"`,
      `"${settings.division}"`,
      `"${settings.district}"`,
      `"School: ${settings.schoolName}", "School ID: ${settings.schoolId}"`,
      `"QUARTERLY SUMMARY OF CHECKS ISSUED - ${quarterTag}"`,
      '',
      headers.join(','),
      ...rows.map((r) => r.join(',')),
      '',
      `"GRAND TOTAL (excluding cancelled)",,,,,,,${grandTotal.toFixed(2)}`,
      '',
      '"FUND","NO. OF CHECKS","TOTAL AMOUNT"',
      ...fundBreakdown.map((fb) => `"${fb.fund}",${fb.count},${fb.total.toFixed(2)}`),
      '',
      `"Prepared by: ${settings.disbursingOfficer} (${settings.disbursingOfficerTitle})"`,
      `"Certified Correct: ${settings.schoolHead} (${settings.schoolHeadTitle})"`,
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Quarterly_Report_${quarterTag.replace(/\s+/g, '_')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportHTML = () => {
    const tableRowsHtml = quarterChecks
      .map(
        (c, idx) => `
        <tr ${c.status === 'Cancelled' ? 'style="text-decoration: line-through; color: #888;"' : ''}>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${idx + 1}</td>
          <td style="border: 1px solid #000; padding: 4px 6px;">${formatReportDate(c.checkDate)}</td>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${c.checkNo}</td>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${c.dvNo}</td>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: center;">${c.fund}</td>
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
  <title>Quarterly Summary of Checks - ${quarterTag}</title>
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
    <div><span class="region-box">${settings.region}</span></div>
    <div>${settings.division}</div>
    <div>${settings.district}</div>
  </div>

  <div class="meta-row">
    <div>School: ${settings.schoolName}</div>
    <div>School ID: ${settings.schoolId}</div>
  </div>

  <div class="banner">
    QUARTERLY SUMMARY OF CHECKS ISSUED — ${quarterTag}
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
      <div class="sig-line">${settings.disbursingOfficer}</div>
      <div>${settings.disbursingOfficerTitle}</div>
    </div>
    <div class="sig-block">
      <div style="text-align: left; margin-bottom: 30px;">Certified Correct:</div>
      <div class="sig-line">${settings.schoolHead}</div>
      <div>${settings.schoolHeadTitle}</div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Quarterly_Report_${quarterTag.replace(/\s+/g, '_')}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Card */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-base font-bold text-slate-800 flex items-center gap-1.5">
            <span>📅</span> Quarterly Report
          </span>

          <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
            <label className="text-xs font-bold text-slate-600">Year:</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
              className="px-3 py-1.5 text-xs md:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium"
            >
              <option value={2025}>2025</option>
              <option value={2026}>2026</option>
              <option value={2027}>2027</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-slate-600">Quarter:</label>
            <select
              value={selectedQuarter}
              onChange={(e) => setSelectedQuarter(parseInt(e.target.value, 10) as 1 | 2 | 3 | 4)}
              className="px-3 py-1.5 text-xs md:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium"
            >
              <option value={1}>{getQuarterLabel(1)}</option>
              <option value={2}>{getQuarterLabel(2)}</option>
              <option value={3}>{getQuarterLabel(3)}</option>
              <option value={4}>{getQuarterLabel(4)}</option>
            </select>
          </div>

          <div>
            <select
              value={fundFilter}
              onChange={(e) => setFundFilter(e.target.value)}
              className="px-3 py-1.5 text-xs md:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium"
            >
              <option value="ALL">All Funds</option>
              <option value="MOOE">MOOE</option>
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
          {!isDivisionAuditor && (
            <button
              onClick={handleArchive}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#c0392b] hover:bg-[#a93226] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Archive</span>
            </button>
          )}
        </div>
      </div>

      {/* Printable Official Document */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 md:p-10 print-page overflow-x-auto">
        <div className="min-w-[760px] mx-auto text-slate-900 font-sans">
          {/* Header */}
          <div className="text-center space-y-0.5 mb-5">
            {settings.logoUrl && (
              <img
                src={settings.logoUrl}
                alt={settings.schoolName || 'School Logo'}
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
                {settings.region}
              </span>
            </div>
            <p className="text-xs font-bold text-slate-700">{settings.division}</p>
            <p className="text-xs font-medium text-slate-600">{settings.district || '—'}</p>
          </div>

          {/* School & ID Row */}
          <div className="flex justify-between items-end border-b-2 border-slate-800 pb-1.5 mb-4 text-xs font-bold">
            <div>
              <span className="text-slate-600 font-normal">School: </span>
              <span className="uppercase text-slate-900 font-bold">{settings.schoolName || 'SCHOOL PROFILE NOT SET'}</span>
            </div>
            <div>
              <span className="text-slate-600 font-normal">School ID: </span>
              <span className="text-slate-900 font-bold">{settings.schoolId || '—'}</span>
            </div>
          </div>

          {/* Document Title Banner */}
          <div className="bg-[#5B0B0E] text-white text-center py-2 px-4 rounded-xs font-bold text-xs md:text-sm tracking-wider uppercase mb-3 shadow-xs">
            Quarterly Summary of Checks Issued — {quarterTag}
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
              {quarterChecks.length === 0 ? (
                <tr>
                  <td colSpan={10} className="border border-slate-400 p-6 text-center text-slate-400 italic">
                    No checks issued for {quarterTag}.
                  </td>
                </tr>
              ) : (
                quarterChecks.map((c, index) => {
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
                      <td className="border border-slate-300 p-1.5 text-center font-bold">
                        {c.fund}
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
                {settings.disbursingOfficer}
              </div>
              <p className="text-[11px] text-slate-600 text-center mt-1">
                {settings.disbursingOfficerTitle}
              </p>
            </div>

            <div>
              <p className="text-slate-600 mb-8">Certified Correct:</p>
              <div className="border-b border-slate-900 pb-1 font-bold uppercase text-slate-900 text-center">
                {settings.schoolHead}
              </div>
              <p className="text-[11px] text-slate-600 text-center mt-1">
                {settings.schoolHeadTitle}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
