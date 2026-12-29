import React, { useState, useEffect, useMemo } from 'react';
import {
  Check,
  Funding,
  SchoolSettings,
  FundCode,
  FundBalanceSummary,
  BankReconciliationRecord,
  UserRole,
} from '../types';
import {
  formatNumber,
  formatReportDate,
  getMonthLabel,
  getMonthEndDate,
  formatAccountingAmount,
} from '../utils/formatters';
import { loadBankReconciliation, saveBankReconciliation } from '../utils/storage';
import {
  Printer,
  Download,
  FileCode,
  Edit3,
  CheckCircle2,
  AlertCircle,
  Save,
  X,
  Layers,
  FileText,
  Undo2,
  ShieldCheck,
} from 'lucide-react';

interface Appendix81Props {
  checks: Check[];
  fundings: Funding[];
  balances: Record<string, FundBalanceSummary>;
  settings: SchoolSettings;
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  userRole?: UserRole;
}

export type ReconFundType = 'MOOE' | 'SIIF' | 'SBFP' | 'SBFP-OPEX' | 'All Funds';

const DEFAULT_BANK_ACCOUNTS: Record<string, { bank: string; accountNo: string; fundCluster: string }> = {
  MOOE: {
    bank: 'Land Bank of the Philippines - Catbalogan Branch',
    accountNo: '0142-1088-25',
    fundCluster: '01 - Regular Agency Fund',
  },
  SIIF: {
    bank: 'Land Bank of the Philippines - Catbalogan Branch',
    accountNo: '0142-1088-33',
    fundCluster: '07 - Trust Receipts',
  },
  SBFP: {
    bank: 'Land Bank of the Philippines - Catbalogan Branch',
    accountNo: '0142-1088-41',
    fundCluster: '01 - Regular Agency Fund',
  },
  'SBFP-OPEX': {
    bank: 'Land Bank of the Philippines - Catbalogan Branch',
    accountNo: '0142-1088-58',
    fundCluster: '01 - Regular Agency Fund',
  },
  'All Funds': {
    bank: 'Land Bank of the Philippines - Catbalogan Branch',
    accountNo: 'Consolidated Accounts (0142-1088-25 / 33 / 41 / 58)',
    fundCluster: '',
  },
};

