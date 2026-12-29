import React, { useState, useEffect, useMemo } from 'react';
import {
  Check,
  FundCode,
  CheckStatus,
  Funding,
  UserRole,
  MooeCategory,
  SchoolSettings,
  DisbursementVoucherDetails,
} from '../types';
import {
  getAvailableBalanceForFund,
  calculatePerFundingBalances,
  checkDuplicateCheckNo,
  generateNextDvNo,
  loadSettings,
  loadDvDetails,
  saveDvDetails,
  loadBankReconciliation,
} from '../utils/storage';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  DisbursementVoucher,
  createDefaultDvDetails,
  getDefaultFundCluster,
} from './DisbursementVoucher';
import { AccountingEntryEditor } from './AccountingEntryEditor';
import {
  SupplierTaxStatus,
  ProcurementType,
  calculateProcurementTax,
  formatTaxComputationText,
  mergeTaxComputationIntoParticulars,
} from '../utils/procurementTax';
import { Save, ShieldCheck, RefreshCw, FileText, Printer, Calculator } from 'lucide-react';

interface NewCheckViewProps {
  initialFund?: string;
  editingCheck?: Check | null;
  checks: Check[];
  fundings: Funding[];
  userRole?: UserRole;
  settings?: SchoolSettings;
  onSave: (check: Check) => void;
  onSaveAndViewDv?: (check: Check) => void;
  onCancel: () => void;
  showToast: (message: string, type: 'error' | 'success' | 'warning') => void;
}

