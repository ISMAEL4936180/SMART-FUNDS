import React, { useState, useMemo } from 'react';
import { Check, Funding, SchoolSettings, FundCode } from '../types';
import {
  formatNumber,
  formatReportDate,
  getMonthLabel,
  getMonthEndDate,
  amountToWords,
} from '../utils/formatters';
import { Printer, Download, FileCode, CheckCircle2 } from 'lucide-react';

interface CheckDisbursementRegistryProps {
  checks: Check[];
  fundings: Funding[];
  settings: SchoolSettings;
  selectedMonth: string;
  onMonthChange: (month: string) => void;
}

interface RegistryItem {
  id: string;
  date: string;
  checkNo: string;
  dateReleased: string;
  payee: string;
  natureOfPayment: string;
  allotmentReceived: number;
  disbursement: number;
  balance: number;
  isCancelled?: boolean;
  type: 'allotment' | 'disbursement' | 'forwarded';
}

export const CheckDisbursementRegistry: React.FC<CheckDisbursementRegistryProps> = ({
  checks,
  fundings,
  settings,
  selectedMonth,
  onMonthChange,
}) => {
  const [selectedFund, setSelectedFund] = useState<FundCode | 'ALL'>('MOOE');

  const monthLabel = useMemo(() => getMonthLabel(selectedMonth), [selectedMonth]);
  const monthEndDateStr = useMemo(() => getMonthEndDate(selectedMonth), [selectedMonth]);

  // Compute Beginning/Forwarded Balance from prior months
  const beginningBalance = useMemo(() => {
    // Allotments received before selectedMonth
    const priorAllotments = fundings
      .filter((f) => {
        if (selectedFund !== 'ALL' && f.fund !== selectedFund) return false;
        const m = f.dateReceived?.slice(0, 7);
        return m ? m < selectedMonth : false;
      })
      .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);

    // Checks disbursed before selectedMonth
    const priorDisbursements = checks
      .filter((c) => {
        if (selectedFund !== 'ALL' && c.fund !== selectedFund) return false;
        if (c.status === 'Cancelled') return false;
        const m = c.checkDate?.slice(0, 7);
        return m ? m < selectedMonth : false;
      })
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

    return Math.max(0, priorAllotments - priorDisbursements);
  }, [fundings, checks, selectedMonth, selectedFund]);

  // Build sorted chronological entries for the selected month
  const registryItems = useMemo(() => {
    const rawItems: Array<{
      date: string;
      order: number;
      item: Omit<RegistryItem, 'balance'>;
    }> = [];

    // Allotments received during this month
    fundings
      .filter((f) => {
        if (selectedFund !== 'ALL' && f.fund !== selectedFund) return false;
        const m = f.dateReceived?.slice(0, 7);
        return m === selectedMonth;
      })
      .forEach((f) => {
        rawItems.push({
          date: f.dateReceived,
          order: 1, // Allotments first on same date
          item: {
            id: f.id,
            date: f.dateReceived,
            checkNo: f.reference || '—',
            dateReleased: f.dateReceived,
            payee: 'DepEd / DBM National Treasury',
            natureOfPayment: `Allotment Received (${f.fund}${f.fund === 'MOOE' && f.mooeCategory ? ` - ${f.mooeCategory}` : ''})`,
            allotmentReceived: Number(f.amount) || 0,
            disbursement: 0,
            type: 'allotment',
          },
        });
      });

    // Checks issued during this month
    checks
      .filter((c) => {
        if (selectedFund !== 'ALL' && c.fund !== selectedFund) return false;
        const m = c.checkDate?.slice(0, 7);
        return m === selectedMonth;
      })
      .forEach((c) => {
        const isCancelled = c.status === 'Cancelled';
        const subCatSuffix = c.fund === 'MOOE' && c.mooeCategory ? ` [${c.mooeCategory}]` : '';
        rawItems.push({
          date: c.checkDate,
          order: 2,
          item: {
            id: c.id,
            date: c.checkDate,
            checkNo: c.checkNo,
            dateReleased: c.clearedDate || c.checkDate,
            payee: c.payee,
            natureOfPayment: isCancelled
              ? `CANCELLED: ${c.particulars}${subCatSuffix}${c.remarks ? ` (${c.remarks})` : ''}`
              : `${c.particulars}${subCatSuffix}`,
            allotmentReceived: 0,
            disbursement: isCancelled ? 0 : Number(c.amount) || 0,
            isCancelled,
            type: 'disbursement',
          },
        });
      });

    // Sort chronologically by date, then allotments before checks
    rawItems.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);

    // Compute running balance
    let currentBalance = beginningBalance;
    const finalItems: RegistryItem[] = [];

    // Add Balance Forwarded row if there was a beginning balance or to start the month
    if (beginningBalance > 0) {
      finalItems.push({
        id: 'forwarded-bal',
        date: `${selectedMonth}-01`,
        checkNo: '—',
        dateReleased: '—',
        payee: 'BALANCE FORWARDED',
        natureOfPayment: 'Beginning Balance from prior period',
        allotmentReceived: 0,
        disbursement: 0,
        balance: beginningBalance,
        type: 'forwarded',
      });
    }

    rawItems.forEach(({ item }) => {
      currentBalance = currentBalance + item.allotmentReceived - item.disbursement;
      finalItems.push({
        ...item,
        balance: currentBalance,
      });
    });

    return finalItems;
  }, [fundings, checks, selectedMonth, selectedFund, beginningBalance]);

  // Grand totals for current month
  const totalAllotmentReceived = useMemo(() => {
    return registryItems.reduce((sum, item) => sum + item.allotmentReceived, 0);
  }, [registryItems]);

  const totalDisbursement = useMemo(() => {
    return registryItems.reduce((sum, item) => sum + item.disbursement, 0);
  }, [registryItems]);

  const endingBalance = useMemo(() => {
    if (registryItems.length > 0) {
      return registryItems[registryItems.length - 1].balance;
    }
    return beginningBalance;
  }, [registryItems, beginningBalance]);

  const balanceInWords = useMemo(() => amountToWords(endingBalance), [endingBalance]);

  // Print handler
  const handlePrint = () => {
    window.print();
  };

  // CSV Export
  const handleExportCSV = () => {
    const csvRows = [
      `"CHECK DISBURSEMENT RECORD"`,
      `"${settings.division}"`,
      `"${settings.schoolName}"`,
      `"${settings.district}"`,
      '',
      `"NAME OF SCHOOL HEAD","Position of School Head","School"`,
      `"${settings.schoolHead}","${settings.schoolHeadTitle}","${settings.schoolName} (${settings.schoolId})"`,
      `"Accountable Officer","Position","Station"`,
      '',
      `"Month: ${monthLabel}"`,
      `"Fund: ${selectedFund}"`,
      '',
      '"Date","Check No.","Date Released","Name of Payee","Nature of Payment","Allotment Received","Disbursement / Checks Issued","Balance"',
      ...registryItems.map((r) => [
        `"${formatReportDate(r.date)}"`,
        `"${r.checkNo}"`,
        `"${r.dateReleased ? formatReportDate(r.dateReleased) : '—'}"`,
        `"${r.payee.replace(/"/g, '""')}"`,
        `"${r.natureOfPayment.replace(/"/g, '""')}"`,
        r.allotmentReceived > 0 ? r.allotmentReceived.toFixed(2) : '—',
        r.disbursement > 0 ? r.disbursement.toFixed(2) : r.isCancelled ? 'CANCELLED (0.00)' : '—',
        r.balance.toFixed(2),
      ].join(',')),
      '',
      `"GRAND TOTAL",,,,,"${totalAllotmentReceived.toFixed(2)}","${totalDisbursement.toFixed(2)}","${endingBalance.toFixed(2)}"`,
      '',
      '"CERTIFICATION"',
      `"I HEREBY CERTIFY on my official oath that all cash depository transaction had by me as the designated school head of ${settings.schoolName} to date showing the balance of ${balanceInWords} (PHP ${formatNumber(endingBalance)}) had been completely and correctly recorded in this cashbook."`,
      '',
      `"NAME OF SCHOOL HEAD: ${settings.schoolHead}"`,
      `"Position of School Head: ${settings.schoolHeadTitle}"`,
      `"Date: ${monthEndDateStr}"`,
    ];

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Check_Disbursement_Record_${selectedFund}_${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // HTML Export
  const handleExportHTML = () => {
    const tableRows = registryItems
      .map(
        (r) => `
        <tr ${r.isCancelled ? 'style="color: #888; text-decoration: line-through;"' : ''}>
          <td style="border: 1px solid #000; padding: 4px; text-align: center;">${formatReportDate(r.date)}</td>
          <td style="border: 1px solid #000; padding: 4px; text-align: center; font-family: monospace;">${r.checkNo}</td>
          <td style="border: 1px solid #000; padding: 4px; text-align: center;">${r.dateReleased ? formatReportDate(r.dateReleased) : '—'}</td>
          <td style="border: 1px solid #000; padding: 4px 6px;">${r.payee}</td>
          <td style="border: 1px solid #000; padding: 4px 6px;">${r.natureOfPayment}</td>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: right; font-family: monospace;">${r.allotmentReceived > 0 ? formatNumber(r.allotmentReceived) : '—'}</td>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: right; font-family: monospace;">${r.disbursement > 0 ? formatNumber(r.disbursement) : r.isCancelled ? 'CANCELLED' : '—'}</td>
          <td style="border: 1px solid #000; padding: 4px 6px; text-align: right; font-family: monospace; font-weight: bold;">${formatNumber(r.balance)}</td>
        </tr>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Check Disbursement Record - ${settings.schoolName} - ${monthLabel}</title>
  <style>
    body { font-family: "Times New Roman", Times, serif, Arial; margin: 30px; font-size: 11px; color: #000; }
    .header { text-align: center; margin-bottom: 12px; }
    .header h2 { font-size: 14px; font-weight: bold; margin: 2px 0; text-transform: uppercase; }
    .header p { font-size: 11px; margin: 1px 0; }
    .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    .meta-table td { border: 1.5px solid #000; padding: 6px 10px; width: 33.33%; text-align: center; }
    .meta-top { font-weight: bold; font-size: 11px; text-transform: uppercase; margin-bottom: 2px; }
    .meta-bottom { font-size: 10px; color: #333; }
    table.data-table { width: 100%; border-collapse: collapse; margin-bottom: 15px; font-size: 10.5px; }
    table.data-table th { border: 1px solid #000; padding: 4px; text-align: center; font-weight: bold; background: #fafafa; }
    table.data-table td { border: 1px solid #000; padding: 4px; }
    .grand-total { font-weight: bold; }
    .certification-box { margin-top: 25px; padding: 10px 0; font-size: 11px; text-align: justify; line-height: 1.5; }
    .cert-heading { text-align: center; font-weight: bold; margin-bottom: 8px; font-size: 11px; text-transform: uppercase; }
    .sig-block { margin-top: 35px; width: 280px; margin-left: auto; text-align: center; }
    .sig-name { font-weight: bold; border-bottom: 1px solid #000; padding-bottom: 2px; text-transform: uppercase; }
    .sig-pos { font-size: 10.5px; margin-top: 2px; }
    .sig-date { font-size: 10px; color: #444; margin-top: 2px; }
  </style>
</head>
<body>
  <div class="header">
    <h2>CHECK DISBURSEMENT RECORD</h2>
    <p>${settings.division}</p>
    <p>${settings.schoolName}</p>
    <p>${settings.district}</p>
  </div>

  <table class="meta-table">
    <tr>
      <td>
        <div class="meta-top">${settings.schoolHead}</div>
        <div class="meta-bottom">Accountable Officer</div>
      </td>
      <td>
        <div class="meta-top">${settings.schoolHeadTitle}</div>
        <div class="meta-bottom">Position</div>
      </td>
      <td>
        <div class="meta-top">${settings.schoolName}</div>
        <div class="meta-bottom">Station</div>
      </td>
    </tr>
  </table>

  <table class="data-table">
    <thead>
      <tr>
        <th rowspan="2" style="width: 10%;">Date</th>
        <th colspan="2" style="width: 18%;">Check</th>
        <th rowspan="2" style="width: 18%;">Name of Payee</th>
        <th rowspan="2" style="width: 20%;">Nature of Payment</th>
        <th rowspan="2" style="width: 11%;">Allotment<br/>Received</th>
        <th rowspan="2" style="width: 12%;">Disbursement/<br/>Checks Issued</th>
        <th rowspan="2" style="width: 11%;">Balance</th>
      </tr>
      <tr>
        <th style="width: 9%;">No.</th>
        <th style="width: 9%;">Date Released</th>
      </tr>
    </thead>
    <tbody>
      ${tableRows || '<tr><td colspan="8" style="text-align: center; padding: 15px;">No transactions recorded for this period.</td></tr>'}
      <tr class="grand-total">
        <td colspan="5" style="border: 1px solid #000; padding: 6px; text-align: left;">GRAND TOTAL</td>
        <td style="border: 1px solid #000; padding: 6px; text-align: right; font-family: monospace;">${totalAllotmentReceived > 0 ? formatNumber(totalAllotmentReceived) : '—'}</td>
        <td style="border: 1px solid #000; padding: 6px; text-align: right; font-family: monospace;">${totalDisbursement > 0 ? formatNumber(totalDisbursement) : '—'}</td>
        <td style="border: 1px solid #000; padding: 6px; text-align: right; font-family: monospace; border-bottom: 3px double #000;">${formatNumber(endingBalance)}</td>
      </tr>
    </tbody>
  </table>

  <div class="certification-box">
    <div class="cert-heading">CERTIFICATION</div>
    <p>
      I HEREBY CERTIFY on my official oath that all cash depository transaction had by me as the designated school head of <strong>${settings.schoolName}</strong> to date showing the balance of <strong>${balanceInWords} (PHP ${formatNumber(endingBalance)})</strong> had been completely and correctly recorded in this cashbook.
    </p>

    <div class="sig-block">
      <div class="sig-name">${settings.schoolHead}</div>
      <div class="sig-pos">${settings.schoolHeadTitle}</div>
      <div class="sig-date">Date: ${monthEndDateStr}</div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Check_Disbursement_Record_${selectedFund}_${selectedMonth}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 md:p-5 flex flex-wrap items-center justify-between gap-4">
        {/* Left: Fund and Month Selectors */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold text-slate-800">Fund:</span>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              {(['MOOE', 'SIIF', 'SBFP', 'SBFP-OPEX', 'ALL'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setSelectedFund(f as FundCode | 'ALL')}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                    selectedFund === f
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f === 'ALL' ? 'All Funds' : f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 pl-3 border-l border-slate-200">
            <label className="text-xs font-bold text-slate-600">Month:</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              className="px-3 py-1.5 text-xs md:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium"
            />
          </div>

          <div className="flex items-center gap-1.5 pl-3 border-l border-slate-200">
            <span className="text-xs text-slate-500">Ending Balance:</span>
            <span className="text-xs font-bold font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
              ₱{formatNumber(endingBalance)}
            </span>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center flex-wrap gap-2">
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

      {/* Official Check Disbursement Record Printable Page */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 md:p-10 print-page overflow-x-auto">
        <div className="min-w-[820px] mx-auto text-slate-900 font-serif">
          {/* Header centered matching PDF format */}
          <div className="text-center mb-5 font-serif space-y-0.5">
            <h2 className="text-base md:text-lg font-bold tracking-wider uppercase text-slate-900">
              CHECK DISBURSEMENT RECORD
            </h2>
            <p className="text-xs md:text-sm text-slate-800 font-medium">{settings.division}</p>
            <p className="text-xs md:text-sm text-slate-800 font-bold">{settings.schoolName}</p>
            <p className="text-xs text-slate-700">{settings.district}</p>
          </div>

          {/* 3-Column Meta Box matching PDF */}
          <table className="w-full border-collapse border-2 border-slate-900 mb-4 text-xs font-serif">
            <tbody>
              <tr>
                <td className="border-2 border-slate-900 p-2.5 text-center w-1/3">
                  <div className="font-bold text-xs uppercase text-slate-900">
                    {settings.schoolHead}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">Accountable Officer</div>
                </td>
                <td className="border-2 border-slate-900 p-2.5 text-center w-1/3">
                  <div className="font-bold text-xs text-slate-900">{settings.schoolHeadTitle}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">Position</div>
                </td>
                <td className="border-2 border-slate-900 p-2.5 text-center w-1/3">
                  <div className="font-bold text-xs text-slate-900">
                    {settings.schoolName}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">Station</div>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Main Registry Table matching PDF layout */}
          <table className="w-full text-left border-collapse text-[11px] border-2 border-slate-900 font-sans mb-4">
            <thead>
              <tr className="bg-slate-50 text-slate-900 font-bold text-center border-b-2 border-slate-900">
                <th
                  rowSpan={2}
                  className="border border-slate-600 p-2 w-[10%] align-middle text-center"
                >
                  Date
                </th>
                <th colSpan={2} className="border border-slate-600 p-1.5 text-center">
                  Check
                </th>
                <th
                  rowSpan={2}
                  className="border border-slate-600 p-2 w-[18%] align-middle text-left"
                >
                  Name of Payee
                </th>
                <th
                  rowSpan={2}
                  className="border border-slate-600 p-2 w-[22%] align-middle text-left"
                >
                  Nature of Payment
                </th>
                <th
                  rowSpan={2}
                  className="border border-slate-600 p-2 w-[12%] align-middle text-right"
                >
                  Allotment<br />Received
                </th>
                <th
                  rowSpan={2}
                  className="border border-slate-600 p-2 w-[13%] align-middle text-right"
                >
                  Disbursement/<br />Checks Issued
                </th>
                <th
                  rowSpan={2}
                  className="border border-slate-600 p-2 w-[12%] align-middle text-right"
                >
                  Balance
                </th>
              </tr>
              <tr className="bg-slate-50 text-slate-900 font-bold text-[10px] uppercase">
                <th className="border border-slate-600 p-1 text-center w-[7%]">No.</th>
                <th className="border border-slate-600 p-1 text-center w-[8%]">Date Released</th>
              </tr>
            </thead>
            <tbody>
              {registryItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="border border-slate-400 p-6 text-center text-slate-400 italic">
                    No transactions recorded for {monthLabel}
                    {selectedFund !== 'ALL' ? ` (${selectedFund})` : ''}.
                  </td>
                </tr>
              ) : (
                registryItems.map((item) => (
                  <tr
                    key={item.id}
                    className={`${
                      item.type === 'forwarded'
                        ? 'bg-slate-50/70 font-semibold text-slate-700'
                        : item.isCancelled
                        ? 'line-through text-slate-400 bg-slate-50/40'
                        : 'text-slate-900 hover:bg-slate-50/50'
                    }`}
                  >
                    <td className="border border-slate-400 p-1.5 text-center whitespace-nowrap">
                      {formatReportDate(item.date)}
                    </td>
                    <td className="border border-slate-400 p-1.5 text-center font-mono font-medium">
                      {item.checkNo}
                    </td>
                    <td className="border border-slate-400 p-1.5 text-center whitespace-nowrap">
                      {item.dateReleased ? formatReportDate(item.dateReleased) : '—'}
                    </td>
                    <td className="border border-slate-400 p-1.5 font-medium">{item.payee}</td>
                    <td className="border border-slate-400 p-1.5 text-slate-700">
                      {item.natureOfPayment}
                    </td>
                    <td className="border border-slate-400 p-1.5 text-right font-mono font-medium whitespace-nowrap">
                      {item.allotmentReceived > 0 ? formatNumber(item.allotmentReceived) : '—'}
                    </td>
                    <td className="border border-slate-400 p-1.5 text-right font-mono font-medium whitespace-nowrap">
                      {item.disbursement > 0
                        ? formatNumber(item.disbursement)
                        : item.isCancelled
                        ? 'CANCELLED'
                        : '—'}
                    </td>
                    <td className="border border-slate-400 p-1.5 text-right font-mono font-bold whitespace-nowrap text-slate-900">
                      {formatNumber(item.balance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold text-xs text-slate-900 border-t-2 border-slate-900">
                <td
                  colSpan={5}
                  className="border border-slate-600 p-2 text-left uppercase tracking-wider"
                >
                  GRAND TOTAL
                </td>
                <td className="border border-slate-600 p-2 text-right font-mono font-extrabold whitespace-nowrap">
                  {totalAllotmentReceived > 0 ? formatNumber(totalAllotmentReceived) : '—'}
                </td>
                <td className="border border-slate-600 p-2 text-right font-mono font-extrabold whitespace-nowrap">
                  {totalDisbursement > 0 ? formatNumber(totalDisbursement) : '—'}
                </td>
                <td className="border border-slate-600 p-2 text-right font-mono font-extrabold whitespace-nowrap underline decoration-double decoration-2">
                  {formatNumber(endingBalance)}
                </td>
              </tr>
            </tfoot>
          </table>

          {/* Official DepEd Certification Box matching PDF */}
          <div className="mt-8 border-t border-slate-300 pt-5 font-serif text-slate-900">
            <h3 className="text-center font-bold text-xs uppercase tracking-wider mb-3">
              CERTIFICATION
            </h3>
            <p className="text-xs md:text-[12.5px] leading-relaxed text-justify px-2">
              I HEREBY CERTIFY on my official oath that all cash depository transaction had by me as
              the designated school head of{' '}
              <span className="font-bold uppercase underline">{settings.schoolName}</span> to date
              showing the balance of{' '}
              <span className="font-bold underline italic">{balanceInWords}</span> (
              <span className="font-bold font-mono">PHP {formatNumber(endingBalance)}</span>) had
              been completely and correctly recorded in this cashbook.
            </p>

            {/* School Head Signatory on the bottom right matching PDF */}
            <div className="mt-12 flex justify-end">
              <div className="w-80 text-center font-serif">
                <div className="border-b-2 border-slate-900 pb-1 font-bold text-xs md:text-sm uppercase text-slate-900">
                  {settings.schoolHead}
                </div>
                <div className="text-xs text-slate-700 mt-1">{settings.schoolHeadTitle}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Date: {monthEndDateStr}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