export const Appendix81Reconciliation: React.FC<Appendix81Props> = ({
  checks,
  fundings,
  balances,
  settings,
  selectedMonth,
  onMonthChange,
  userRole = 'user',
}) => {
  const isDivisionAuditor = userRole === 'admin' || userRole === 'monitor';
  const [selectedFund, setSelectedFund] = useState<ReconFundType>('MOOE');
  const [isEditingAdjustments, setIsEditingAdjustments] = useState(false);
  const [activePageView, setActivePageView] = useState<'all' | 'statement' | 'schedules'>('all');
  const [history, setHistory] = useState<BankReconciliationRecord[]>([]);

  // Month-end date string
  const monthEndDateStr = useMemo(() => getMonthEndDate(selectedMonth), [selectedMonth]);
  const monthLabel = useMemo(() => getMonthLabel(selectedMonth), [selectedMonth]);

  // Load existing saved reconciliation record or defaults
  const [reconState, setReconState] = useState<BankReconciliationRecord>(() => {
    const saved = loadBankReconciliation(selectedMonth, selectedFund);
    const defaults = DEFAULT_BANK_ACCOUNTS[selectedFund] || DEFAULT_BANK_ACCOUNTS['MOOE'];
    return {
      month: selectedMonth,
      fund: selectedFund,
      fundCluster: saved.fundCluster ?? defaults.fundCluster,
      bankName: saved.bankName || defaults.bank,
      bankAccountNo: saved.bankAccountNo || defaults.accountNo,
      asOfDate: saved.asOfDate || monthEndDateStr,
      unadjustedBankBalance: saved.unadjustedBankBalance,
      depositInTransit: saved.depositInTransit ?? 0,
      bankErrorsUnderstating: saved.bankErrorsUnderstating ?? 0,
      bankErrorsOverstating: saved.bankErrorsOverstating ?? 0,
      unrecordedDepositInterest: saved.unrecordedDepositInterest ?? 0,
      bookErrorsUnderstating: saved.bookErrorsUnderstating ?? 0,
      returnedCheckDeposits: saved.returnedCheckDeposits ?? 0,
      bookErrorsOverstating: saved.bookErrorsOverstating ?? 0,
      bankCharges: saved.bankCharges ?? 0,
      depositInTransitScheduleRef: saved.depositInTransitScheduleRef ?? '',
      cancelledChecksScheduleRef: saved.cancelledChecksScheduleRef ?? 'See Schedule 2',
      returnedChecksScheduleRef: saved.returnedChecksScheduleRef ?? '',
    };
  });

  // Reload when month or fund changes
  useEffect(() => {
    setHistory([]);
    const saved = loadBankReconciliation(selectedMonth, selectedFund);
    const defaults = DEFAULT_BANK_ACCOUNTS[selectedFund] || DEFAULT_BANK_ACCOUNTS['MOOE'];
    setReconState({
      month: selectedMonth,
      fund: selectedFund,
      fundCluster: saved.fundCluster ?? defaults.fundCluster,
      bankName: saved.bankName || defaults.bank,
      bankAccountNo: saved.bankAccountNo || defaults.accountNo,
      asOfDate: saved.asOfDate || monthEndDateStr,
      unadjustedBankBalance: saved.unadjustedBankBalance,
      depositInTransit: saved.depositInTransit ?? 0,
      bankErrorsUnderstating: saved.bankErrorsUnderstating ?? 0,
      bankErrorsOverstating: saved.bankErrorsOverstating ?? 0,
      unrecordedDepositInterest: saved.unrecordedDepositInterest ?? 0,
      bookErrorsUnderstating: saved.bookErrorsUnderstating ?? 0,
      returnedCheckDeposits: saved.returnedCheckDeposits ?? 0,
      bookErrorsOverstating: saved.bookErrorsOverstating ?? 0,
      bankCharges: saved.bankCharges ?? 0,
      depositInTransitScheduleRef: saved.depositInTransitScheduleRef ?? '',
      cancelledChecksScheduleRef: saved.cancelledChecksScheduleRef ?? 'See Schedule 2',
      returnedChecksScheduleRef: saved.returnedChecksScheduleRef ?? '',
    });
  }, [selectedMonth, selectedFund, monthEndDateStr]);

  // Outstanding checks: checks issued on or before month-end that were NOT cleared by month end
  const outstandingChecks = useMemo(() => {
    return checks
      .filter((c) => {
        if (selectedFund !== 'All Funds' && c.fund !== selectedFund) return false;
        if (c.status === 'Cancelled') return false;
        const checkMonth = c.checkDate?.slice(0, 7);
        if (!checkMonth || checkMonth > selectedMonth) return false;
        if (c.status === 'Issued') return true;
        if (c.status === 'Cleared' && c.clearedDate) {
          const clearedMonth = c.clearedDate.slice(0, 7);
          return clearedMonth > selectedMonth;
        }
        return false;
      })
      .sort((a, b) => a.checkDate.localeCompare(b.checkDate) || a.checkNo.localeCompare(b.checkNo));
  }, [checks, selectedFund, selectedMonth]);

  const totalOutstandingChecks = useMemo(() => {
    return outstandingChecks.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  }, [outstandingChecks]);

  // Cancelled checks in this month
  const cancelledChecks = useMemo(() => {
    return checks
      .filter((c) => {
        if (selectedFund !== 'All Funds' && c.fund !== selectedFund) return false;
        if (c.status !== 'Cancelled') return false;
        const checkMonth = c.checkDate?.slice(0, 7);
        return checkMonth === selectedMonth;
      })
      .sort((a, b) => a.checkDate.localeCompare(b.checkDate) || a.checkNo.localeCompare(b.checkNo));
  }, [checks, selectedFund, selectedMonth]);

  const totalCancelledChecks = useMemo(() => {
    return cancelledChecks.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
  }, [cancelledChecks]);

  // Agency (Book) Unadjusted Balance:
  // Calculated from funding received minus disbursements up to this month
  const calculatedBookBalance = useMemo(() => {
    const received = fundings
      .filter(
        (f) =>
          (selectedFund === 'All Funds' || f.fund === selectedFund) &&
          (f.dateReceived ? f.dateReceived.slice(0, 7) <= selectedMonth : true)
      )
      .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);

    const disbursed = checks
      .filter(
        (c) =>
          (selectedFund === 'All Funds' || c.fund === selectedFund) &&
          c.status !== 'Cancelled' &&
          c.checkDate.slice(0, 7) <= selectedMonth
      )
      .reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

    return Math.max(0, received - disbursed);
  }, [fundings, checks, selectedFund, selectedMonth]);

  // Agency Book Reconciling Items
  const totalBookAdditions = useMemo(() => {
    return (
      (reconState.unrecordedDepositInterest || 0) +
      totalCancelledChecks +
      (reconState.bookErrorsUnderstating || 0)
    );
  }, [reconState.unrecordedDepositInterest, totalCancelledChecks, reconState.bookErrorsUnderstating]);

  const totalBookDeductions = useMemo(() => {
    return (
      (reconState.returnedCheckDeposits || 0) +
      (reconState.bookErrorsOverstating || 0) +
      (reconState.bankCharges || 0)
    );
  }, [reconState.returnedCheckDeposits, reconState.bookErrorsOverstating, reconState.bankCharges]);

  const adjustedAgencyBalance = useMemo(() => {
    return calculatedBookBalance + totalBookAdditions - totalBookDeductions;
  }, [calculatedBookBalance, totalBookAdditions, totalBookDeductions]);

  // Bank Reconciling Items
  const totalBankAdditions = useMemo(() => {
    return (reconState.depositInTransit || 0) + (reconState.bankErrorsUnderstating || 0);
  }, [reconState.depositInTransit, reconState.bankErrorsUnderstating]);

  const totalBankDeductions = useMemo(() => {
    return totalOutstandingChecks + (reconState.bankErrorsOverstating || 0);
  }, [totalOutstandingChecks, reconState.bankErrorsOverstating]);

  // Effective unadjusted bank statement balance
  const effectiveUnadjustedBankBalance = useMemo(() => {
    if (reconState.unadjustedBankBalance !== undefined && !isNaN(reconState.unadjustedBankBalance)) {
      return reconState.unadjustedBankBalance;
    }
    // Auto-calculate to reconcile
    return adjustedAgencyBalance - totalBankAdditions + totalBankDeductions;
  }, [reconState.unadjustedBankBalance, adjustedAgencyBalance, totalBankAdditions, totalBankDeductions]);

  const adjustedBankBalance = useMemo(() => {
    return effectiveUnadjustedBankBalance + totalBankAdditions - totalBankDeductions;
  }, [effectiveUnadjustedBankBalance, totalBankAdditions, totalBankDeductions]);

  const difference = useMemo(() => {
    return Math.abs(adjustedAgencyBalance - adjustedBankBalance);
  }, [adjustedAgencyBalance, adjustedBankBalance]);

  const isReconciled = difference < 0.01;


  // Save changes from editing modal/drawer
  const handleSaveAdjustments = (updated: BankReconciliationRecord) => {
    if (isDivisionAuditor) return;
    setHistory((prev) => [...prev, reconState]);
    setReconState(updated);
    saveBankReconciliation(updated);
    setIsEditingAdjustments(false);
  };

  // Undo last action/adjustment
  const handleUndo = () => {
    if (isDivisionAuditor) return;
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, prev.length - 1));
    setReconState(previous);
    saveBankReconciliation(previous);
  };

  // Print Handler
  const handlePrint = () => {
    window.print();
  };

  // CSV Export for Appendix 81
  const handleExportCSV = () => {
    const lines = [
      `"Appendix 81"`,
      `"${settings.schoolName}"`,
      `"Cash in Bank - Local Currency, Current Account"`,
      `"Monthly Reconciliation Statement"`,
      `"As of ${monthEndDateStr}"`,
      `"Fund Cluster: ${reconState.fundCluster}"`,
      `"Fund Source: ${selectedFund}"`,
      `"Bank: ${reconState.bankName} - ${reconState.bankAccountNo}"`,
      '',
      '"Particulars","Agency","Bank","Explanatory Comment"',
      `"Unadjusted Balances",${calculatedBookBalance.toFixed(2)},${effectiveUnadjustedBankBalance.toFixed(2)},""`,
      `"Add/Deduct: Bank Reconcilng Items","","",""`,
      `"1. Unrecorded Deposit/Deposit in transit","",${(reconState.depositInTransit || 0).toFixed(2)},"${reconState.depositInTransitScheduleRef || 'See Schedule ___'}"`,
      `"2. Errors which understates the bank balance","",${(reconState.bankErrorsUnderstating || 0).toFixed(2)},""`,
      `"3. Outstanding Checks","",-${totalOutstandingChecks.toFixed(2)},"See Schedule 1"`,
      `"4. Errors which overstates the bank balance","",-${(reconState.bankErrorsOverstating || 0).toFixed(2)},""`,
      `"Add/Deduct: Agency Book Reconcilng Items","","",""`,
      `"1. Unrecorded Deposit",${(reconState.unrecordedDepositInterest || 0).toFixed(2)},"","*Interest Income"`,
      `"2. Cancelled Checks",${totalCancelledChecks.toFixed(2)},"","See Schedule 2"`,
      `"3. Errors which understates the book balance",${(reconState.bookErrorsUnderstating || 0).toFixed(2)},"",""`,
      `"4. Returned Check deposits",-${(reconState.returnedCheckDeposits || 0).toFixed(2)},"","${reconState.returnedChecksScheduleRef || 'See Schedule ___'}"`,
      `"5. Errors which overstates the book balance",-${(reconState.bookErrorsOverstating || 0).toFixed(2)},"",""`,
      `"6. Bank Charges",-${(reconState.bankCharges || 0).toFixed(2)},"",""`,
      `"Adjusted Balances",${adjustedAgencyBalance.toFixed(2)},${adjustedBankBalance.toFixed(2)},"${isReconciled ? 'Reconciled' : 'Difference: ' + difference.toFixed(2)}"`,
      '',
      `"Prepared by: ${settings.disbursingOfficer} (${settings.disbursingOfficerTitle})"`,
      `"Certified Correct: ${settings.schoolHead} (${settings.schoolHeadTitle})"`,
      '',
      '========================================================================',
      `"SUPPORTING SCHEDULES (SEPARATE PAGE) - As of ${monthEndDateStr}"`,
      '========================================================================',
      '',
      `"Schedule 1: Schedule of Outstanding Checks (As of ${monthEndDateStr})"`,
      '"NO.","CHECK DATE","CHECK NO.","DV NO.","FUND","PAYEE","PARTICULARS","AMOUNT"',
      ...outstandingChecks.map((c, i) =>
        [
          i + 1,
          `"${formatReportDate(c.checkDate)}"`,
          `"${c.checkNo}"`,
          `"${c.dvNo}"`,
          `"${c.fund}"`,
          `"${c.payee.replace(/"/g, '""')}"`,
          `"${c.particulars.replace(/"/g, '""')}"`,
          c.amount.toFixed(2),
        ].join(',')
      ),
      `"TOTAL OUTSTANDING CHECKS",,,,,,,${totalOutstandingChecks.toFixed(2)}`,
      '',
      `"Schedule 2: Schedule of Cancelled Checks (For ${monthLabel})"`,
      '"NO.","CHECK DATE","CHECK NO.","DV NO.","FUND","PAYEE","PARTICULARS","AMOUNT","REMARKS"',
      ...cancelledChecks.map((c, i) =>
        [
          i + 1,
          `"${formatReportDate(c.checkDate)}"`,
          `"${c.checkNo}"`,
          `"${c.dvNo}"`,
          `"${c.fund}"`,
          `"${c.payee.replace(/"/g, '""')}"`,
          `"${c.particulars.replace(/"/g, '""')}"`,
          c.amount.toFixed(2),
          `"${(c.remarks || '').replace(/"/g, '""')}"`,
        ].join(',')
      ),
      `"TOTAL CANCELLED CHECKS",,,,,,,${totalCancelledChecks.toFixed(2)}`,
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Appendix_81_${selectedFund.replace(/\s+/g, '_')}_${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // HTML Export with explicit page break between Statement and Schedules
  const handleExportHTML = () => {
    const outstandingRows = outstandingChecks
      .map(
        (c, idx) => `
        <tr>
          <td style="border: 1px solid #000; padding: 4px; text-align: center;">${idx + 1}</td>
          <td style="border: 1px solid #000; padding: 4px; text-align: center;">${formatReportDate(c.checkDate)}</td>
          <td style="border: 1px solid #000; padding: 4px; text-align: center; font-family: monospace;">${c.checkNo}</td>
          <td style="border: 1px solid #000; padding: 4px; text-align: center; font-family: monospace;">${c.dvNo}</td>
          <td style="border: 1px solid #000; padding: 4px; text-align: center; font-weight: bold;">${c.fund}</td>
          <td style="border: 1px solid #000; padding: 4px;">${c.payee}</td>
          <td style="border: 1px solid #000; padding: 4px;">${c.particulars}</td>
          <td style="border: 1px solid #000; padding: 4px; text-align: right; font-family: monospace;">${formatNumber(c.amount)}</td>
        </tr>`
      )
      .join('');

    const cancelledRows = cancelledChecks
      .map(
        (c, idx) => `
        <tr>
          <td style="border: 1px solid #000; padding: 4px; text-align: center;">${idx + 1}</td>
          <td style="border: 1px solid #000; padding: 4px; text-align: center;">${formatReportDate(c.checkDate)}</td>
          <td style="border: 1px solid #000; padding: 4px; text-align: center; font-family: monospace;">${c.checkNo}</td>
          <td style="border: 1px solid #000; padding: 4px; text-align: center; font-family: monospace;">${c.dvNo}</td>
          <td style="border: 1px solid #000; padding: 4px; text-align: center; font-weight: bold;">${c.fund}</td>
          <td style="border: 1px solid #000; padding: 4px;">${c.payee}</td>
          <td style="border: 1px solid #000; padding: 4px;">${c.particulars}</td>
          <td style="border: 1px solid #000; padding: 4px; text-align: right; font-family: monospace;">${formatNumber(c.amount)}</td>
          <td style="border: 1px solid #000; padding: 4px;">${c.remarks || '-'}</td>
        </tr>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Appendix 81 - ${selectedFund} - ${monthLabel}</title>
  <style>
    @page { size: auto; margin: 12mm; }
    body { font-family: "Times New Roman", Times, serif, Arial; margin: 30px; font-size: 11px; color: #000; }
    .page-container { min-height: 980px; position: relative; margin-bottom: 40px; }
    .page-break { page-break-before: always; break-before: page; margin-top: 30px; padding-top: 20px; }
    @media print {
      body { margin: 0; }
      .page-container { min-height: auto; margin-bottom: 0; }
      .page-break { page-break-before: always; break-before: page; margin-top: 0; padding-top: 0; }
    }
    .appendix-tag { text-align: right; font-weight: bold; font-size: 11px; font-style: italic; margin-bottom: 5px; }
    .header { text-align: center; margin-bottom: 12px; }
    .header h2 { font-size: 13.5px; font-weight: bold; margin: 2px 0; text-transform: uppercase; }
    .header h3 { font-size: 12px; font-weight: bold; margin: 2px 0; }
    .header p { font-size: 11px; margin: 2px 0; }
    .fund-cluster-line { margin: 12px 0 10px 0; font-size: 11px; font-weight: bold; text-align: right; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 11px; }
    th { border: 1.5px solid #000; padding: 5px; background: #f8f8f8; text-align: center; font-weight: bold; }
    td { border: 1px solid #000; padding: 4px 6px; }
    .bold-row { font-weight: bold; }
    .italic-subhead { font-style: italic; font-weight: bold; background: #fdfdfd; }
    .text-right { text-align: right; }
    .text-center { text-align: center; }
    .double-underline { border-bottom: 3px double #000 !important; font-weight: bold; }
    .signatories { display: flex; justify-content: space-between; margin-top: 45px; }
    .sig-col { width: 290px; text-align: left; }
    .sig-name { font-weight: bold; text-decoration: underline; text-transform: uppercase; margin-top: 25px; }
    .sig-pos { font-size: 10.5px; margin-top: 2px; }
    .sig-date { border-top: 1px solid #000; margin-top: 20px; padding-top: 2px; font-size: 10px; width: 160px; }
    .page-footer { text-align: center; font-size: 11px; margin-top: 40px; font-style: italic; }
  </style>
</head>
<body>
  <!-- PAGE 1: APPENDIX 81 MONTHLY RECONCILIATION STATEMENT -->
  <div class="page-container">
    <div class="appendix-tag">Appendix 81</div>

    <div class="header">
      <h2>${settings.schoolName}</h2>
      <h3>Cash in Bank - Local Currency, Current Account</h3>
      <h3>Monthly Reconciliation Statement</h3>
      <p>As of <u>${monthEndDateStr}</u></p>
    </div>

    <div class="fund-cluster-line">
      Fund Cluster: <u>${reconState.fundCluster}</u> &nbsp;|&nbsp; Fund Source: <u>${selectedFund}</u>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width: 44%;">Particulars</th>
          <th style="width: 18%;">Agency</th>
          <th style="width: 18%;">Bank</th>
          <th style="width: 20%;">Explanatory Comment</th>
        </tr>
      </thead>
      <tbody>
        <tr class="bold-row">
          <td>Unadjusted Balances</td>
          <td class="text-right">₱ ${formatNumber(calculatedBookBalance)}</td>
          <td class="text-right">₱ ${formatNumber(effectiveUnadjustedBankBalance)}</td>
          <td class="text-center">-</td>
        </tr>
        <tr class="italic-subhead">
          <td colspan="4">Add/Deduct: Bank Reconcilng Items</td>
        </tr>
        <tr>
          <td style="padding-left: 15px;">1. Unrecorded Deposit/Deposit in transit</td>
          <td class="text-right">-</td>
          <td class="text-right">${formatAccountingAmount(reconState.depositInTransit)}</td>
          <td class="text-center">${reconState.depositInTransitScheduleRef || 'See Schedule ___'}</td>
        </tr>
        <tr>
          <td style="padding-left: 15px;">2. Errors which understates the bank balance</td>
          <td class="text-right">-</td>
          <td class="text-right">${formatAccountingAmount(reconState.bankErrorsUnderstating)}</td>
          <td class="text-center">-</td>
        </tr>
        <tr>
          <td style="padding-left: 15px;">3. Outstanding Checks</td>
          <td class="text-right">-</td>
          <td class="text-right">${formatAccountingAmount(totalOutstandingChecks, true)}</td>
          <td class="text-center">See Schedule 1</td>
        </tr>
        <tr>
          <td style="padding-left: 15px;">4. Errors which overstates the bank balance</td>
          <td class="text-right">-</td>
          <td class="text-right">${formatAccountingAmount(reconState.bankErrorsOverstating, true)}</td>
          <td class="text-center">-</td>
        </tr>

        <tr class="italic-subhead">
          <td colspan="4">Add/Deduct: Agency Book Reconcilng Items</td>
        </tr>
        <tr>
          <td style="padding-left: 15px;">1. Unrecorded Deposit</td>
          <td class="text-right">${formatAccountingAmount(reconState.unrecordedDepositInterest)}</td>
          <td class="text-right">-</td>
          <td class="text-center">*Interest Income</td>
        </tr>
        <tr>
          <td style="padding-left: 15px;">2. Cancelled Checks</td>
          <td class="text-right">${formatAccountingAmount(totalCancelledChecks)}</td>
          <td class="text-right">-</td>
          <td class="text-center">${totalCancelledChecks > 0 ? 'See Schedule 2' : 'See Schedule ___'}</td>
        </tr>
        <tr>
          <td style="padding-left: 15px; color: #888;">-</td>
          <td class="text-right">-</td>
          <td class="text-right">-</td>
          <td class="text-center">-</td>
        </tr>
        <tr>
          <td style="padding-left: 15px;">3. Errors which understates the book balance</td>
          <td class="text-right">${formatAccountingAmount(reconState.bookErrorsUnderstating)}</td>
          <td class="text-right">-</td>
          <td class="text-center">-</td>
        </tr>
        <tr>
          <td style="padding-left: 15px;">4. Returned Check deposits</td>
          <td class="text-right">${formatAccountingAmount(reconState.returnedCheckDeposits, true)}</td>
          <td class="text-right">-</td>
          <td class="text-center">${reconState.returnedChecksScheduleRef || 'See Schedule ___'}</td>
        </tr>
        <tr>
          <td style="padding-left: 15px; color: #888;">-</td>
          <td class="text-right">-</td>
          <td class="text-right">-</td>
          <td class="text-center">-</td>
        </tr>
        <tr>
          <td style="padding-left: 15px;">5. Errors which overstates the book balance</td>
          <td class="text-right">${formatAccountingAmount(reconState.bookErrorsOverstating, true)}</td>
          <td class="text-right">-</td>
          <td class="text-center">-</td>
        </tr>
        <tr>
          <td style="padding-left: 15px;">6. Bank Charges</td>
          <td class="text-right">${formatAccountingAmount(reconState.bankCharges, true)}</td>
          <td class="text-right">-</td>
          <td class="text-center">-</td>
        </tr>

        <tr class="bold-row" style="background: #fafafa;">
          <td>Adjusted Balances</td>
          <td class="text-right double-underline">₱ ${formatNumber(adjustedAgencyBalance)}</td>
          <td class="text-right double-underline">₱ ${formatNumber(adjustedBankBalance)}</td>
          <td class="text-center">${isReconciled ? '✓ Reconciled' : 'Difference: ' + formatNumber(difference)}</td>
        </tr>
      </tbody>
    </table>

    <div class="signatories">
      <div class="sig-col">
        <div>Prepared by:</div>
        <div class="sig-name">${settings.disbursingOfficer}</div>
        <div class="sig-pos">${settings.disbursingOfficerTitle || 'Position of Disbursing Officer/Senior Bookkeeper'}</div>
        <div class="sig-date">Date: ${monthEndDateStr}</div>
      </div>
      <div class="sig-col" style="text-align: right;">
        <div style="text-align: left; display: inline-block;">
          <div>Certified Correct:</div>
          <div class="sig-name">${settings.schoolHead}</div>
          <div class="sig-pos">${settings.schoolHeadTitle || 'Position of School Head'}</div>
          <div class="sig-date">Date: ${monthEndDateStr}</div>
        </div>
      </div>
    </div>

    <div class="page-footer">Appendix 81 — Page 1 of 2</div>
  </div>

  <!-- PAGE 2: SUPPORTING SCHEDULES (SEPARATE PAGE) -->
  <div class="page-container page-break">
    <div class="appendix-tag">Appendix 81 — Supporting Schedules</div>

    <div class="header">
      <h2>${settings.schoolName}</h2>
      <h3>Cash in Bank - Local Currency, Current Account</h3>
      <h3>Supporting Schedules for Monthly Reconciliation Statement</h3>
      <p>As of <u>${monthEndDateStr}</u> &nbsp;|&nbsp; Fund Source: <u>${selectedFund}</u></p>
    </div>

    <!-- Schedule 1 -->
    <h4 style="margin: 20px 0 6px 0; text-transform: uppercase;">Schedule 1: Schedule of Outstanding Checks (As of ${monthEndDateStr})</h4>
    <table>
      <thead>
        <tr>
          <th style="width: 5%;">NO.</th>
          <th style="width: 12%;">CHECK DATE</th>
          <th style="width: 12%;">CHECK NO.</th>
          <th style="width: 12%;">DV NO.</th>
          <th style="width: 10%;">FUND</th>
          <th style="width: 23%;">PAYEE</th>
          <th style="width: 14%;">PARTICULARS</th>
          <th style="width: 12%;">AMOUNT</th>
        </tr>
      </thead>
      <tbody>
        ${outstandingRows || '<tr><td colspan="8" class="text-center">No outstanding checks as of ' + monthEndDateStr + '.</td></tr>'}
        <tr class="bold-row" style="background: #f8f8f8;">
          <td colspan="7" class="text-right">TOTAL OUTSTANDING CHECKS</td>
          <td class="text-right">₱ ${formatNumber(totalOutstandingChecks)}</td>
        </tr>
      </tbody>
    </table>

    <!-- Schedule 2 -->
    <h4 style="margin: 25px 0 6px 0; text-transform: uppercase;">Schedule 2: Schedule of Cancelled Checks (For ${monthLabel})</h4>
    <table>
      <thead>
        <tr>
          <th style="width: 5%;">NO.</th>
          <th style="width: 12%;">CHECK DATE</th>
          <th style="width: 12%;">CHECK NO.</th>
          <th style="width: 12%;">DV NO.</th>
          <th style="width: 10%;">FUND</th>
          <th style="width: 20%;">PAYEE</th>
          <th style="width: 15%;">PARTICULARS</th>
          <th style="width: 7%;">AMOUNT</th>
          <th style="width: 7%;">REMARKS</th>
        </tr>
      </thead>
      <tbody>
        ${cancelledRows || '<tr><td colspan="9" class="text-center">No cancelled checks for ' + monthLabel + '.</td></tr>'}
        <tr class="bold-row" style="background: #f8f8f8;">
          <td colspan="7" class="text-right">TOTAL CANCELLED CHECKS</td>
          <td class="text-right">₱ ${formatNumber(totalCancelledChecks)}</td>
          <td></td>
        </tr>
      </tbody>
    </table>

    <div class="signatories" style="margin-top: 35px;">
      <div class="sig-col">
        <div>Prepared by:</div>
        <div class="sig-name">${settings.disbursingOfficer}</div>
        <div class="sig-pos">${settings.disbursingOfficerTitle}</div>
      </div>
      <div class="sig-col" style="text-align: right;">
        <div style="text-align: left; display: inline-block;">
          <div>Certified Correct:</div>
          <div class="sig-name">${settings.schoolHead}</div>
          <div class="sig-pos">${settings.schoolHeadTitle}</div>
        </div>
      </div>
    </div>

    <div class="page-footer">Page 2 of 2 (Schedules)</div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Appendix_81_${selectedFund.replace(/\s+/g, '_')}_${selectedMonth}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const fundSources: ReconFundType[] = ['MOOE', 'SIIF', 'SBFP', 'SBFP-OPEX', 'All Funds'];

  return (
    <div className="space-y-6 print:space-y-0">
      {/* Action and Filter Controls Bar */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 md:p-5 flex flex-wrap items-center justify-between gap-4">
        {/* Left: Fund Source and Month Selectors */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs md:text-sm font-bold text-slate-800">Fund Source:</span>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl overflow-x-auto">
              {fundSources.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setSelectedFund(f)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition whitespace-nowrap cursor-pointer ${
                    selectedFund === f
                      ? f === 'All Funds'
                        ? 'bg-blue-700 text-white shadow-xs'
                        : 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f}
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

          {/* Quick Reconciliation Status Badge */}
          <div className="flex items-center gap-1.5 pl-3 border-l border-slate-200">
            {isReconciled ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Reconciled</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Diff: ₱{formatNumber(difference)}</span>
              </span>
            )}
          </div>
        </div>

        {/* Right: Actions and Page View Selectors */}
        <div className="flex items-center flex-wrap gap-2">
          {/* Page Display Selector */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg mr-1 text-xs">
            <button
              onClick={() => setActivePageView('all')}
              className={`px-2 py-1 rounded-md font-semibold transition cursor-pointer ${
                activePageView === 'all'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Show both pages with page break"
            >
              All Pages
            </button>
            <button
              onClick={() => setActivePageView('statement')}
              className={`px-2 py-1 rounded-md font-semibold transition cursor-pointer ${
                activePageView === 'statement'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Show Page 1: Appendix 81 Statement"
            >
              Page 1 (Statement)
            </button>
            <button
              onClick={() => setActivePageView('schedules')}
              className={`px-2 py-1 rounded-md font-semibold transition cursor-pointer ${
                activePageView === 'schedules'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Show Page 2: Separate Schedules"
            >
              Page 2 (Schedules)
            </button>
          </div>

          {isDivisionAuditor ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />
              <span>Audit Mode (Read Only)</span>
            </div>
          ) : (
            <>
              <button
                onClick={() => setIsEditingAdjustments(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-xs transition cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Adjust Figures</span>
              </button>

              {/* Undo Button */}
              <button
                onClick={handleUndo}
                disabled={history.length === 0}
                title={
                  history.length > 0
                    ? `Undo last reconciliation change (${history.length} action${history.length > 1 ? 's' : ''} available)`
                    : 'No recent reconciliation changes to undo'
                }
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shadow-xs transition ${
                  history.length > 0
                    ? 'border-amber-400/80 bg-amber-50 hover:bg-amber-100 text-amber-950 cursor-pointer shadow-xs font-bold'
                    : 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed opacity-60'
                }`}
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
                {history.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-amber-300 text-amber-950">
                    {history.length}
                  </span>
                )}
              </button>
            </>
          )}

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

      {/* ========================================================================= */}
      {/* PAGE 1: APPENDIX 81 MONTHLY RECONCILIATION STATEMENT                       */}
      {/* ========================================================================= */}
      {(activePageView === 'all' || activePageView === 'statement') && (
        <div
          className={`bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 md:p-10 print-page overflow-x-auto print:overflow-visible relative ${
            activePageView === 'all' ? 'print-page-break-after' : ''
          }`}
        >
          <div className="no-print absolute top-3 right-4 px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-500">
            Page 1 of 2: Monthly Reconciliation Statement
          </div>

          <div className="min-w-[800px] print:min-w-0 print:w-full mx-auto text-slate-900 font-serif">
            {/* Top Right Appendix Header matching PDF format */}
            <div className="flex justify-end mb-2">
              <span className="text-sm font-serif italic text-slate-800">
                Appendix 81
              </span>
            </div>

            {/* School and Document Header matching PDF */}
            <div className="text-center mb-6 print:mb-4 font-serif space-y-1">
              <h2 className="text-base md:text-lg font-bold uppercase tracking-wide text-slate-900">
                {settings.schoolName}
              </h2>
              <h3 className="text-xs md:text-sm font-bold text-slate-800">
                Cash in Bank - Local Currency, Current Account
              </h3>
              <h4 className="text-xs md:text-sm font-bold text-slate-800">
                Monthly Reconciliation Statement
              </h4>
              <p className="text-xs text-slate-700 mt-1">
                As of <span className="underline font-medium">{monthEndDateStr}</span>
              </p>
            </div>

            {/* Fund Cluster Line matching PDF */}
            <div className="flex justify-between items-center mb-3 text-xs font-serif font-bold text-slate-900">
              <div>
                <span className="text-slate-600 font-normal">Fund Source: </span>
                <span className="uppercase text-blue-800 font-extrabold">
                  {selectedFund === 'All Funds' ? 'MOOE' : selectedFund}
                </span>
              </div>
              <div>
                <span className="text-slate-700 font-normal">Fund Cluster:</span>
                <span className="inline-block min-w-[180px] border-b border-slate-900 px-1 leading-tight">
                  {reconState.fundCluster || '\u00A0'}
                </span>
              </div>
            </div>

            {/* Appendix 81 4-Column Table matching PDF format */}
            <table className="w-full text-left border-collapse text-xs border-2 border-slate-900 mb-6 print:mb-4 font-serif">
              <thead>
                <tr className="bg-slate-50 text-slate-900 font-bold border-b-2 border-slate-900 text-xs text-center">
                  <th className="border-2 border-slate-900 p-2 w-[45%] text-center">Particulars</th>
                  <th className="border-2 border-slate-900 p-2 w-[18%] text-center">Agency</th>
                  <th className="border-2 border-slate-900 p-2 w-[18%] text-center">Bank</th>
                  <th className="border-2 border-slate-900 p-2 w-[19%] text-center">Explanatory Comment</th>
                </tr>
              </thead>
              <tbody>
                {/* Unadjusted Balances */}
                <tr className="font-bold bg-white">
                  <td className="border border-slate-700 p-2 text-slate-900">Unadjusted Balances</td>
                  <td className="border border-slate-700 p-2 text-right whitespace-nowrap text-slate-900 font-mono">
                    {formatNumber(calculatedBookBalance)}
                  </td>
                  <td className="border border-slate-700 p-2 text-right whitespace-nowrap text-slate-900 font-mono">
                    {formatNumber(effectiveUnadjustedBankBalance)}
                  </td>
                  <td className="border border-slate-700 p-2 text-center text-slate-400 italic text-[11px]">-</td>
                </tr>

                {/* Add/Deduct: Bank Reconcilng Items */}
                <tr className="bg-slate-50/70 font-bold text-slate-900 italic">
                  <td colSpan={4} className="border border-slate-700 p-1.5 text-xs">
                    Add/Deduct: Bank Reconciling Items
                  </td>
                </tr>

                {/* 1. Unrecorded Deposit/Deposit in transit */}
                <tr>
                  <td className="border border-slate-700 p-1.5 pl-5 text-slate-800">
                    1. Unrecorded Deposit/Deposit in transit
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1.5 text-right font-mono text-slate-900">
                    {formatAccountingAmount(reconState.depositInTransit)}
                  </td>
                  <td className="border border-slate-700 p-1.5 text-center text-xs text-slate-700">
                    {reconState.depositInTransitScheduleRef || 'See Schedule ___'}
                  </td>
                </tr>

                {/* 2. Errors which understates the bank balance */}
                <tr>
                  <td className="border border-slate-700 p-1.5 pl-5 text-slate-800">
                    2. Errors which understates the bank balance
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1.5 text-right font-mono text-slate-900">
                    {formatAccountingAmount(reconState.bankErrorsUnderstating)}
                  </td>
                  <td className="border border-slate-700 p-1.5 text-center text-xs text-slate-400">-</td>
                </tr>

                {/* 3. Outstanding Checks */}
                <tr>
                  <td className="border border-slate-700 p-1.5 pl-5 text-slate-800">
                    3. Outstanding Checks
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1.5 text-right font-mono font-medium text-rose-700">
                    {formatAccountingAmount(totalOutstandingChecks, true)}
                  </td>
                  <td className="border border-slate-700 p-1.5 text-center text-xs font-semibold text-blue-700">
                    See Schedule 1
                  </td>
                </tr>

                {/* 4. Errors which overstates the bank balance */}
                <tr>
                  <td className="border border-slate-700 p-1.5 pl-5 text-slate-800">
                    4. Errors which overstates the bank balance
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1.5 text-right font-mono text-rose-700">
                    {formatAccountingAmount(reconState.bankErrorsOverstating, true)}
                  </td>
                  <td className="border border-slate-700 p-1.5 text-center text-xs text-slate-400">-</td>
                </tr>

                {/* Add/Deduct: Agency Book Reconcilng Items */}
                <tr className="bg-slate-50/70 font-bold text-slate-900 italic">
                  <td colSpan={4} className="border border-slate-700 p-1.5 text-xs">
                    Add/Deduct: Agency Book Reconciling Items
                  </td>
                </tr>

                {/* 1. Unrecorded Deposit */}
                <tr>
                  <td className="border border-slate-700 p-1.5 pl-5 text-slate-800">
                    1. Unrecorded Deposit
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right font-mono text-slate-900">
                    {formatAccountingAmount(reconState.unrecordedDepositInterest)}
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1.5 text-center text-xs italic text-slate-700">
                    *Interest Income
                  </td>
                </tr>

                {/* 2. Cancelled Checks */}
                <tr>
                  <td className="border border-slate-700 p-1.5 pl-5 text-slate-800">
                    2. Cancelled Checks
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right font-mono font-medium text-emerald-700">
                    {formatAccountingAmount(totalCancelledChecks)}
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1.5 text-center text-xs font-semibold text-blue-700">
                    {totalCancelledChecks > 0 ? 'See Schedule 2' : 'See Schedule ___'}
                  </td>
                </tr>

                {/* Blank line item matching PDF format */}
                <tr>
                  <td className="border border-slate-700 p-1 pl-5 text-slate-400">-</td>
                  <td className="border border-slate-700 p-1 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1 text-center text-slate-400">-</td>
                </tr>

                {/* 3. Errors which understates the book balance */}
                <tr>
                  <td className="border border-slate-700 p-1.5 pl-5 text-slate-800">
                    3. Errors which understates the book balance
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right font-mono text-slate-900">
                    {formatAccountingAmount(reconState.bookErrorsUnderstating)}
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1.5 text-center text-xs text-slate-400">-</td>
                </tr>

                {/* 4. Returned Check deposits */}
                <tr>
                  <td className="border border-slate-700 p-1.5 pl-5 text-slate-800">
                    4. Returned Check deposits
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right font-mono text-rose-700">
                    {formatAccountingAmount(reconState.returnedCheckDeposits, true)}
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1.5 text-center text-xs text-slate-700">
                    {reconState.returnedChecksScheduleRef || 'See Schedule ___'}
                  </td>
                </tr>

                {/* Blank line item matching PDF format */}
                <tr>
                  <td className="border border-slate-700 p-1 pl-5 text-slate-400">-</td>
                  <td className="border border-slate-700 p-1 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1 text-center text-slate-400">-</td>
                </tr>

                {/* 5. Errors which overstates the book balance */}
                <tr>
                  <td className="border border-slate-700 p-1.5 pl-5 text-slate-800">
                    5. Errors which overstates the book balance
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right font-mono text-rose-700">
                    {formatAccountingAmount(reconState.bookErrorsOverstating, true)}
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1.5 text-center text-xs text-slate-400">-</td>
                </tr>

                {/* 6. Bank Charges */}
                <tr>
                  <td className="border border-slate-700 p-1.5 pl-5 text-slate-800">
                    6. Bank Charges
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right font-mono text-rose-700">
                    {formatAccountingAmount(reconState.bankCharges, true)}
                  </td>
                  <td className="border border-slate-700 p-1.5 text-right text-slate-400">-</td>
                  <td className="border border-slate-700 p-1.5 text-center text-xs text-slate-400">-</td>
                </tr>

                {/* Adjusted Balances */}
                <tr className="bg-slate-50 font-bold border-t-2 border-slate-900 text-xs">
                  <td className="border border-slate-700 p-2 text-slate-900">
                    Adjusted Balances
                  </td>
                  <td className="border border-slate-700 p-2 text-right whitespace-nowrap font-mono text-sm text-slate-900 underline decoration-double decoration-2">
                    {formatNumber(adjustedAgencyBalance)}
                  </td>
                  <td className="border border-slate-700 p-2 text-right whitespace-nowrap font-mono text-sm text-slate-900 underline decoration-double decoration-2">
                    {formatNumber(adjustedBankBalance)}
                  </td>
                  <td className="border border-slate-700 p-2 text-center">
                    {isReconciled ? (
                      <span className="text-emerald-700 font-bold text-xs uppercase tracking-wide">
                        ✓ Reconciled
                      </span>
                    ) : (
                      <span className="text-amber-700 font-bold text-xs">
                        Diff: ₱{formatNumber(difference)}
                      </span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Signatories matching PDF layout */}
            <div className="mt-14 print:mt-8 grid grid-cols-2 gap-16 text-xs font-serif">
              <div>
                <p className="text-slate-700 mb-8 font-serif">Prepared by:</p>
                <div className="border-b border-slate-900 pb-1 font-bold uppercase text-slate-900 text-center">
                  {settings.disbursingOfficer}
                </div>
                <p className="text-xs text-slate-700 text-center mt-1">
                  {settings.disbursingOfficerTitle || 'Position of Disbursing Officer/Senior Bookkeeper'}
                </p>
                <div className="border-t border-slate-400 mt-6 pt-1 text-center text-[11px] text-slate-600 w-44 mx-auto">
                  Date: {monthEndDateStr}
                </div>
              </div>

              <div>
                <p className="text-slate-700 mb-8 font-serif">Certified Correct:</p>
                <div className="border-b border-slate-900 pb-1 font-bold uppercase text-slate-900 text-center">
                  {settings.schoolHead}
                </div>
                <p className="text-xs text-slate-700 text-center mt-1">
                  {settings.schoolHeadTitle || 'Position of School Head'}
                </p>
                <div className="border-t border-slate-400 mt-6 pt-1 text-center text-[11px] text-slate-600 w-44 mx-auto">
                  Date: {monthEndDateStr}
                </div>
              </div>
            </div>

            <div className="text-center text-xs text-slate-500 font-serif italic mt-6">
              Appendix 81 — Page 1 of 2 (Monthly Reconciliation Statement)
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PAGE 2: SUPPORTING SCHEDULES (SEPARATE PAGE)                               */}
      {/* ========================================================================= */}
      {(activePageView === 'all' || activePageView === 'schedules') && (
        <div
          className={`bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 md:p-10 print-page overflow-x-auto print:overflow-visible relative mt-6 print:mt-0 ${
            activePageView === 'all' ? 'print-page-break' : ''
          }`}
        >
          <div className="no-print absolute top-3 right-4 px-2 py-0.5 rounded bg-blue-50 text-[10px] font-bold text-blue-700 border border-blue-200 flex items-center gap-1">
            <Layers className="w-3 h-3" />
            <span>Page 2 of 2: Supporting Schedules (Separate Page)</span>
          </div>

          <div className="min-w-[800px] print:min-w-0 print:w-full mx-auto text-slate-900 font-serif">
            {/* Header for Separate Schedules Page */}
            <div className="flex justify-end mb-2">
              <span className="text-xs font-serif italic text-slate-700 border-b border-slate-400 pb-0.5">
                Appendix 81 — Supporting Schedules
              </span>
            </div>

            <div className="text-center mb-6 font-serif space-y-0.5">
              <h2 className="text-sm md:text-base font-bold uppercase tracking-wide text-slate-900">
                {settings.schoolName}
              </h2>
              <h3 className="text-xs md:text-sm font-bold text-slate-800">
                Cash in Bank - Local Currency, Current Account
              </h3>
              <h4 className="text-xs md:text-sm font-bold text-slate-700 uppercase">
                Supporting Schedules for Monthly Reconciliation Statement
              </h4>
              <p className="text-xs text-slate-600 italic mt-0.5">
                As of <span className="underline font-semibold">{monthEndDateStr}</span> &nbsp;|&nbsp;
                Fund Source: <span className="font-bold uppercase text-blue-700">{selectedFund}</span>
              </p>
            </div>

            {/* Schedule 1: Schedule of Outstanding Checks */}
            <div className="mt-6 mb-8 font-sans">
              <div className="flex justify-between items-center mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 font-serif">
                  Schedule 1: Schedule of Outstanding Checks (As of {monthEndDateStr})
                </h4>
                <span className="text-[11px] text-slate-500 font-medium">
                  {outstandingChecks.length} check{outstandingChecks.length !== 1 ? 's' : ''}
                </span>
              </div>

              <table className="w-full text-left border-collapse text-[11px] border border-slate-500">
                <thead>
                  <tr className="bg-slate-100 text-slate-900 font-bold text-[10px] tracking-wider uppercase border-b border-slate-500">
                    <th className="border border-slate-400 p-1.5 text-center w-8">NO.</th>
                    <th className="border border-slate-400 p-1.5 text-center">CHECK DATE</th>
                    <th className="border border-slate-400 p-1.5 text-center font-mono">CHECK NO.</th>
                    <th className="border border-slate-400 p-1.5 text-center font-mono">DV NO.</th>
                    <th className="border border-slate-400 p-1.5 text-center">FUND</th>
                    <th className="border border-slate-400 p-1.5">PAYEE</th>
                    <th className="border border-slate-400 p-1.5">PARTICULARS</th>
                    <th className="border border-slate-400 p-1.5 text-right">AMOUNT</th>
                  </tr>
                </thead>
                <tbody>
                  {outstandingChecks.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="border border-slate-300 p-4 text-center text-slate-400 italic">
                        No outstanding checks as of {monthEndDateStr}.
                      </td>
                    </tr>
                  ) : (
                    outstandingChecks.map((c, idx) => (
                      <tr key={c.id} className="text-slate-800 hover:bg-slate-50">
                        <td className="border border-slate-300 p-1.5 text-center font-medium">{idx + 1}</td>
                        <td className="border border-slate-300 p-1.5 text-center whitespace-nowrap">
                          {formatReportDate(c.checkDate)}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono font-medium">
                          {c.checkNo}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono">{c.dvNo}</td>
                        <td className="border border-slate-300 p-1.5 text-center font-bold text-blue-700">
                          {c.fund}
                        </td>
                        <td className="border border-slate-300 p-1.5 font-medium">{c.payee}</td>
                        <td className="border border-slate-300 p-1.5 text-slate-600">{c.particulars}</td>
                        <td className="border border-slate-300 p-1.5 text-right font-mono font-bold whitespace-nowrap">
                          {formatNumber(c.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-bold text-xs text-slate-900 border-t-2 border-slate-700">
                    <td colSpan={7} className="border border-slate-400 p-1.5 text-right uppercase tracking-wider font-serif">
                      Total Outstanding Checks (matches Line 3 of Bank Items)
                    </td>
                    <td className="border border-slate-400 p-1.5 text-right font-mono font-extrabold whitespace-nowrap text-sm">
                      ₱ {formatNumber(totalOutstandingChecks)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Schedule 2: Schedule of Cancelled Checks */}
            <div className="mt-8 mb-6 font-sans">
              <div className="flex justify-between items-center mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 font-serif">
                  Schedule 2: Schedule of Cancelled Checks (For the Month of {monthLabel})
                </h4>
                <span className="text-[11px] text-slate-500 font-medium">
                  {cancelledChecks.length} check{cancelledChecks.length !== 1 ? 's' : ''}
                </span>
              </div>

              <table className="w-full text-left border-collapse text-[11px] border border-slate-500">
                <thead>
                  <tr className="bg-slate-100 text-slate-900 font-bold text-[10px] tracking-wider uppercase border-b border-slate-500">
                    <th className="border border-slate-400 p-1.5 text-center w-8">NO.</th>
                    <th className="border border-slate-400 p-1.5 text-center">CHECK DATE</th>
                    <th className="border border-slate-400 p-1.5 text-center font-mono">CHECK NO.</th>
                    <th className="border border-slate-400 p-1.5 text-center font-mono">DV NO.</th>
                    <th className="border border-slate-400 p-1.5 text-center">FUND</th>
                    <th className="border border-slate-400 p-1.5">PAYEE</th>
                    <th className="border border-slate-400 p-1.5">PARTICULARS</th>
                    <th className="border border-slate-400 p-1.5 text-right">AMOUNT</th>
                    <th className="border border-slate-400 p-1.5">REMARKS / REASON</th>
                  </tr>
                </thead>
                <tbody>
                  {cancelledChecks.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="border border-slate-300 p-4 text-center text-slate-400 italic">
                        No cancelled checks in {monthLabel}.
                      </td>
                    </tr>
                  ) : (
                    cancelledChecks.map((c, idx) => (
                      <tr key={c.id} className="text-slate-800 hover:bg-slate-50">
                        <td className="border border-slate-300 p-1.5 text-center font-medium">{idx + 1}</td>
                        <td className="border border-slate-300 p-1.5 text-center whitespace-nowrap">
                          {formatReportDate(c.checkDate)}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono font-medium">
                          {c.checkNo}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-center font-mono">{c.dvNo}</td>
                        <td className="border border-slate-300 p-1.5 text-center font-bold text-blue-700">
                          {c.fund}
                        </td>
                        <td className="border border-slate-300 p-1.5 font-medium">{c.payee}</td>
                        <td className="border border-slate-300 p-1.5 text-slate-600">{c.particulars}</td>
                        <td className="border border-slate-300 p-1.5 text-right font-mono font-bold whitespace-nowrap">
                          {formatNumber(c.amount)}
                        </td>
                        <td className="border border-slate-300 p-1.5 text-slate-500 italic">
                          {c.remarks || 'Cancelled check'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-bold text-xs text-slate-900 border-t-2 border-slate-700">
                    <td colSpan={7} className="border border-slate-400 p-1.5 text-right uppercase tracking-wider font-serif">
                      Total Cancelled Checks (matches Line 2 of Book Items)
                    </td>
                    <td className="border border-slate-400 p-1.5 text-right font-mono font-extrabold whitespace-nowrap text-sm">
                      ₱ {formatNumber(totalCancelledChecks)}
                    </td>
                    <td className="border border-slate-400 p-1.5"></td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Schedule Signatories matching formal accounting appendix */}
            <div className="mt-12 grid grid-cols-2 gap-16 text-xs font-serif">
              <div>
                <p className="text-slate-700 mb-8 font-serif">Prepared by:</p>
                <div className="border-b border-slate-900 pb-1 font-bold uppercase text-slate-900 text-center">
                  {settings.disbursingOfficer}
                </div>
                <p className="text-xs text-slate-700 text-center mt-1">
                  {settings.disbursingOfficerTitle}
                </p>
              </div>

              <div>
                <p className="text-slate-700 mb-8 font-serif">Certified Correct:</p>
                <div className="border-b border-slate-900 pb-1 font-bold uppercase text-slate-900 text-center">
                  {settings.schoolHead}
                </div>
                <p className="text-xs text-slate-700 text-center mt-1">
                  {settings.schoolHeadTitle}
                </p>
              </div>
            </div>

            <div className="text-center text-xs text-slate-500 font-serif italic mt-8">
              Appendix 81 — Page 2 of 2 (Schedules)
            </div>
          </div>
        </div>
      )}

      {/* Figures & Reconciling Items Adjustment Modal */}
      {isEditingAdjustments && (
        <AdjustmentsModal
          record={reconState}
          calculatedBookBalance={calculatedBookBalance}
          effectiveBankBalance={effectiveUnadjustedBankBalance}
          totalOutstanding={totalOutstandingChecks}
          totalCancelled={totalCancelledChecks}
          onSave={handleSaveAdjustments}
          onClose={() => setIsEditingAdjustments(false)}
        />
      )}
    </div>
  );
};

// Modal for customizing Bank Statement Balance and Reconciling Items
interface AdjustmentsModalProps {
  record: BankReconciliationRecord;
  calculatedBookBalance: number;
  effectiveBankBalance: number;
  totalOutstanding: number;
  totalCancelled: number;
  onSave: (record: BankReconciliationRecord) => void;
  onClose: () => void;
}

const AdjustmentsModal: React.FC<AdjustmentsModalProps> = ({
  record,
  calculatedBookBalance,
  effectiveBankBalance,
  totalOutstanding,
  totalCancelled,
  onSave,
  onClose,
}) => {
  const [bankBalanceInput, setBankBalanceInput] = useState<string>(
    record.unadjustedBankBalance !== undefined
      ? record.unadjustedBankBalance.toString()
      : effectiveBankBalance.toFixed(2)
  );
  const [bankName, setBankName] = useState<string>(record.bankName);
  const [accountNo, setAccountNo] = useState<string>(record.bankAccountNo);
  const [fundCluster, setFundCluster] = useState<string>(record.fundCluster);

  // Bank items
  const [depositInTransit, setDepositInTransit] = useState<number>(record.depositInTransit || 0);
  const [bankErrorsUnderstating, setBankErrorsUnderstating] = useState<number>(
    record.bankErrorsUnderstating || 0
  );
  const [bankErrorsOverstating, setBankErrorsOverstating] = useState<number>(
    record.bankErrorsOverstating || 0
  );

  // Book items
  const [unrecordedInterest, setUnrecordedInterest] = useState<number>(
    record.unrecordedDepositInterest || 0
  );
  const [bookErrorsUnderstating, setBookErrorsUnderstating] = useState<number>(
    record.bookErrorsUnderstating || 0
  );
  const [returnedChecks, setReturnedChecks] = useState<number>(record.returnedCheckDeposits || 0);
  const [bookErrorsOverstating, setBookErrorsOverstating] = useState<number>(
    record.bookErrorsOverstating || 0
  );
  const [bankCharges, setBankCharges] = useState<number>(record.bankCharges || 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBank = parseFloat(bankBalanceInput);
    onSave({
      ...record,
      bankName,
      bankAccountNo: accountNo,
      fundCluster,
      unadjustedBankBalance: isNaN(parsedBank) ? undefined : parsedBank,
      depositInTransit,
      bankErrorsUnderstating,
      bankErrorsOverstating,
      unrecordedDepositInterest: unrecordedInterest,
      bookErrorsUnderstating,
      returnedCheckDeposits: returnedChecks,
      bookErrorsOverstating,
      bankCharges,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-xl overflow-hidden my-6">
        <div className="bg-slate-900 text-white p-4 px-6 flex justify-between items-center">
          <div>
            <h3 className="font-bold text-sm">Adjust Reconciliation Figures (Appendix 81)</h3>
            <p className="text-xs text-slate-300">
              {record.fund} — {record.month}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
          {/* Bank & Account Info */}
          <div className="space-y-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">
              Bank Account Details
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-600 font-medium mb-1">Fund Cluster</label>
                <input
                  type="text"
                  value={fundCluster}
                  onChange={(e) => setFundCluster(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Bank Name</label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">Account No.</label>
                <input
                  type="text"
                  value={accountNo}
                  onChange={(e) => setAccountNo(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
            </div>
          </div>

          {/* Unadjusted Bank Balance */}
          <div className="bg-blue-50/70 p-3.5 rounded-xl border border-blue-200">
            <div className="flex justify-between items-center mb-1">
              <label className="font-bold text-blue-950 text-xs">
                Unadjusted Bank Statement Balance (₱)
              </label>
              <span className="text-[11px] text-blue-700">
                Agency Book Balance: ₱{formatNumber(calculatedBookBalance)}
              </span>
            </div>
            <input
              type="number"
              step="0.01"
              value={bankBalanceInput}
              onChange={(e) => setBankBalanceInput(e.target.value)}
              className="w-full px-3 py-2 border border-blue-300 rounded-lg bg-white font-mono font-bold text-sm text-slate-900"
              placeholder="Enter ending balance per bank statement"
              required
            />
            <p className="text-[11px] text-blue-600 mt-1">
              Enter the actual balance shown on your Land Bank / AGDB bank statement as of month-end.
            </p>
          </div>

          {/* Bank Reconciling Items */}
          <div className="space-y-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div className="flex justify-between items-center">
              <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                Bank Reconciling Items
              </h4>
              <span className="text-slate-500 text-[11px]">
                Outstanding checks (auto): ₱{formatNumber(totalOutstanding)}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-600 font-medium mb-1">
                  Deposit in Transit / Unrecorded (Add)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={depositInTransit}
                  onChange={(e) => setDepositInTransit(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">
                  Bank Errors Understating (Add)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={bankErrorsUnderstating}
                  onChange={(e) => setBankErrorsUnderstating(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">
                  Bank Errors Overstating (Deduct)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={bankErrorsOverstating}
                  onChange={(e) => setBankErrorsOverstating(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
            </div>
          </div>

          {/* Agency Book Reconciling Items */}
          <div className="space-y-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div className="flex justify-between items-center">
              <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">
                Agency (Book) Reconciling Items
              </h4>
              <span className="text-slate-500 text-[11px]">
                Cancelled checks (auto): ₱{formatNumber(totalCancelled)}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-600 font-medium mb-1">
                  Interest Income (Add)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={unrecordedInterest}
                  onChange={(e) => setUnrecordedInterest(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">
                  Book Errors Understating (Add)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={bookErrorsUnderstating}
                  onChange={(e) => setBookErrorsUnderstating(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">
                  Bank Charges (Deduct)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={bankCharges}
                  onChange={(e) => setBankCharges(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-slate-600 font-medium mb-1">
                  Returned Check Deposits (Deduct)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={returnedChecks}
                  onChange={(e) => setReturnedChecks(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-1">
                  Book Errors Overstating (Deduct)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={bookErrorsOverstating}
                  onChange={(e) => setBookErrorsOverstating(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                const defaults = DEFAULT_BANK_ACCOUNTS[record.fund] || DEFAULT_BANK_ACCOUNTS['MOOE'];
                setBankName(defaults.bank);
                setAccountNo(defaults.accountNo);
                setFundCluster(defaults.fundCluster);
                setDepositInTransit(0);
                setBankErrorsUnderstating(0);
                setBankErrorsOverstating(0);
                setUnrecordedInterest(0);
                setBookErrorsUnderstating(0);
                setReturnedChecks(0);
                setBookErrorsOverstating(0);
                setBankCharges(0);
                setBankBalanceInput(effectiveBankBalance.toFixed(2));
              }}
              className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 transition cursor-pointer"
              title="Reset all adjustments back to zeros / defaults"
            >
              <Undo2 className="w-3.5 h-3.5 text-amber-700" />
              <span>Reset to Defaults</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-semibold cursor-pointer shadow-xs"
              >
                <Save className="w-4 h-4" />
                <span>Save Adjustments</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
