import React, { useState, useMemo } from 'react';
import {
  Check,
  SchoolSettings,
  DisbursementVoucherDetails,
  DvModeOfPayment,
  AccountingEntryRow,
} from '../types';
import { loadBankReconciliation, saveDvDetails } from '../utils/storage';
import { amountToWords, formatNumber, formatReportDate } from '../utils/formatters';
import { AccountingEntryEditor } from './AccountingEntryEditor';
import {
  Printer,
  Download,
  SlidersHorizontal,
  X,
  Save,
  ChevronUp,
} from 'lucide-react';

export function getDefaultFundCluster(fund?: string): string {
  if (fund === 'SIIF') return '07 - Trust Receipts';
  return '01 - Regular Agency Fund';
}

export function createEmptyAccountingRows(count = 4): AccountingEntryRow[] {
  return Array.from({ length: count }, () => ({
    accountTitle: '',
    uacsCode: '',
    debit: '',
    credit: '',
  }));
}

export function createDefaultDvDetails(
  check: Partial<Check>,
  settings: SchoolSettings,
  saved?: Partial<DisbursementVoucherDetails>
): DisbursementVoucherDetails {
  const checkDate = check.checkDate || new Date().toISOString().slice(0, 10);
  const monthKey = /^\d{4}-\d{2}/.test(checkDate) ? checkDate.slice(0, 7) : '';
  const bankRecon =
    monthKey && check.fund ? loadBankReconciliation(monthKey, check.fund) : {};

  const autoBankInfo = [bankRecon.bankName, bankRecon.bankAccountNo]
    .filter((v) => v && v.trim())
    .join(' — ');

  const defaultMfoPap =
    check.fund === 'MOOE'
      ? `MOOE${check.mooeCategory ? ` (${check.mooeCategory})` : ''}`
      : check.fund || '';

  return {
    fundCluster: saved?.fundCluster ?? (bankRecon.fundCluster || getDefaultFundCluster(check.fund)),
    modeOfPayment: saved?.modeOfPayment ?? 'MDS Check',
    modeOfPaymentOthers: saved?.modeOfPaymentOthers ?? '',
    tinOrEmployeeNo: saved?.tinOrEmployeeNo ?? '',
    orsBursNo: saved?.orsBursNo ?? '',
    address: saved?.address ?? '',
    responsibilityCenter: saved?.responsibilityCenter ?? (settings.schoolId || ''),
    mfoPap: saved?.mfoPap ?? defaultMfoPap,
    cashAvailable: saved?.cashAvailable ?? true,
    subjectToAda: saved?.subjectToAda ?? false,
    supportingDocsComplete: saved?.supportingDocsComplete ?? true,
    boxACertifiedBy: saved?.boxACertifiedBy ?? (settings.disbursingOfficer || ''),
    boxACertifiedPosition:
      saved?.boxACertifiedPosition ??
      (settings.disbursingOfficerTitle || 'School Disbursing Officer / Bookkeeper'),
    boxADate: saved?.boxADate ?? checkDate,
    boxCCertifiedBy: saved?.boxCCertifiedBy ?? (settings.disbursingOfficer || ''),
    boxCCertifiedPosition:
      saved?.boxCCertifiedPosition ?? '',
    boxCDate: saved?.boxCDate ?? checkDate,
    boxDApprovedBy: saved?.boxDApprovedBy ?? (settings.schoolHead || ''),
    boxDApprovedPosition:
      saved?.boxDApprovedPosition ?? '',
    boxDDate: saved?.boxDDate ?? checkDate,
    bankNameAccountNo: saved?.bankNameAccountNo ?? autoBankInfo,
    jevNo: saved?.jevNo ?? '',
    jevDate: saved?.jevDate ?? '',
    orNoAndDate: saved?.orNoAndDate ?? '',
    accountingEntries:
      saved?.accountingEntries && saved.accountingEntries.length > 0
        ? saved.accountingEntries
        : createEmptyAccountingRows(4),
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseEntryAmount(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim();
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

function buildStandaloneDvHtml(
  check: Partial<Check>,
  settings: SchoolSettings,
  details: DisbursementVoucherDetails
): string {
  const amount = Number(check.amount) || 0;
  const checkDateLabel = check.checkDate ? formatReportDate(check.checkDate) : '';
  const boxCDateLabel = details.boxCDate ? formatReportDate(details.boxCDate) : '';
  const boxDDateLabel = details.boxDDate ? formatReportDate(details.boxDDate) : '';
  const jevDateLabel = details.jevDate ? formatReportDate(details.jevDate) : '';

  const filledEntries = details.accountingEntries.filter(
    (r) =>
      r.accountTitle.trim() ||
      r.uacsCode.trim() ||
      parseEntryAmount(r.debit) > 0 ||
      parseEntryAmount(r.credit) > 0
  );
  const totalDebit = filledEntries.reduce((s, r) => s + parseEntryAmount(r.debit), 0);
  const totalCredit = filledEntries.reduce((s, r) => s + parseEntryAmount(r.credit), 0);
  const showTotals = totalDebit > 0 || totalCredit > 0;

  const chk = (checked: boolean) =>
    `<span style="display:inline-block;width:22px;height:13px;border:1px solid #000;text-align:center;line-height:11px;font-size:10px;font-weight:bold;vertical-align:middle;margin-right:4px;">${
      checked ? '&#10003;' : '&nbsp;'
    }</span>`;

  const entityName = settings.schoolName || '';
  const supervisorLine = [details.boxACertifiedBy, details.boxACertifiedPosition]
    .filter((v) => v && v.trim())
    .join('/');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Disbursement Voucher ${escapeHtml(check.dvNo || '')}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; }
  body {
    font-family: "Times New Roman", Times, Georgia, serif;
    color: #000;
    margin: 0;
    padding: 0;
    background: #fff;
    font-size: 11px;
    line-height: 1.25;
  }
  .sheet {
    width: 190mm;
    margin: 0 auto;
    padding: 0;
  }
  .appendix {
    text-align: right;
    font-style: italic;
    font-size: 14px;
    margin-bottom: 6px;
  }
  table.dv {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    border: 2px solid #000;
  }
  table.dv td {
    border: 1px solid #000;
    padding: 3px 5px;
    vertical-align: top;
    word-wrap: break-word;
  }
  .bt-thick { border-top: 2px solid #000 !important; }
  .bb-thick { border-bottom: 2px solid #000 !important; }
  .bl-thick { border-left: 2px solid #000 !important; }
  .br-thick { border-right: 2px solid #000 !important; }
  .center { text-align: center; }
  .right { text-align: right; }
  .bold { font-weight: bold; }
  .small { font-size: 10px; }
  .tiny { font-size: 9px; }
  .num { font-variant-numeric: tabular-nums; }
  .letter-box {
    display: inline-block;
    font-weight: bold;
    border-right: 1px solid #000;
    border-bottom: 1px solid #000;
    width: 20px;
    text-align: center;
    padding: 1px 0;
    margin-right: 5px;
    font-size: 11px;
  }
  .c-chk {
    display: inline-block;
    width: 26px;
    height: 12px;
    border: 1px solid #000;
    text-align: center;
    line-height: 10px;
    font-size: 9px;
    font-weight: bold;
    vertical-align: middle;
    margin-right: 6px;
    flex-shrink: 0;
  }
  @media screen {
    body { padding: 16px; background: #e5e7eb; }
    .sheet {
      width: 210mm;
      min-height: 297mm;
      padding: 10mm;
      background: #fff;
      box-shadow: 0 4px 20px rgba(0,0,0,0.12);
    }
  }
</style>
</head>
<body>
<div class="sheet">
  <div class="appendix">Appendix 32</div>
  <table class="dv">
    <colgroup>
      <col style="width:10.5%" />
      <col style="width:27%" />
      <col style="width:15.5%" />
      <col style="width:13%" />
      <col style="width:15%" />
      <col style="width:19%" />
    </colgroup>
    <tbody>
      <!-- Header -->
      <tr>
        <td colspan="5" rowspan="2" class="center bb-thick" style="vertical-align:middle;padding:12px 10px 10px;">
          <div style="width:66%;margin:0 auto;border-bottom:1px solid #000;min-height:18px;font-weight:bold;font-size:12px;padding-bottom:2px;">${escapeHtml(entityName)}</div>
          <div class="bold" style="font-size:11px;margin-top:3px;">Entity Name</div>
          <div class="bold" style="font-size:16px;letter-spacing:1.2px;margin-top:16px;">DISBURSEMENT &nbsp;VOUCHER</div>
        </td>
        <td style="padding:4px 6px;height:36px;">
          <div class="bold small">Fund Cluster :</div>
          <div class="small" style="margin-top:3px;min-height:14px;">${escapeHtml(details.fundCluster)}</div>
        </td>
      </tr>
      <tr>
        <td class="bb-thick" style="padding:4px 6px;height:44px;">
          <div class="small"><span class="bold">Date :</span> ${escapeHtml(checkDateLabel)}</div>
          <div class="small" style="margin-top:4px;"><span class="bold">DV No. :</span> <span class="bold num">${escapeHtml(check.dvNo || '')}</span></div>
        </td>
      </tr>

      <!-- Mode of Payment -->
      <tr>
        <td class="bold small bb-thick" style="vertical-align:middle;line-height:1.15;padding:5px;">Mode of<br />Payment</td>
        <td colspan="5" class="bb-thick" style="vertical-align:middle;padding:8px 10px;">
          <div style="display:flex;align-items:center;justify-content:space-around;font-size:10.5px;flex-wrap:wrap;gap:6px;">
            <span>${chk(details.modeOfPayment === 'MDS Check')}MDS Check</span>
            <span>${chk(details.modeOfPayment === 'Commercial Check')}Commercial Check</span>
            <span>${chk(details.modeOfPayment === 'ADA')}ADA</span>
            <span style="display:inline-flex;flex-direction:column;align-items:flex-start;">
              <span>${chk(details.modeOfPayment === 'Others')}Others (Please specify)</span>
              <span style="display:inline-block;width:110px;border-bottom:1px solid #000;margin-left:28px;min-height:12px;font-size:9.5px;text-align:center;">${escapeHtml(details.modeOfPayment === 'Others' ? details.modeOfPaymentOthers || '' : '')}</span>
            </span>
          </div>
        </td>
      </tr>

      <!-- Payee -->
      <tr>
        <td class="bold small" style="vertical-align:middle;padding:6px 5px;">Payee</td>
        <td colspan="2" class="bold" style="vertical-align:middle;padding:6px;font-size:11.5px;">${escapeHtml(check.payee || '')}</td>
        <td colspan="2" class="small" style="padding:4px 6px;">
          <div class="bold">TIN/Employee No.:</div>
          <div style="min-height:14px;margin-top:2px;">${escapeHtml(details.tinOrEmployeeNo)}</div>
        </td>
        <td class="small" style="padding:4px 6px;">
          <div class="bold">ORS/BURS No.:</div>
          <div style="min-height:14px;margin-top:2px;">${escapeHtml(details.orsBursNo)}</div>
        </td>
      </tr>

      <!-- Address -->
      <tr>
        <td class="bold small bb-thick" style="vertical-align:middle;padding:6px 5px;">Address</td>
        <td colspan="5" class="small bb-thick" style="vertical-align:middle;padding:6px;min-height:24px;">${escapeHtml(details.address)}</td>
      </tr>

      <!-- Particulars Header -->
      <tr class="center small">
        <td colspan="3" style="vertical-align:middle;padding:6px;">Particulars</td>
        <td style="vertical-align:middle;padding:4px;">Responsibility<br />Center</td>
        <td style="vertical-align:middle;padding:6px;">MFO/PAP</td>
        <td style="vertical-align:middle;padding:6px;">Amount</td>
      </tr>

      <!-- Particulars Body -->
      <tr>
        <td colspan="3" class="bb-thick" style="height:155px;padding:8px;position:relative;">
          <div style="white-space:pre-wrap;font-size:11px;">${escapeHtml(check.particulars || '')}</div>
          ${amount > 0 ? `<div class="tiny" style="margin-top:10px;font-style:italic;color:#333;">(${escapeHtml(amountToWords(amount))})</div>` : ''}
          <div class="bold center small" style="margin-top:auto;position:absolute;bottom:4px;left:0;right:0;">Amount Due</div>
        </td>
        <td class="center small bb-thick" style="padding:8px 4px;">${escapeHtml(details.responsibilityCenter)}</td>
        <td class="center small bb-thick" style="padding:8px 4px;">${escapeHtml(details.mfoPap)}</td>
        <td class="bb-thick" style="padding:0;vertical-align:top;height:155px;">
          <div style="display:flex;flex-direction:column;height:100%;">
            <div class="right num" style="flex:1;padding:8px 6px;font-size:11.5px;">${amount > 0 ? escapeHtml(formatNumber(amount)) : ''}</div>
            <div class="right bold num" style="border-top:1px solid #000;padding:4px 6px;min-height:24px;font-size:12px;">${amount > 0 ? escapeHtml(formatNumber(amount)) : ''}</div>
          </div>
        </td>
      </tr>

      <!-- Box A -->
      <tr>
        <td colspan="6" class="bb-thick" style="padding:0;height:106px;">
          <div style="display:flex;align-items:flex-start;">
            <span class="letter-box">A.</span>
            <span class="small" style="padding-top:2px;">Certified: &nbsp;Expenses/Cash Advance necessary, lawful and incurred under my direct supervision.</span>
          </div>
          <div style="width:52%;margin:40px auto 8px;text-align:center;">
            <div class="bold small" style="min-height:15px;">${escapeHtml(supervisorLine)}</div>
            <div style="border-top:1px solid #000;padding-top:3px;font-size:10px;">Printed Name, Designation and Signature of Supervisor</div>
          </div>
        </td>
      </tr>

      <!-- Box B -->
      <tr>
        <td colspan="6" style="padding:0;">
          <div style="display:flex;align-items:center;">
            <span class="letter-box" style="border-bottom:none;">B.</span>
            <span class="small" style="padding:2px 0;">Accounting Entry:</span>
          </div>
        </td>
      </tr>
      <tr class="center small">
        <td colspan="3" style="padding:3px;">Account Title</td>
        <td style="padding:3px;">UACS Code</td>
        <td style="padding:3px;">Debit</td>
        <td style="padding:3px;">Credit</td>
      </tr>
      <tr>
        <td colspan="3" class="bb-thick" style="height:72px;padding:4px 6px;">
          ${filledEntries
            .map((r) => {
              const isCredit = parseEntryAmount(r.credit) > 0 && parseEntryAmount(r.debit) === 0;
              return `<div style="min-height:16px;font-size:10.5px;${isCredit ? 'padding-left:24px;' : ''}">${escapeHtml(r.accountTitle)}</div>`;
            })
            .join('')}
          ${showTotals ? `<div class="bold right tiny" style="margin-top:6px;">TOTAL</div>` : ''}
        </td>
        <td class="bb-thick center" style="height:72px;padding:4px;">
          ${filledEntries
            .map(
              (r) =>
                `<div style="min-height:16px;font-size:10px;font-family:monospace;">${escapeHtml(r.uacsCode)}</div>`
            )
            .join('')}
        </td>
        <td class="bb-thick right num" style="height:72px;padding:4px 6px;">
          ${filledEntries
            .map((r) => {
              const d = parseEntryAmount(r.debit);
              return `<div style="min-height:16px;font-size:10.5px;">${d > 0 ? escapeHtml(formatNumber(d)) : '&nbsp;'}</div>`;
            })
            .join('')}
          ${showTotals ? `<div class="bold" style="margin-top:6px;border-top:1px solid #000;padding-top:2px;font-size:10.5px;">${totalDebit > 0 ? escapeHtml(formatNumber(totalDebit)) : ''}</div>` : ''}
        </td>
        <td class="bb-thick right num" style="height:72px;padding:4px 6px;">
          ${filledEntries
            .map((r) => {
              const c = parseEntryAmount(r.credit);
              return `<div style="min-height:16px;font-size:10.5px;">${c > 0 ? escapeHtml(formatNumber(c)) : '&nbsp;'}</div>`;
            })
            .join('')}
          ${showTotals ? `<div class="bold" style="margin-top:6px;border-top:1px solid #000;padding-top:2px;font-size:10.5px;">${totalCredit > 0 ? escapeHtml(formatNumber(totalCredit)) : ''}</div>` : ''}
        </td>
      </tr>

      <!-- Box C & D Header -->
      <tr>
        <td colspan="3" class="br-thick" style="padding:0;">
          <div style="display:flex;align-items:center;">
            <span class="letter-box" style="border-bottom:none;">C.</span>
            <span class="bold small" style="padding:2px 0;">Certified:</span>
          </div>
        </td>
        <td colspan="3" style="padding:0;">
          <div style="display:flex;align-items:center;">
            <span class="letter-box" style="border-bottom:none;">D.</span>
            <span class="bold small" style="padding:2px 0;">Approved for Payment</span>
          </div>
        </td>
      </tr>

      <!-- Box C & D Checkboxes / Blank Space -->
      <tr>
        <td colspan="3" class="br-thick" style="padding:7px 10px;height:80px;">
          <div style="display:flex;align-items:center;margin-bottom:6px;font-size:10.5px;">
            <span class="c-chk">${details.cashAvailable ? '&#10003;' : '&nbsp;'}</span>
            <span>Cash available</span>
          </div>
          <div style="display:flex;align-items:center;margin-bottom:6px;font-size:10.5px;">
            <span class="c-chk">${details.subjectToAda ? '&#10003;' : '&nbsp;'}</span>
            <span>Subject to Authority to Debit Account (when applicable)</span>
          </div>
          <div style="display:flex;align-items:flex-start;font-size:10.5px;">
            <span class="c-chk" style="margin-top:2px;">${details.supportingDocsComplete ? '&#10003;' : '&nbsp;'}</span>
            <span>Supporting documents complete and amount claimed proper</span>
          </div>
        </td>
        <td colspan="3" style="height:80px;padding:7px 10px;vertical-align:middle;">
          ${
            amount > 0
              ? `<div style="font-size:10.5px;font-weight:bold;font-style:italic;line-height:1.3;">${escapeHtml(amountToWords(amount))}</div>`
              : ''
          }
        </td>
      </tr>

      <!-- Box C & D Signature -->
      <tr>
        <td class="center small" style="height:36px;vertical-align:middle;">Signature</td>
        <td colspan="2" class="br-thick" style="height:36px;"></td>
        <td class="center small" style="height:36px;vertical-align:middle;">Signature</td>
        <td colspan="2" style="height:36px;"></td>
      </tr>

      <!-- Box C & D Printed Name -->
      <tr>
        <td class="center small" style="height:34px;vertical-align:middle;line-height:1.15;">Printed<br />Name</td>
        <td colspan="2" class="br-thick center bold" style="height:34px;vertical-align:middle;font-size:11px;">${escapeHtml(details.boxCCertifiedBy)}</td>
        <td class="center small" style="height:34px;vertical-align:middle;">Printed Name</td>
        <td colspan="2" class="center bold" style="height:34px;vertical-align:middle;font-size:11px;">${escapeHtml(details.boxDApprovedBy)}</td>
      </tr>

      <!-- Box C & D Position -->
      <tr>
        <td class="center small" style="height:40px;vertical-align:middle;">Position</td>
        <td colspan="2" class="br-thick" style="padding:0;vertical-align:bottom;height:40px;">
          <div style="display:flex;flex-direction:column;height:100%;">
            <div class="center tiny" style="flex:1;display:flex;align-items:center;justify-content:center;padding:2px 4px;">${escapeHtml(details.boxCCertifiedPosition)}</div>
            <div class="center tiny" style="border-top:1px solid #000;padding:2px 4px;">Head, Accounting Unit/Authorized Representative</div>
          </div>
        </td>
        <td class="center small" style="height:40px;vertical-align:middle;">Position</td>
        <td colspan="2" style="padding:0;vertical-align:bottom;height:40px;">
          <div style="display:flex;flex-direction:column;height:100%;">
            <div class="center tiny" style="flex:1;display:flex;align-items:center;justify-content:center;padding:2px 4px;">${escapeHtml(details.boxDApprovedPosition)}</div>
            <div class="center tiny" style="border-top:1px solid #000;padding:2px 4px;">Agency Head/Authorized Representative</div>
          </div>
        </td>
      </tr>

      <!-- Box C & D Date -->
      <tr>
        <td class="center small bb-thick" style="height:28px;vertical-align:middle;">Date</td>
        <td colspan="2" class="br-thick bb-thick center small" style="height:28px;vertical-align:middle;">${escapeHtml(boxCDateLabel)}</td>
        <td class="center small bb-thick" style="height:28px;vertical-align:middle;">Date</td>
        <td colspan="2" class="bb-thick center small" style="height:28px;vertical-align:middle;">${escapeHtml(boxDDateLabel)}</td>
      </tr>

      <!-- Box E Header + JEV No. -->
      <tr>
        <td colspan="5" style="padding:0;height:20px;">
          <div style="display:flex;align-items:center;">
            <span class="letter-box" style="border-bottom:none;">E.</span>
            <span class="bold small" style="padding:2px 0;">Receipt of Payment</span>
          </div>
        </td>
        <td rowspan="2" class="small" style="padding:3px 6px;">
          <div style="font-size:10.5px;">JEV No.</div>
          <div class="bold" style="margin-top:8px;min-height:16px;">${escapeHtml(details.jevNo)}</div>
        </td>
      </tr>

      <!-- Box E Check/ADA Row -->
      <tr>
        <td class="small" style="height:36px;vertical-align:middle;line-height:1.15;padding:3px 4px;">Check/<br />ADA No. :</td>
        <td class="bold small num" style="height:36px;vertical-align:middle;padding:3px 6px;">${escapeHtml(check.checkNo || '')}</td>
        <td class="small" style="height:36px;vertical-align:top;padding:3px 5px;">
          <div>Date :</div>
          <div style="margin-top:2px;">${escapeHtml(checkDateLabel)}</div>
        </td>
        <td colspan="2" class="small" style="height:36px;vertical-align:top;padding:3px 5px;">
          <div>Bank Name &amp; Account Number:</div>
          <div style="margin-top:2px;font-size:9.5px;">${escapeHtml(details.bankNameAccountNo)}</div>
        </td>
      </tr>

      <!-- Box E Signature Row + JEV Date -->
      <tr>
        <td class="small" style="height:32px;vertical-align:middle;padding:3px 4px;">Signature :</td>
        <td style="height:32px;"></td>
        <td class="small" style="height:32px;vertical-align:top;padding:3px 5px;">Date :</td>
        <td colspan="2" class="small" style="height:32px;vertical-align:top;padding:3px 5px;">
          <div>Printed Name:</div>
          <div class="bold" style="margin-top:2px;">${escapeHtml(check.payee || '')}</div>
        </td>
        <td rowspan="2" class="small" style="padding:3px 6px;vertical-align:top;">
          <div style="font-size:10.5px;">Date</div>
          <div style="margin-top:8px;min-height:16px;">${escapeHtml(jevDateLabel)}</div>
        </td>
      </tr>

      <!-- Box E Official Receipt Row -->
      <tr>
        <td colspan="5" class="small" style="height:26px;vertical-align:middle;padding:3px 5px;">
          Official Receipt No. &amp; Date/Other Documents
          ${details.orNoAndDate ? ` : <span class="bold">${escapeHtml(details.orNoAndDate)}</span>` : ''}
        </td>
      </tr>
    </tbody>
  </table>
</div>
</body>
</html>`;
}

interface DisbursementVoucherProps {
  check: Partial<Check>;
  settings: SchoolSettings;
  details: DisbursementVoucherDetails;
  onDetailsChange: (next: DisbursementVoucherDetails) => void;
  readOnly?: boolean;
  onSaveDetails?: () => void;
  showSaveButton?: boolean;
  onClose?: () => void;
}

export const DisbursementVoucher: React.FC<DisbursementVoucherProps> = ({
  check,
  settings,
  details,
  onDetailsChange,
  readOnly = false,
  onSaveDetails,
  showSaveButton = false,
  onClose,
}) => {
  const [editOpen, setEditOpen] = useState(false);

  const amount = Number(check.amount) || 0;
  const checkDateLabel = check.checkDate ? formatReportDate(check.checkDate) : '';
  const boxCDateLabel = details.boxCDate ? formatReportDate(details.boxCDate) : '';
  const boxDDateLabel = details.boxDDate ? formatReportDate(details.boxDDate) : '';
  const jevDateLabel = details.jevDate ? formatReportDate(details.jevDate) : '';

  const filledEntries = useMemo(
    () =>
      details.accountingEntries.filter(
        (r) =>
          r.accountTitle.trim() ||
          r.uacsCode.trim() ||
          parseEntryAmount(r.debit) > 0 ||
          parseEntryAmount(r.credit) > 0
      ),
    [details.accountingEntries]
  );

  const { totalDebit, totalCredit } = useMemo(() => {
    return filledEntries.reduce(
      (acc, row) => ({
        totalDebit: acc.totalDebit + parseEntryAmount(row.debit),
        totalCredit: acc.totalCredit + parseEntryAmount(row.credit),
      }),
      { totalDebit: 0, totalCredit: 0 }
    );
  }, [filledEntries]);

  const showTotals = totalDebit > 0 || totalCredit > 0;

  const supervisorLine = [details.boxACertifiedBy, details.boxACertifiedPosition]
    .filter((v) => v && v.trim())
    .join('/');

  const updateField = <K extends keyof DisbursementVoucherDetails>(
    key: K,
    value: DisbursementVoucherDetails[K]
  ) => {
    onDetailsChange({ ...details, [key]: value });
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHtml = () => {
    const html = buildStandaloneDvHtml(check, settings, details);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeDv = (check.dvNo || 'draft').replace(/[^a-zA-Z0-9_-]/g, '_');
    a.href = url;
    a.download = `DV_${safeDv}_Appendix32_A4.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const modes: DvModeOfPayment[] = ['MDS Check', 'Commercial Check', 'ADA', 'Others'];

  const renderRectCheckbox = (checked: boolean, wide = false) => (
    <span
      className={`inline-flex items-center justify-center border border-black text-[10px] leading-none font-bold shrink-0 align-middle ${
        wide ? 'w-7 h-3.5 mr-2' : 'w-5.5 h-3.5 mr-1'
      }`}
    >
      {checked ? '✓' : ''}
    </span>
  );

  return (
    <div className="space-y-4">
      {/* Action Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
        <div className="min-w-0">
          <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <span>Disbursement Voucher</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200">
              Appendix 32 · A4
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            DV No.:{' '}
            <span className="font-mono font-semibold text-slate-800">
              {check.dvNo || 'Auto-pending'}
            </span>
            {check.checkNo ? (
              <>
                {' '}
                · Check #:{' '}
                <span className="font-mono font-semibold text-slate-800">{check.checkNo}</span>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <button
              type="button"
              onClick={() => setEditOpen((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer ${
                editOpen
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {editOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <SlidersHorizontal className="w-3.5 h-3.5" />
              )}
              <span>{editOpen ? 'Hide DV Fields' : 'Edit DV Fields'}</span>
            </button>
          )}

          {!readOnly && showSaveButton && onSaveDetails && (
            <button
              type="button"
              onClick={onSaveDetails}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save DV Details</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadHtml}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 transition flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download A4 HTML</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#7B1113] hover:bg-[#5B0B0E] text-white transition flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-amber-300" />
            <span>Print DV (A4)</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close"
              className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Inline Editor */}
      {!readOnly && editOpen && (
        <div className="no-print bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5 shadow-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Fund Cluster
              </label>
              <input
                type="text"
                value={details.fundCluster}
                onChange={(e) => updateField('fundCluster', e.target.value)}
                placeholder="01 - Regular Agency Fund"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Mode of Payment
              </label>
              <select
                value={details.modeOfPayment}
                onChange={(e) => updateField('modeOfPayment', e.target.value as DvModeOfPayment)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {modes.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {details.modeOfPayment === 'Others' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Specify Mode of Payment
                </label>
                <input
                  type="text"
                  value={details.modeOfPaymentOthers || ''}
                  onChange={(e) => updateField('modeOfPaymentOthers', e.target.value)}
                  placeholder="Specify..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                TIN / Employee No.
              </label>
              <input
                type="text"
                value={details.tinOrEmployeeNo}
                onChange={(e) => updateField('tinOrEmployeeNo', e.target.value)}
                placeholder="000-000-000-000"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                ORS / BURS No.
              </label>
              <input
                type="text"
                value={details.orsBursNo}
                onChange={(e) => updateField('orsBursNo', e.target.value)}
                placeholder="e.g. 01-101101-2026-..."
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Payee Address
              </label>
              <input
                type="text"
                value={details.address}
                onChange={(e) => updateField('address', e.target.value)}
                placeholder="Payee address"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Responsibility Center
              </label>
              <input
                type="text"
                value={details.responsibilityCenter}
                onChange={(e) => updateField('responsibilityCenter', e.target.value)}
                placeholder="School ID / Cost Center"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                MFO / PAP
              </label>
              <input
                type="text"
                value={details.mfoPap}
                onChange={(e) => updateField('mfoPap', e.target.value)}
                placeholder="e.g. MOOE (ES)"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Box B Accounting Entry Editor */}
          <div className="border-t border-slate-100 pt-4">
            <AccountingEntryEditor
              entries={details.accountingEntries}
              onChange={(next) => updateField('accountingEntries', next)}
              title="Box B — Accounting Entries"
              compact
            />
          </div>

          {/* Box A, C, D Signatories */}
          <div className="border-t border-slate-100 pt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 uppercase">Box A — Supervisor</div>
              <input
                type="text"
                value={details.boxACertifiedBy}
                onChange={(e) => updateField('boxACertifiedBy', e.target.value)}
                placeholder="Printed Name"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
              <input
                type="text"
                value={details.boxACertifiedPosition}
                onChange={(e) => updateField('boxACertifiedPosition', e.target.value)}
                placeholder="Designation"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
              <input
                type="date"
                value={details.boxADate}
                onChange={(e) => updateField('boxADate', e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 uppercase">Box C — Accounting</div>
              <input
                type="text"
                value={details.boxCCertifiedBy}
                onChange={(e) => updateField('boxCCertifiedBy', e.target.value)}
                placeholder="Printed Name"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
              <input
                type="text"
                value={details.boxCCertifiedPosition}
                onChange={(e) => updateField('boxCCertifiedPosition', e.target.value)}
                placeholder="Position (optional above caption)"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
              <input
                type="date"
                value={details.boxCDate}
                onChange={(e) => updateField('boxCDate', e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
              <div className="space-y-1 pt-1 text-[11px] text-slate-700">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={details.cashAvailable}
                    onChange={(e) => updateField('cashAvailable', e.target.checked)}
                  />
                  <span>Cash available</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={details.subjectToAda}
                    onChange={(e) => updateField('subjectToAda', e.target.checked)}
                  />
                  <span>Subject to ADA</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={details.supportingDocsComplete}
                    onChange={(e) => updateField('supportingDocsComplete', e.target.checked)}
                  />
                  <span>Supporting docs complete</span>
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 uppercase">Box D — Approved By</div>
              <input
                type="text"
                value={details.boxDApprovedBy}
                onChange={(e) => updateField('boxDApprovedBy', e.target.value)}
                placeholder="Printed Name"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
              <input
                type="text"
                value={details.boxDApprovedPosition}
                onChange={(e) => updateField('boxDApprovedPosition', e.target.value)}
                placeholder="Position (optional above caption)"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
              <input
                type="date"
                value={details.boxDDate}
                onChange={(e) => updateField('boxDDate', e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
            </div>
          </div>

          {/* Box E Receipt of Payment Details */}
          <div className="border-t border-slate-100 pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Bank Name &amp; Account Number
              </label>
              <input
                type="text"
                value={details.bankNameAccountNo}
                onChange={(e) => updateField('bankNameAccountNo', e.target.value)}
                placeholder="e.g. LBP — 1234-5678-90"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                JEV No.
              </label>
              <input
                type="text"
                value={details.jevNo}
                onChange={(e) => updateField('jevNo', e.target.value)}
                placeholder="e.g. 2026-10-001"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                JEV Date
              </label>
              <input
                type="date"
                value={details.jevDate}
                onChange={(e) => updateField('jevDate', e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Official Receipt No. &amp; Date / Other Documents
              </label>
              <input
                type="text"
                value={details.orNoAndDate}
                onChange={(e) => updateField('orNoAndDate', e.target.value)}
                placeholder="OR No. / Date / supporting document reference"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
              />
            </div>
          </div>
        </div>
      )}

      {/* Printable Official Appendix 32 Sheet (A4 Portrait) */}
      <div className="overflow-x-auto print:overflow-visible bg-slate-100/70 print:bg-white p-3 sm:p-5 print:p-0 rounded-xl print:rounded-none">
        <div className="print-dv-a4 bg-white text-black font-serif w-[210mm] min-h-[297mm] print:min-h-0 print:w-full mx-auto p-[10mm] print:p-0 border border-slate-300 shadow-md print:border-0 print:shadow-none">
          <div className="text-right italic text-[14px] leading-tight mb-1.5">Appendix 32</div>

          <table className="w-full border-collapse table-fixed border-2 border-black text-[11px] leading-tight">
            <colgroup>
              <col className="w-[10.5%]" />
              <col className="w-[27%]" />
              <col className="w-[15.5%]" />
              <col className="w-[13%]" />
              <col className="w-[15%]" />
              <col className="w-[19%]" />
            </colgroup>
            <tbody>
              {/* Header */}
              <tr>
                <td
                  colSpan={5}
                  rowSpan={2}
                  className="border border-black border-b-2 text-center align-middle px-3 py-3"
                >
                  <div className="w-[66%] mx-auto border-b border-black min-h-[20px] font-bold text-[12px] pb-0.5">
                    {settings.schoolName || ''}
                  </div>
                  <div className="font-bold text-[11px] mt-1">Entity Name</div>
                  <div className="font-bold text-[17px] tracking-wider mt-4">
                    DISBURSEMENT &nbsp;VOUCHER
                  </div>
                </td>
                <td className="border border-black px-2 py-1.5 align-top h-[38px]">
                  <div className="font-bold text-[10.5px]">Fund Cluster :</div>
                  <div className="text-[10px] min-h-[14px] mt-0.5">{details.fundCluster}</div>
                </td>
              </tr>
              <tr>
                <td className="border border-black border-b-2 px-2 py-1.5 align-top h-[46px]">
                  <div className="text-[10.5px]">
                    <span className="font-bold">Date : </span>
                    <span>{checkDateLabel}</span>
                  </div>
                  <div className="text-[10.5px] mt-1">
                    <span className="font-bold">DV No. : </span>
                    <span className="font-bold tabular-nums">{check.dvNo || ''}</span>
                  </div>
                </td>
              </tr>

              {/* Mode of Payment */}
              <tr>
                <td className="border border-black border-b-2 px-1.5 py-2 font-bold text-[10.5px] leading-tight align-middle">
                  Mode of
                  <br />
                  Payment
                </td>
                <td colSpan={5} className="border border-black border-b-2 px-3 py-2.5 align-middle">
                  <div className="flex flex-wrap items-center justify-around gap-x-3 gap-y-1 text-[10.5px]">
                    <span className="inline-flex items-center">
                      {renderRectCheckbox(details.modeOfPayment === 'MDS Check')}
                      <span>MDS Check</span>
                    </span>
                    <span className="inline-flex items-center">
                      {renderRectCheckbox(details.modeOfPayment === 'Commercial Check')}
                      <span>Commercial Check</span>
                    </span>
                    <span className="inline-flex items-center">
                      {renderRectCheckbox(details.modeOfPayment === 'ADA')}
                      <span>ADA</span>
                    </span>
                    <span className="inline-flex flex-col items-start">
                      <span className="inline-flex items-center">
                        {renderRectCheckbox(details.modeOfPayment === 'Others')}
                        <span>Others (Please specify)</span>
                      </span>
                      <span className="ml-6.5 border-b border-black min-w-[105px] min-h-[12px] text-[9.5px] text-center">
                        {details.modeOfPayment === 'Others' ? details.modeOfPaymentOthers : ''}
                      </span>
                    </span>
                  </div>
                </td>
              </tr>

              {/* Payee */}
              <tr>
                <td className="border border-black px-1.5 py-2 font-bold text-[10.5px] align-middle">
                  Payee
                </td>
                <td
                  colSpan={2}
                  className="border border-black px-2 py-2 font-bold text-[11.5px] align-middle break-words"
                >
                  {check.payee || ''}
                </td>
                <td colSpan={2} className="border border-black px-2 py-1 text-[10px] align-top">
                  <div className="font-bold">TIN/Employee No.:</div>
                  <div className="min-h-[14px] mt-0.5">{details.tinOrEmployeeNo}</div>
                </td>
                <td className="border border-black px-2 py-1 text-[10px] align-top">
                  <div className="font-bold">ORS/BURS No.:</div>
                  <div className="min-h-[14px] mt-0.5">{details.orsBursNo}</div>
                </td>
              </tr>

              {/* Address */}
              <tr>
                <td className="border border-black border-b-2 px-1.5 py-2 font-bold text-[10.5px] align-middle">
                  Address
                </td>
                <td
                  colSpan={5}
                  className="border border-black border-b-2 px-2 py-2 text-[10.5px] align-middle min-h-[26px]"
                >
                  {details.address}
                </td>
              </tr>

              {/* Particulars Header */}
              <tr className="text-center text-[10.5px]">
                <td colSpan={3} className="border border-black px-2 py-1.5 align-middle">
                  Particulars
                </td>
                <td className="border border-black px-1 py-1 align-middle leading-tight">
                  Responsibility
                  <br />
                  Center
                </td>
                <td className="border border-black px-1 py-1.5 align-middle">MFO/PAP</td>
                <td className="border border-black px-2 py-1.5 align-middle">Amount</td>
              </tr>

              {/* Particulars Body */}
              <tr>
                <td
                  colSpan={3}
                  className="border border-black border-b-2 px-2.5 py-2.5 align-top h-[160px] relative"
                >
                  <div className="whitespace-pre-wrap break-words text-[11px] pb-6">
                    {check.particulars || ''}
                  </div>
                  {amount > 0 && (
                    <div className="mt-2 text-[9.5px] italic text-neutral-700 pb-6">
                      ({amountToWords(amount)})
                    </div>
                  )}
                  <div className="font-bold text-center text-[11px] absolute bottom-1 left-0 right-0">
                    Amount Due
                  </div>
                </td>
                <td className="border border-black border-b-2 px-1.5 py-2.5 text-center align-top text-[10px] break-words">
                  {details.responsibilityCenter}
                </td>
                <td className="border border-black border-b-2 px-1.5 py-2.5 text-center align-top text-[10px] break-words">
                  {details.mfoPap}
                </td>
                <td className="border border-black border-b-2 p-0 align-top h-[160px]">
                  <div className="flex flex-col h-full">
                    <div className="flex-1 text-right px-2 py-2.5 tabular-nums text-[11.5px]">
                      {amount > 0 ? formatNumber(amount) : ''}
                    </div>
                    <div className="border-t border-black text-right px-2 py-1 font-bold tabular-nums text-[12px] min-h-[26px]">
                      {amount > 0 ? formatNumber(amount) : ''}
                    </div>
                  </div>
                </td>
              </tr>

              {/* Box A */}
              <tr>
                <td colSpan={6} className="border border-black border-b-2 p-0 h-[108px]">
                  <div className="flex items-start">
                    <span className="border-r border-b border-black w-5 text-center font-bold text-[11px] py-0.5 shrink-0">
                      A.
                    </span>
                    <span className="px-2 py-0.5 text-[10.5px]">
                      Certified: &nbsp;Expenses/Cash Advance necessary, lawful and incurred under my
                      direct supervision.
                    </span>
                  </div>
                  <div className="w-[54%] mx-auto pt-[40px] pb-2 text-center">
                    <div className="font-bold text-[10.5px] min-h-[16px]">{supervisorLine}</div>
                    <div className="border-t border-black pt-0.5 text-[10px]">
                      Printed Name, Designation and Signature of Supervisor
                    </div>
                  </div>
                </td>
              </tr>

              {/* Box B Header */}
              <tr>
                <td colSpan={6} className="border border-black p-0">
                  <div className="flex items-center">
                    <span className="border-r border-black w-5 text-center font-bold text-[11px] py-0.5 shrink-0">
                      B.
                    </span>
                    <span className="px-2 py-0.5 text-[10.5px]">Accounting Entry:</span>
                  </div>
                </td>
              </tr>

              {/* Box B Subheader */}
              <tr className="text-center text-[10.5px]">
                <td colSpan={3} className="border border-black px-2 py-1">
                  Account Title
                </td>
                <td className="border border-black px-1 py-1">UACS Code</td>
                <td className="border border-black px-1 py-1">Debit</td>
                <td className="border border-black px-2 py-1">Credit</td>
              </tr>

              {/* Box B Body */}
              <tr>
                <td colSpan={3} className="border border-black border-b-2 px-2 py-1.5 h-[74px] align-top">
                  {filledEntries.map((row, idx) => {
                    const isCredit =
                      parseEntryAmount(row.credit) > 0 && parseEntryAmount(row.debit) === 0;
                    return (
                      <div
                        key={idx}
                        className={`min-h-[16px] text-[10.5px] ${isCredit ? 'pl-6' : ''}`}
                      >
                        {row.accountTitle}
                      </div>
                    );
                  })}
                  {showTotals && (
                    <div className="text-right font-bold text-[9.5px] mt-1.5">TOTAL</div>
                  )}
                </td>
                <td className="border border-black border-b-2 px-1 py-1.5 text-center h-[74px] align-top font-mono text-[10px]">
                  {filledEntries.map((row, idx) => (
                    <div key={idx} className="min-h-[16px]">
                      {row.uacsCode}
                    </div>
                  ))}
                </td>
                <td className="border border-black border-b-2 px-1.5 py-1.5 text-right h-[74px] align-top tabular-nums text-[10.5px]">
                  {filledEntries.map((row, idx) => {
                    const d = parseEntryAmount(row.debit);
                    return (
                      <div key={idx} className="min-h-[16px]">
                        {d > 0 ? formatNumber(d) : '\u00A0'}
                      </div>
                    );
                  })}
                  {showTotals && (
                    <div className="font-bold border-t border-black mt-1.5 pt-0.5">
                      {totalDebit > 0 ? formatNumber(totalDebit) : ''}
                    </div>
                  )}
                </td>
                <td className="border border-black border-b-2 px-2 py-1.5 text-right h-[74px] align-top tabular-nums text-[10.5px]">
                  {filledEntries.map((row, idx) => {
                    const c = parseEntryAmount(row.credit);
                    return (
                      <div key={idx} className="min-h-[16px]">
                        {c > 0 ? formatNumber(c) : '\u00A0'}
                      </div>
                    );
                  })}
                  {showTotals && (
                    <div className="font-bold border-t border-black mt-1.5 pt-0.5">
                      {totalCredit > 0 ? formatNumber(totalCredit) : ''}
                    </div>
                  )}
                </td>
              </tr>

              {/* Box C & D Headers */}
              <tr>
                <td colSpan={3} className="border border-black border-r-2 p-0">
                  <div className="flex items-center">
                    <span className="border-r border-black w-5 text-center font-bold text-[11px] py-0.5 shrink-0">
                      C.
                    </span>
                    <span className="px-2 py-0.5 font-bold text-[10.5px]">Certified:</span>
                  </div>
                </td>
                <td colSpan={3} className="border border-black p-0">
                  <div className="flex items-center">
                    <span className="border-r border-black w-5 text-center font-bold text-[11px] py-0.5 shrink-0">
                      D.
                    </span>
                    <span className="px-2 py-0.5 font-bold text-[10.5px]">
                      Approved for Payment
                    </span>
                  </div>
                </td>
              </tr>

              {/* Box C & D Top Body */}
              <tr>
                <td colSpan={3} className="border border-black border-r-2 px-3 py-2 h-[82px] align-top">
                  <div className="space-y-1.5 text-[10.5px]">
                    <div className="flex items-center">
                      {renderRectCheckbox(details.cashAvailable, true)}
                      <span>Cash available</span>
                    </div>
                    <div className="flex items-center">
                      {renderRectCheckbox(details.subjectToAda, true)}
                      <span>Subject to Authority to Debit Account (when applicable)</span>
                    </div>
                    <div className="flex items-start">
                      <span className="mt-0.5">
                        {renderRectCheckbox(details.supportingDocsComplete, true)}
                      </span>
                      <span>Supporting documents complete and amount claimed proper</span>
                    </div>
                  </div>
                </td>
                <td colSpan={3} className="border border-black h-[82px] px-2.5 py-2 align-middle">
                  {amount > 0 && (
                    <div className="text-[10.5px] font-bold italic leading-snug break-words">
                      {amountToWords(amount)}
                    </div>
                  )}
                </td>
              </tr>

              {/* Box C & D Signature */}
              <tr>
                <td className="border border-black text-center text-[10.5px] h-[38px] align-middle">
                  Signature
                </td>
                <td colSpan={2} className="border border-black border-r-2 h-[38px]" />
                <td className="border border-black text-center text-[10.5px] h-[38px] align-middle">
                  Signature
                </td>
                <td colSpan={2} className="border border-black h-[38px]" />
              </tr>

              {/* Box C & D Printed Name */}
              <tr>
                <td className="border border-black text-center text-[10.5px] leading-tight h-[36px] align-middle">
                  Printed
                  <br />
                  Name
                </td>
                <td
                  colSpan={2}
                  className="border border-black border-r-2 text-center font-bold text-[11px] h-[36px] align-middle px-1.5"
                >
                  {details.boxCCertifiedBy}
                </td>
                <td className="border border-black text-center text-[10.5px] h-[36px] align-middle px-1">
                  Printed Name
                </td>
                <td
                  colSpan={2}
                  className="border border-black text-center font-bold text-[11px] h-[36px] align-middle px-1.5"
                >
                  {details.boxDApprovedBy}
                </td>
              </tr>

              {/* Box C & D Position */}
              <tr>
                <td className="border border-black text-center text-[10.5px] h-[44px] align-middle">
                  Position
                </td>
                <td colSpan={2} className="border border-black border-r-2 p-0 h-[44px] align-bottom">
                  <div className="flex flex-col h-full">
                    <div className="flex-1 flex items-center justify-center text-center text-[9.5px] px-1">
                      {details.boxCCertifiedPosition}
                    </div>
                    <div className="border-t border-black text-center text-[9.5px] py-0.5 px-1">
                      Head, Accounting Unit/Authorized Representative
                    </div>
                  </div>
                </td>
                <td className="border border-black text-center text-[10.5px] h-[44px] align-middle">
                  Position
                </td>
                <td colSpan={2} className="border border-black p-0 h-[44px] align-bottom">
                  <div className="flex flex-col h-full">
                    <div className="flex-1 flex items-center justify-center text-center text-[9.5px] px-1">
                      {details.boxDApprovedPosition}
                    </div>
                    <div className="border-t border-black text-center text-[9.5px] py-0.5 px-1">
                      Agency Head/Authorized Representative
                    </div>
                  </div>
                </td>
              </tr>

              {/* Box C & D Date */}
              <tr>
                <td className="border border-black border-b-2 text-center text-[10.5px] h-[30px] align-middle">
                  Date
                </td>
                <td
                  colSpan={2}
                  className="border border-black border-r-2 border-b-2 text-center text-[10.5px] h-[30px] align-middle"
                >
                  {boxCDateLabel}
                </td>
                <td className="border border-black border-b-2 text-center text-[10.5px] h-[30px] align-middle">
                  Date
                </td>
                <td
                  colSpan={2}
                  className="border border-black border-b-2 text-center text-[10.5px] h-[30px] align-middle"
                >
                  {boxDDateLabel}
                </td>
              </tr>

              {/* Box E Header + JEV No. */}
              <tr>
                <td colSpan={5} className="border border-black p-0 h-[22px]">
                  <div className="flex items-center">
                    <span className="border-r border-black w-5 text-center font-bold text-[11px] py-0.5 shrink-0">
                      E.
                    </span>
                    <span className="px-2 py-0.5 font-bold text-[10.5px]">
                      Receipt of Payment
                    </span>
                  </div>
                </td>
                <td rowSpan={2} className="border border-black px-2 py-1 align-top text-[10.5px]">
                  <div>JEV No.</div>
                  <div className="font-bold mt-2 min-h-[16px] break-words">{details.jevNo}</div>
                </td>
              </tr>

              {/* Box E Check/ADA Row */}
              <tr className="text-[10px]">
                <td className="border border-black px-1 py-1 align-middle leading-tight h-[38px]">
                  Check/
                  <br />
                  ADA No. :
                </td>
                <td className="border border-black px-2 py-1 font-bold tabular-nums align-middle h-[38px]">
                  {check.checkNo || ''}
                </td>
                <td className="border border-black px-1.5 py-1 align-top h-[38px]">
                  <div>Date :</div>
                  <div className="mt-0.5">{checkDateLabel}</div>
                </td>
                <td colSpan={2} className="border border-black px-1.5 py-1 align-top h-[38px]">
                  <div>Bank Name &amp; Account Number:</div>
                  <div className="mt-0.5 text-[9.5px] break-words">
                    {details.bankNameAccountNo}
                  </div>
                </td>
              </tr>

              {/* Box E Signature Row + JEV Date */}
              <tr className="text-[10px]">
                <td className="border border-black px-1 py-1 align-middle h-[34px]">
                  Signature :
                </td>
                <td className="border border-black h-[34px]" />
                <td className="border border-black px-1.5 py-1 align-top h-[34px]">Date :</td>
                <td colSpan={2} className="border border-black px-1.5 py-1 align-top h-[34px]">
                  <div>Printed Name:</div>
                  <div className="font-bold mt-0.5 break-words">{check.payee || ''}</div>
                </td>
                <td rowSpan={2} className="border border-black px-2 py-1 align-top text-[10.5px]">
                  <div>Date</div>
                  <div className="mt-2 min-h-[16px]">{jevDateLabel}</div>
                </td>
              </tr>

              {/* Box E Official Receipt Row */}
              <tr className="text-[10px]">
                <td colSpan={5} className="border border-black px-1.5 py-1 align-middle h-[28px]">
                  <span>Official Receipt No. &amp; Date/Other Documents</span>
                  {details.orNoAndDate ? (
                    <span className="font-bold"> : {details.orNoAndDate}</span>
                  ) : null}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface DisbursementVoucherModalProps {
  check: Check;
  settings: SchoolSettings;
  readOnly?: boolean;
  initialDetails: DisbursementVoucherDetails;
  onClose: () => void;
  onSaved?: () => void;
}

export const DisbursementVoucherModal: React.FC<DisbursementVoucherModalProps> = ({
  check,
  settings,
  readOnly = false,
  initialDetails,
  onClose,
  onSaved,
}) => {
  const [details, setDetails] = useState<DisbursementVoucherDetails>(initialDetails);

  const handleSave = () => {
    saveDvDetails(check.id, details);
    if (onSaved) onSaved();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-start justify-center overflow-y-auto p-3 sm:p-6 print:static print:inset-auto print:bg-white print:p-0 print:block print:overflow-visible"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[920px] bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 sm:p-6 my-2 sm:my-4 print:max-w-none print:rounded-none print:shadow-none print:border-0 print:p-0 print:m-0">
        <DisbursementVoucher
          check={check}
          settings={settings}
          details={details}
          onDetailsChange={setDetails}
          readOnly={readOnly}
          showSaveButton={!readOnly}
          onSaveDetails={handleSave}
          onClose={onClose}
        />
      </div>
    </div>
  );
};