export const NewCheckView: React.FC<NewCheckViewProps> = ({
  initialFund,
  editingCheck,
  checks,
  fundings,
  userRole = 'user',
  settings,
  onSave,
  onSaveAndViewDv,
  onCancel,
  showToast,
}) => {
  const isDivisionAuditor = userRole === 'admin' || userRole === 'monitor';
  const effectiveSettings = useMemo(() => settings || loadSettings(), [settings]);
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [activeView, setActiveView] = useState<'form' | 'dv'>('form');
  const [fund, setFund] = useState<FundCode>(editingCheck?.fund || initialFund || '');
  const [mooeCategory, setMooeCategory] = useState<MooeCategory>(editingCheck?.mooeCategory || 'ES');
  const [selectedFundingId, setSelectedFundingId] = useState<string>(editingCheck?.fundingId || '');
  const [checkDate, setCheckDate] = useState<string>(editingCheck?.checkDate || todayIso);
  const [dvManuallyEdited, setDvManuallyEdited] = useState<boolean>(Boolean(editingCheck));
  const [dvNo, setDvNo] = useState<string>(() =>
    editingCheck?.dvNo || generateNextDvNo(checks, editingCheck?.checkDate || todayIso)
  );
  const [checkNo, setCheckNo] = useState<string>(editingCheck?.checkNo || '');
  const [payee, setPayee] = useState<string>(editingCheck?.payee || '');
  const [amount, setAmount] = useState<string>(
    editingCheck ? editingCheck.amount.toString() : ''
  );
  const [status, setStatus] = useState<CheckStatus>(editingCheck?.status || 'Issued');
  const [clearedDate, setClearedDate] = useState<string>(
    editingCheck?.clearedDate || editingCheck?.checkDate || todayIso
  );
  const [particulars, setParticulars] = useState<string>(editingCheck?.particulars || '');
  const [remarks, setRemarks] = useState<string>(editingCheck?.remarks || '');

  // COA GAM / BIR Procurement Tax Computation helper state
  const [showTaxCalc, setShowTaxCalc] = useState<boolean>(false);
  const [taxSupplierStatus, setTaxSupplierStatus] = useState<SupplierTaxStatus>('VAT');
  const [taxProcurementType, setTaxProcurementType] = useState<ProcurementType>('Goods');
  const [taxGrossAmount, setTaxGrossAmount] = useState<string>(
    editingCheck ? editingCheck.amount.toString() : ''
  );

  const taxResult = useMemo(
    () =>
      calculateProcurementTax(
        parseFloat(taxGrossAmount) || 0,
        taxSupplierStatus,
        taxProcurementType
      ),
    [taxGrossAmount, taxSupplierStatus, taxProcurementType]
  );

  const handleToggleTaxCalc = () => {
    setShowTaxCalc((prev) => {
      const next = !prev;
      if (next && !taxGrossAmount && amount) {
        setTaxGrossAmount(amount);
      }
      return next;
    });
  };

  const handleInsertTaxIntoParticulars = () => {
    if (taxResult.grossAmount <= 0) {
      showToast('Enter a valid Gross Amount to compute tax', 'error');
      return;
    }
    const block = formatTaxComputationText(taxResult, taxSupplierStatus);
    setParticulars((prev) => mergeTaxComputationIntoParticulars(prev, block));
    showToast('Tax computation added to Particulars', 'success');
  };

  const handleApplyNetAmount = () => {
    if (taxResult.netAmountPayable <= 0) {
      showToast('Enter a valid Gross Amount first', 'error');
      return;
    }
    setAmount(taxResult.netAmountPayable.toFixed(2));
    showToast(
      `Check amount set to Net Payable (${formatCurrency(taxResult.netAmountPayable)})`,
      'success'
    );
  };

  const [dvDetails, setDvDetails] = useState<DisbursementVoucherDetails>(() => {
    const saved = editingCheck ? loadDvDetails(editingCheck.id) : {};
    return createDefaultDvDetails(
      {
        fund: editingCheck?.fund || initialFund || '',
        mooeCategory: editingCheck?.mooeCategory || 'ES',
        checkDate: editingCheck?.checkDate || todayIso,
      },
      settings || loadSettings(),
      saved
    );
  });

  // Track whether optional DV fields derived from check fields were manually overridden
  const [dvOverrides, setDvOverrides] = useState({
    fundCluster: Boolean(editingCheck && loadDvDetails(editingCheck.id).fundCluster),
    mfoPap: Boolean(editingCheck && loadDvDetails(editingCheck.id).mfoPap),
    bankInfo: Boolean(editingCheck && loadDvDetails(editingCheck.id).bankNameAccountNo),
    dates: Boolean(
      editingCheck &&
        (loadDvDetails(editingCheck.id).boxADate ||
          loadDvDetails(editingCheck.id).boxCDate ||
          loadDvDetails(editingCheck.id).boxDDate)
    ),
  });

  const handleDvDetailsChange = (next: DisbursementVoucherDetails) => {
    setDvOverrides((prev) => ({
      fundCluster: prev.fundCluster || next.fundCluster !== dvDetails.fundCluster,
      mfoPap: prev.mfoPap || next.mfoPap !== dvDetails.mfoPap,
      bankInfo: prev.bankInfo || next.bankNameAccountNo !== dvDetails.bankNameAccountNo,
      dates:
        prev.dates ||
        next.boxADate !== dvDetails.boxADate ||
        next.boxCDate !== dvDetails.boxCDate ||
        next.boxDDate !== dvDetails.boxDDate,
    }));
    setDvDetails(next);
  };

  // Auto-update DV No. (YYYY-MM-000 continuous annual series) when checkDate changes on create
  useEffect(() => {
    if (!editingCheck && !dvManuallyEdited) {
      setDvNo(generateNextDvNo(checks, checkDate));
    }
  }, [editingCheck, dvManuallyEdited, checks, checkDate]);

  // Keep non-overridden DV fields synced with main check inputs
  useEffect(() => {
    const monthKey = /^\d{4}-\d{2}/.test(checkDate || '') ? checkDate.slice(0, 7) : '';
    const bankRecon = monthKey && fund ? loadBankReconciliation(monthKey, fund) : {};
    const autoBankInfo = [bankRecon.bankName, bankRecon.bankAccountNo]
      .filter((v) => v && v.trim())
      .join(' — ');
    const autoMfoPap = !fund
      ? ''
      : fund === 'MOOE'
        ? `MOOE${mooeCategory ? ` (${mooeCategory})` : ''}`
        : fund;
    const autoCluster = !fund ? '' : bankRecon.fundCluster || getDefaultFundCluster(fund);

    setDvDetails((prev) => ({
      ...prev,
      fundCluster: dvOverrides.fundCluster ? prev.fundCluster : autoCluster,
      mfoPap: dvOverrides.mfoPap ? prev.mfoPap : autoMfoPap,
      bankNameAccountNo: dvOverrides.bankInfo ? prev.bankNameAccountNo : autoBankInfo,
      boxADate: dvOverrides.dates ? prev.boxADate : checkDate,
      boxCDate: dvOverrides.dates ? prev.boxCDate : checkDate,
      boxDDate: dvOverrides.dates ? prev.boxDDate : checkDate,
    }));
  }, [fund, mooeCategory, checkDate, dvOverrides]);

  const handleRegenerateDvNo = () => {
    const next = generateNextDvNo(checks, checkDate);
    setDvNo(next);
    setDvManuallyEdited(false);
    showToast(`DV No. refreshed to ${next}`, 'success');
  };

  // Per-funding balances (excluding the check currently being edited)
  const perFundingBalances = useMemo(
    () => calculatePerFundingBalances(fundings, checks, editingCheck?.id),
    [fundings, checks, editingCheck?.id]
  );

  // Encoded fundings matching the selected Fund Source (and MOOE sub-category if MOOE)
  const matchingFundings = useMemo(() => {
    if (!fund) return [];
    return fundings
      .filter((f) => {
        if (f.fund !== fund) return false;
        if (fund === 'MOOE') return f.mooeCategory === mooeCategory;
        return true;
      })
      .sort((a, b) => {
        const dateCmp = (a.dateReceived || '').localeCompare(b.dateReceived || '');
        if (dateCmp !== 0) return dateCmp;
        return a.id.localeCompare(b.id);
      });
  }, [fundings, fund, mooeCategory]);

  const selectedFunding = useMemo(
    () => matchingFundings.find((f) => f.id === selectedFundingId) || null,
    [matchingFundings, selectedFundingId]
  );

  // Available balance: exact selected encoded funding balance when chosen, else fund total
  const availableBalance = selectedFunding
    ? (perFundingBalances[selectedFunding.id]?.balance ?? (Number(selectedFunding.amount) || 0))
    : fund
      ? getAvailableBalanceForFund(
          fundings,
          checks,
          fund,
          editingCheck?.id,
          fund === 'MOOE' ? mooeCategory : undefined
        )
      : 0;

  const parsedAmount = parseFloat(amount) || 0;
  const requiresFundingSelection = Boolean(fund) && !selectedFunding;
  const isOverBalance =
    Boolean(fund) &&
    status !== 'Cancelled' &&
    parsedAmount > availableBalance;
  const remainingAfterCheck = availableBalance - parsedAmount;
  const cannotProceed = !fund || requiresFundingSelection || isOverBalance;

  const draftCheck: Partial<Check> = {
    id: editingCheck?.id || 'draft',
    dvNo: dvNo.trim(),
    checkNo: checkNo.trim(),
    checkDate,
    fund,
    mooeCategory: fund === 'MOOE' ? mooeCategory : undefined,
    payee: payee.trim(),
    amount: parsedAmount,
    status,
    particulars: particulars.trim(),
    remarks: remarks.trim(),
  };

  const validateAndBuildCheck = (): Check | null => {
    if (isDivisionAuditor) {
      showToast('Division Auditors cannot create or modify checks (View-only audit access)', 'error');
      return null;
    }

    if (!dvNo.trim()) {
      showToast('DV Number is required', 'error');
      return null;
    }
    if (!checkNo.trim()) {
      showToast('Check Number is required', 'error');
      return null;
    }
    if (!checkDate) {
      showToast('Check Date is required', 'error');
      return null;
    }
    if (!fund) {
      showToast('Please select a fund source', 'error');
      return null;
    }
    if (!selectedFunding) {
      showToast(
        matchingFundings.length === 0
          ? `No encoded fundings found for ${fund}${fund === 'MOOE' ? ` (${mooeCategory})` : ''}`
          : 'Please select an encoded funding source',
        'error'
      );
      return null;
    }
    if (!payee.trim()) {
      showToast('Payee name is required', 'error');
      return null;
    }
    if (parsedAmount <= 0) {
      showToast('Please enter a valid check amount', 'error');
      return null;
    }

    const isDuplicate = checkDuplicateCheckNo(
      checks,
      checkNo,
      fund,
      editingCheck?.id
    );
    if (isDuplicate) {
      showToast(`Duplicate Check #${checkNo} already exists for ${fund}`, 'error');
      return null;
    }

    if (status !== 'Cancelled' && parsedAmount > availableBalance) {
      showToast(
        `Insufficient balance in selected funding (${formatCurrency(availableBalance)})`,
        'error'
      );
      return null;
    }

    return {
      id: editingCheck ? editingCheck.id : `chk-${Date.now()}`,
      dvNo: dvNo.trim(),
      checkNo: checkNo.trim(),
      checkDate,
      fund,
      mooeCategory: fund === 'MOOE' ? mooeCategory : undefined,
      fundingId: selectedFunding.id,
      payee: payee.trim(),
      amount: parsedAmount,
      status,
      clearedDate: status === 'Cleared' ? clearedDate || checkDate : undefined,
      particulars: particulars.trim(),
      remarks: remarks.trim(),
      isArchived: editingCheck?.isArchived || false,
      archivedQuarter: editingCheck?.archivedQuarter,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const savedCheck = validateAndBuildCheck();
    if (!savedCheck) return;

    saveDvDetails(savedCheck.id, dvDetails);
    onSave(savedCheck);
    showToast(
      editingCheck
        ? `Check #${savedCheck.checkNo} & DV ${savedCheck.dvNo} updated`
        : `Check #${savedCheck.checkNo} issued with DV ${savedCheck.dvNo}`,
      'success'
    );
  };

  const handleSaveAndOpenDv = () => {
    const savedCheck = validateAndBuildCheck();
    if (!savedCheck) return;

    saveDvDetails(savedCheck.id, dvDetails);
    showToast(
      editingCheck
        ? `Check #${savedCheck.checkNo} & DV ${savedCheck.dvNo} updated`
        : `Check #${savedCheck.checkNo} issued with DV ${savedCheck.dvNo}`,
      'success'
    );
    if (onSaveAndViewDv) {
      onSaveAndViewDv(savedCheck);
    } else {
      onSave(savedCheck);
    }
  };

  const dvYear = /^\d{4}/.test(checkDate) ? checkDate.slice(0, 4) : new Date().getFullYear();

  return (
    <div className="max-w-5xl mx-auto space-y-5 print:max-w-none print:space-y-0">
      {isDivisionAuditor && (
        <div className="no-print bg-gradient-to-r from-amber-50/90 via-amber-50/50 to-white rounded-2xl border border-amber-200/90 shadow-xs p-5 md:p-6 flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-amber-100 text-amber-900 shrink-0 mt-0.5">
            <ShieldCheck className="w-5 h-5 text-amber-800" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm md:text-base font-bold text-amber-950">
                Division Audit Access (Read-Only Mode)
              </h3>
              <span className="px-2 py-0.5 text-[10px] font-extrabold uppercase rounded bg-amber-200 text-amber-900">
                {userRole === 'admin' ? 'System Administrator' : 'Division Monitor'}
              </span>
            </div>
            <p className="text-xs text-amber-900/90 leading-relaxed">
              System Administrators have supervisory inspection permissions across all schools, but are restricted from modifying financial records or disbursing checks.
            </p>
          </div>
        </div>
      )}

      {/* Segmented Switcher: Check Form vs Auto-Generated COA GAM Appendix 32 DV */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200/80 p-2 shadow-xs">
        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveView('form')}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer ${
              activeView === 'form'
                ? 'bg-[#7B1113] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>Check Entry Form</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('dv')}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer ${
              activeView === 'dv'
                ? 'bg-[#7B1113] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileText className={`w-4 h-4 ${activeView === 'dv' ? 'text-amber-300' : 'text-slate-500'}`} />
            <span>Disbursement Voucher (Appendix 32)</span>
            <span
              className={`hidden md:inline-block px-1.5 py-0.5 text-[10px] font-bold rounded ${
                activeView === 'dv'
                  ? 'bg-amber-300/20 text-amber-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              Auto-Generated
            </span>
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2 px-3 text-xs text-slate-600">
          <span>Next DV No.:</span>
          <span className="font-mono font-bold text-[#7B1113] bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
            {dvNo || '—'}
          </span>
        </div>
      </div>

      {/* Form Panel */}
      {activeView === 'form' && (
        <div className="no-print bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-slate-100">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <span>+</span> {editingCheck ? 'Edit Check' : 'Issue New Check'}
            </h2>
            <div className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 text-slate-600">
              {fund ? (
                <>
                  Available {fund}
                  {fund === 'MOOE' ? ` (${mooeCategory})` : ''}:{' '}
                  <span
                    className={`font-bold font-mono ${
                      availableBalance > 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {formatCurrency(availableBalance)}
                  </span>
                </>
              ) : (
                <span className="text-slate-500">Select a fund source to view balance</span>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            {/* Row 1: DV No, Check #, Check Date, Fund, and Sub-Category if MOOE */}
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 ${
                fund === 'MOOE' ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
              } gap-4`}
            >
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                  DV NO. *
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    required
                    value={dvNo}
                    onChange={(e) => {
                      setDvNo(e.target.value);
                      setDvManuallyEdited(true);
                    }}
                    placeholder={`${dvYear}-01-001`}
                    className="w-full min-w-0 px-3 py-2 text-sm font-mono font-semibold rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleRegenerateDvNo}
                    title="Auto-generate next YYYY-MM-000 DV number"
                    className="p-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-600 transition shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
                <p className="mt-1 text-[10px] text-slate-500">
                  Series: <span className="font-mono font-semibold">YYYY-MM-000</span> (continuous all year)
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                  CHECK # *
                </label>
                <input
                  type="text"
                  required
                  value={checkNo}
                  onChange={(e) => setCheckNo(e.target.value)}
                  placeholder="Enter check number"
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                  CHECK DATE *
                </label>
                <input
                  type="date"
                  required
                  value={checkDate}
                  onChange={(e) => setCheckDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                  FUND SOURCE *
                </label>
                <select
                  required
                  value={fund}
                  onChange={(e) => {
                    setFund(e.target.value);
                    setSelectedFundingId('');
                  }}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white font-medium"
                >
                  <option value="">— Select Fund Source —</option>
                  <option value="MOOE">MOOE</option>
                  <option value="SIIF">SIIF</option>
                  <option value="SBFP">SBFP</option>
                  <option value="SBFP-OPEX">SBFP-OPEX</option>
                </select>
              </div>

              {fund === 'MOOE' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-[#0369a1] tracking-wider uppercase">
                      SUB-CATEGORY *
                    </label>
                    <span className="text-[10px] text-slate-400 font-semibold">MOOE</span>
                  </div>
                  <select
                    value={mooeCategory}
                    onChange={(e) => {
                      setMooeCategory(e.target.value as MooeCategory);
                      setSelectedFundingId('');
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-500 bg-sky-50/50 font-bold text-slate-800"
                  >
                    <option value="ES">ES (Elementary School)</option>
                    <option value="JHS">JHS (Junior High School)</option>
                    <option value="SHS">SHS (Senior High School)</option>
                  </select>
                </div>
              )}

              {fund && (
                <div className="col-span-full">
                  <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                    ENCODED FUNDING SOURCE *
                  </label>
                  <select
                    required
                    value={selectedFundingId}
                    onChange={(e) => setSelectedFundingId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white font-medium"
                  >
                    <option value="">
                      {matchingFundings.length === 0
                        ? `— No encoded fundings for ${fund}${fund === 'MOOE' ? ` (${mooeCategory})` : ''} —`
                        : '— Select Encoded Funding —'}
                    </option>
                    {matchingFundings.map((f) => {
                      const bal =
                        perFundingBalances[f.id]?.balance ?? (Number(f.amount) || 0);
                      const label = `${f.reference || `Deposit for ${f.fund}`} • ${formatDate(f.dateReceived)} — Bal: ${formatCurrency(bal)}`;
                      return (
                        <option key={f.id} value={f.id}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </div>

            {/* Selected Fund Source Balance Banner */}
            {fund && (
              <div
                className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
                  isOverBalance
                    ? 'bg-red-50 border-red-300 text-red-900'
                    : !selectedFunding || availableBalance <= 0
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                }`}
              >
                <div className="font-semibold">
                  Source:{' '}
                  <span className="font-extrabold">
                    {selectedFunding
                      ? `${selectedFunding.reference || selectedFunding.fund} (${formatDate(selectedFunding.dateReceived)})`
                      : `${fund}${fund === 'MOOE' ? ` — ${mooeCategory}` : ''} (select an encoded funding)`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 tabular-nums">
                  <span>
                    {selectedFunding ? 'Funding Balance:' : 'Total Fund Balance:'}{' '}
                    <span className="font-extrabold font-mono">
                      {formatCurrency(availableBalance)}
                    </span>
                  </span>
                  {selectedFunding && parsedAmount > 0 && status !== 'Cancelled' && (
                    <span>
                      Remaining After Check:{' '}
                      <span
                        className={`font-extrabold font-mono ${
                          isOverBalance ? 'text-red-700' : 'text-emerald-800'
                        }`}
                      >
                        {formatCurrency(remainingAfterCheck)}
                      </span>
                    </span>
                  )}
                </div>
                {isOverBalance && (
                  <div className="w-full text-[11px] font-bold text-red-700">
                    Cannot proceed: check amount exceeds the available balance for the selected{' '}
                    {selectedFunding ? 'encoded funding' : 'fund'}.
                  </div>
                )}
              </div>
            )}

            {/* Row 2: Payee, Amount, Status */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                  PAYEE *
                </label>
                <input
                  type="text"
                  required
                  value={payee}
                  onChange={(e) => setPayee(e.target.value)}
                  placeholder="ABC Trading"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                  AMOUNT (₱) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="7450.00"
                  className={`w-full px-3 py-2 text-sm rounded-lg border font-semibold focus:outline-none focus:ring-2 bg-white ${
                    isOverBalance
                      ? 'border-red-500 text-red-700 focus:ring-red-500 focus:border-red-500'
                      : 'border-slate-300 text-slate-900 focus:ring-blue-500 focus:border-blue-500'
                  }`}
                />
                {isOverBalance && (
                  <p className="mt-1 text-xs text-red-600 font-medium">
                    Exceeds available balance ({formatCurrency(availableBalance)})
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                  STATUS *
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as CheckStatus)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white font-medium"
                >
                  <option value="Issued">Issued</option>
                  <option value="Cleared">Cleared</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            {/* Row 2b: Payee TIN Number & Address (auto-reflected on DV) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                  PAYEE TIN / EMPLOYEE NO.
                </label>
                <input
                  type="text"
                  value={dvDetails.tinOrEmployeeNo}
                  onChange={(e) =>
                    handleDvDetailsChange({
                      ...dvDetails,
                      tinOrEmployeeNo: e.target.value,
                    })
                  }
                  placeholder="000-000-000-000"
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                  PAYEE ADDRESS
                </label>
                <input
                  type="text"
                  value={dvDetails.address}
                  onChange={(e) =>
                    handleDvDetailsChange({
                      ...dvDetails,
                      address: e.target.value,
                    })
                  }
                  placeholder="Street, Barangay, Municipality/City, Province"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                />
              </div>
            </div>

            {status === 'Cleared' && (
              <div className="max-w-xs">
                <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                  CLEARED DATE
                </label>
                <input
                  type="date"
                  value={clearedDate}
                  onChange={(e) => setClearedDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
            )}

            {/* Row 3: Particulars & Procurement Tax Computation (COA GAM) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-bold text-slate-600 tracking-wider uppercase">
                  PARTICULARS / PURPOSE
                </label>
                <button
                  type="button"
                  onClick={handleToggleTaxCalc}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition flex items-center gap-1.5 cursor-pointer ${
                    showTaxCalc
                      ? 'bg-[#7B1113] text-white border-[#7B1113]'
                      : 'bg-amber-50 text-amber-950 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  <Calculator className={`w-3.5 h-3.5 ${showTaxCalc ? 'text-amber-300' : 'text-amber-800'}`} />
                  <span>{showTaxCalc ? 'Hide Tax Computation' : 'Tax Computation (COA GAM)'}</span>
                </button>
              </div>

              <textarea
                rows={4}
                value={particulars}
                onChange={(e) => setParticulars(e.target.value)}
                placeholder="Chalk, markers and manila paper"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
              />

              {showTaxCalc && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Procurement Withholding Tax Calculator
                      </h4>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        Updated BIR / EOPT Act (RA 11976) &amp; COA GAM guidelines for Goods &amp; Services (BIR Form 2307).
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Supplier Tax Status
                      </label>
                      <select
                        value={taxSupplierStatus}
                        onChange={(e) => setTaxSupplierStatus(e.target.value as SupplierTaxStatus)}
                        className="w-full px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        <option value="VAT">VAT-Registered (5% VAT)</option>
                        <option value="NON_VAT">Non-VAT / Exempt (3% % Tax)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        Procurement Type
                      </label>
                      <select
                        value={taxProcurementType}
                        onChange={(e) => setTaxProcurementType(e.target.value as ProcurementType)}
                        className="w-full px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        <option value="Goods">Goods (1% EWT)</option>
                        <option value="Services">Services (2% EWT)</option>
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-bold text-slate-600 uppercase">
                          Gross Amount (₱)
                        </label>
                        {amount && (
                          <button
                            type="button"
                            onClick={() => setTaxGrossAmount(amount)}
                            className="text-[10px] font-semibold text-[#7B1113] hover:underline cursor-pointer"
                          >
                            Use Check Amt
                          </button>
                        )}
                      </div>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={taxGrossAmount}
                        onChange={(e) => setTaxGrossAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-2.5 py-2 text-xs font-mono font-semibold rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>

                  {/* Live Tax Breakdown */}
                  <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs space-y-1.5 tabular-nums">
                    <div className="flex justify-between text-slate-700">
                      <span>Gross Amount</span>
                      <span className="font-mono font-semibold">
                        {formatCurrency(taxResult.grossAmount)}
                      </span>
                    </div>
                    {taxSupplierStatus === 'VAT' && (
                      <div className="flex justify-between text-slate-600">
                        <span>Tax Base (Gross ÷ 1.12)</span>
                        <span className="font-mono">{formatCurrency(taxResult.taxBase)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-red-700">
                      <span>Less: {taxResult.businessTaxLabel}</span>
                      <span className="font-mono">-{formatCurrency(taxResult.businessTaxAmount)}</span>
                    </div>
                    <div className="flex justify-between text-red-700">
                      <span>Less: {taxResult.ewtLabel}</span>
                      <span className="font-mono">-{formatCurrency(taxResult.ewtAmount)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-red-800 border-t border-slate-100 pt-1.5">
                      <span>Total Tax Withheld</span>
                      <span className="font-mono">-{formatCurrency(taxResult.totalTaxWithheld)}</span>
                    </div>
                    <div className="flex justify-between font-extrabold text-sm text-emerald-800 border-t border-slate-200 pt-1.5">
                      <span>Net Amount Payable</span>
                      <span className="font-mono">{formatCurrency(taxResult.netAmountPayable)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleInsertTaxIntoParticulars}
                      className="px-3.5 py-1.5 rounded-lg bg-[#7B1113] hover:bg-[#5B0B0E] text-white text-xs font-semibold transition cursor-pointer"
                    >
                      Insert Tax Computation in Particulars
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyNetAmount}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition cursor-pointer"
                    >
                      Set Check Amount to Net Payable
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Row 4: Remarks */}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                REMARKS
              </label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Optional — e.g. audit notes"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
              />
            </div>

            {/* DV Data: Accounting Entry (Auto UACS Code reflection) */}
            <AccountingEntryEditor
              entries={dvDetails.accountingEntries}
              onChange={(next) =>
                handleDvDetailsChange({ ...dvDetails, accountingEntries: next })
              }
              title="DV Data — Accounting Entry (Box B)"
            />

            {/* Form Actions */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              {isDivisionAuditor ? (
                <span className="px-4 py-2.5 rounded-lg bg-slate-100 text-slate-500 text-xs font-semibold border border-slate-200">
                  Check Issuance Disabled (Division Audit Mode)
                </span>
              ) : (
                <>
                  <button
                    type="submit"
                    disabled={cannotProceed}
                    className="px-5 py-2.5 rounded-lg bg-[#7B1113] hover:bg-[#5B0B0E] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-sm font-semibold transition flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <Save className="w-4 h-4 text-amber-300" />
                    <span>Save Check</span>
                  </button>
                  <button
                    type="button"
                    disabled={cannotProceed}
                    onClick={handleSaveAndOpenDv}
                    className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-sm font-semibold transition flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-amber-300" />
                    <span>Save &amp; Print DV</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setActiveView('dv')}
                className="px-4 py-2.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-sm font-semibold transition flex items-center gap-2 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-amber-800" />
                <span>Preview DV</span>
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition cursor-pointer"
              >
                {isDivisionAuditor ? 'Back' : 'Cancel'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Auto-Generated COA GAM Appendix 32 Disbursement Voucher View */}
      {activeView === 'dv' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 print:border-0 print:rounded-none print:shadow-none print:p-0">
          <DisbursementVoucher
            check={draftCheck}
            settings={effectiveSettings}
            details={dvDetails}
            onDetailsChange={handleDvDetailsChange}
            readOnly={isDivisionAuditor}
          />
          <div className="no-print mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveView('form')}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition cursor-pointer"
            >
              Back to Check Form
            </button>
            {!isDivisionAuditor && (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={cannotProceed}
                  onClick={handleSaveAndOpenDv}
                  className="px-5 py-2 rounded-lg bg-[#7B1113] hover:bg-[#5B0B0E] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-sm font-semibold transition flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4 text-amber-300" />
                  <span>Save Check &amp; DV</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
