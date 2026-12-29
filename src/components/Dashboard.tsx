import React, { useMemo } from 'react';
import { FundBalanceSummary, Check, UserRole, SchoolSettings, Funding } from '../types';
import { formatCurrency } from '../utils/formatters';
import { calculateMooeSubBalances } from '../utils/storage';
import { ShieldAlert, Plus, ChevronRight, Settings as SettingsIcon } from 'lucide-react';

interface DashboardProps {
  balances: Record<string, FundBalanceSummary>;
  checks: Check[];
  fundings?: Funding[];
  settings?: SchoolSettings;
  systemMode?: 'demo' | 'production';
  userRole?: UserRole;
  onNavigateToNewCheck: (fund?: string) => void;
  onNavigateToChecks: (fund?: string) => void;
  onNavigateToFundings?: () => void;
  onNavigateToSettings?: () => void;
  onToggleSystemMode?: (mode?: 'demo' | 'production') => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  balances,
  checks,
  fundings = [],
  settings,
  userRole = 'admin',
  onNavigateToNewCheck,
  onNavigateToChecks,
  onNavigateToSettings,
}) => {
  const isDivisionAuditor = userRole === 'admin' || userRole === 'monitor';
  const isSchoolProfileIncomplete =
    !isDivisionAuditor &&
    (!settings?.schoolName?.trim() ||
      !settings?.schoolId?.trim() ||
      !settings?.district?.trim() ||
      !settings?.disbursingOfficer?.trim() ||
      !settings?.schoolHead?.trim() ||
      !settings?.logoUrl);
  const funds = [
    {
      code: 'MOOE',
      gradient: 'from-[#1e6091] to-[#124268]',
      accentBg: 'bg-[#0284c7]',
      accentDot: 'bg-[#38bdf8]',
      badgeBg: 'bg-white/20 text-white',
    },
    {
      code: 'SIIF',
      gradient: 'from-[#1e824c] to-[#145a32]',
      accentBg: 'bg-[#16a34a]',
      accentDot: 'bg-[#4ade80]',
      badgeBg: 'bg-white/20 text-white',
    },
    {
      code: 'SBFP',
      gradient: 'from-[#d48806] to-[#b77405]',
      accentBg: 'bg-[#d97706]',
      accentDot: 'bg-[#fbbf24]',
      badgeBg: 'bg-white/20 text-white',
    },
    {
      code: 'SBFP-OPEX',
      gradient: 'from-[#793c8a] to-[#592867]',
      accentBg: 'bg-[#9333ea]',
      accentDot: 'bg-[#c084fc]',
      badgeBg: 'bg-white/20 text-white',
    },
  ];

  // Calculate totals
  const grandTotalReceived = Object.values(balances).reduce(
    (sum, b) => sum + (b?.received || 0),
    0
  );
  const totalAvailableBalance = Object.values(balances).reduce(
    (sum, b) => sum + (b?.balance || 0),
    0
  );

  // Real-time MOOE sub-category balances for ES, JHS, and SHS
  const mooeSubBalances = useMemo(() => {
    return calculateMooeSubBalances(fundings, checks);
  }, [fundings, checks]);

  // Dynamic current month or latest check month
  const now = new Date();
  const currentMonthStr = checks.length > 0 && checks[0].checkDate
    ? checks[0].checkDate.slice(0, 7)
    : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  const currentMonthLabel = (() => {
    try {
      const [y, m] = currentMonthStr.split('-');
      const d = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
      return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase();
    } catch {
      return 'CURRENT MONTH';
    }
  })();

  const monthChecks = checks.filter(
    (c) => c.checkDate?.startsWith(currentMonthStr) && !c.isArchived
  );
  const activeMonthChecks = monthChecks.filter((c) => c.status !== 'Cancelled');
  const monthCount = activeMonthChecks.length;
  const monthTotalAmount = activeMonthChecks.reduce((sum, c) => sum + c.amount, 0);

  // Month breakdown by fund
  const monthByFund: Record<string, number> = {
    MOOE: 0,
    SIIF: 0,
    SBFP: 0,
    'SBFP-OPEX': 0,
  };
  activeMonthChecks.forEach((c) => {
    if (monthByFund[c.fund] !== undefined) {
      monthByFund[c.fund] += c.amount;
    }
  });

  return (
    <div className="space-y-6">
      {/* Division Audit Mode Banner */}
      {isDivisionAuditor ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="p-2 sm:p-2.5 rounded-xl bg-amber-200 text-[#7B1113] font-bold shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-amber-950">
                  {userRole === 'admin' ? 'System Administrator' : 'Division Monitor'} — Division-Wide Financial Status Audit Access
                </h3>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#7B1113] text-amber-200">
                  Read-Only Mode
                </span>
              </div>
              <p className="text-xs text-amber-900/90 mt-0.5">
                {userRole === 'admin' ? 'System Administrators' : 'Division Monitors'} have authority to monitor financial status and reports across all schools in SDO Sarangani. <strong>Modifications to financial ledgers and check records are strictly restricted</strong> to designated School Disbursing Officers.
              </p>
            </div>
          </div>
        </div>
      ) : isSchoolProfileIncomplete ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="p-2 sm:p-2.5 rounded-xl bg-amber-200 text-[#7B1113] font-bold shrink-0">
              <SettingsIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-amber-950">
                  Complete Your School Information, Official Logo &amp; Report Signatories
                </h3>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#7B1113] text-amber-200">
                  Action Required
                </span>
              </div>
              <p className="text-xs text-amber-900/90 mt-0.5">
                Every School User must maintain their own unique School Name, School ID, Official School Logo, and Official Report Signatories. Update your school profile before issuing checks or printing reports.
              </p>
            </div>
          </div>
          {onNavigateToSettings && (
            <button
              type="button"
              onClick={onNavigateToSettings}
              className="px-4 py-2 rounded-lg bg-[#7B1113] hover:bg-[#5B0B0E] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
            >
              <SettingsIcon className="w-3.5 h-3.5 text-amber-300" />
              <span>Edit School Info &amp; Logo</span>
            </button>
          )}
        </div>
      ) : null}

      {/* Section Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2">
          <span>💰</span> Fund Balances Breakdown
        </h2>
        {!isDivisionAuditor && (
          <button
            onClick={() => onNavigateToNewCheck()}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#7B1113] hover:bg-[#5B0B0E] text-white transition shadow-xs"
          >
            + Issue Check
          </button>
        )}
      </div>

      {/* 4 Fund Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 min-w-0">
        {funds.map((f) => {
          const data = balances[f.code] || {
            fund: f.code,
            received: 0,
            cleared: 0,
            pending: 0,
            balance: 0,
            utilizedPercent: 0,
          };

          return (
            <div
              key={f.code}
              className={`rounded-2xl bg-gradient-to-b ${f.gradient} text-white shadow-md overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5 min-w-0`}
            >
              {/* Card Header & Body */}
              <div className="p-4 sm:p-4.5 space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-2 py-0.5 rounded shrink-0 ${f.badgeBg}`}
                  >
                    <span className={`w-2 h-2 rounded-xs ${f.accentDot}`} />
                    {f.code}
                  </span>
                  <button
                    onClick={() => onNavigateToChecks(f.code)}
                    title={`View ${f.code} checks`}
                    className="text-[11px] text-white/80 hover:text-white underline cursor-pointer shrink-0"
                  >
                    View checks
                  </button>
                </div>

                <div className="min-w-0">
                  <div
                    className="text-xl sm:text-2xl font-extrabold tracking-tight truncate font-mono"
                    title={formatCurrency(data.balance)}
                  >
                    {formatCurrency(data.balance)}
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-white/90 pt-1 min-w-0">
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-white/80 shrink-0">Received</span>
                    <span className="font-semibold text-right truncate font-mono">
                      {formatCurrency(data.received)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-white/80 shrink-0">Cleared</span>
                    <span className="font-semibold text-right truncate font-mono">
                      {formatCurrency(data.cleared)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-white/80 shrink-0">Pending (Issued)</span>
                    <span className="font-semibold text-right truncate font-mono">
                      {formatCurrency(data.pending)}
                    </span>
                  </div>
                </div>

                {/* Utilization Progress Bar */}
                <div className="pt-2">
                  <div className="flex justify-between text-[11px] font-medium text-white/90 mb-1">
                    <span>{data.utilizedPercent.toFixed(1)}% utilized</span>
                  </div>
                  <div className="w-full bg-black/25 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-white h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(0, data.utilizedPercent))}%` }}
                    />
                  </div>
                </div>

                {/* Real-Time MOOE Sub-Category Balances (ES, JHS, SHS) */}
                {f.code === 'MOOE' && (
                  <div className="pt-2.5 border-t border-white/20 space-y-1.5">
                    <div className="flex items-center justify-between text-[10.5px] font-extrabold uppercase tracking-wider text-sky-200">
                      <span>Sub-Category Balances</span>
                      <span className="text-[9.5px] font-semibold text-sky-100/80">Available</span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      {/* ES Sub-Balance */}
                      <div className="bg-black/25 rounded-lg p-1.5 border border-white/10 hover:bg-black/35 transition">
                        <div className="text-[10px] font-black text-sky-200 uppercase">ES</div>
                        <div
                          className="text-xs sm:text-[13px] font-black text-white font-mono truncate"
                          title={`Available: ${formatCurrency(mooeSubBalances.ES.balance)} (Received: ${formatCurrency(mooeSubBalances.ES.received)})`}
                        >
                          {formatCurrency(mooeSubBalances.ES.balance)}
                        </div>
                        <div className="text-[9px] text-white/70 truncate mt-0.5">
                          Rec: {formatCurrency(mooeSubBalances.ES.received)}
                        </div>
                      </div>

                      {/* JHS Sub-Balance */}
                      <div className="bg-black/25 rounded-lg p-1.5 border border-white/10 hover:bg-black/35 transition">
                        <div className="text-[10px] font-black text-sky-200 uppercase">JHS</div>
                        <div
                          className="text-xs sm:text-[13px] font-black text-white font-mono truncate"
                          title={`Available: ${formatCurrency(mooeSubBalances.JHS.balance)} (Received: ${formatCurrency(mooeSubBalances.JHS.received)})`}
                        >
                          {formatCurrency(mooeSubBalances.JHS.balance)}
                        </div>
                        <div className="text-[9px] text-white/70 truncate mt-0.5">
                          Rec: {formatCurrency(mooeSubBalances.JHS.received)}
                        </div>
                      </div>

                      {/* SHS Sub-Balance */}
                      <div className="bg-black/25 rounded-lg p-1.5 border border-white/10 hover:bg-black/35 transition">
                        <div className="text-[10px] font-black text-sky-200 uppercase">SHS</div>
                        <div
                          className="text-xs sm:text-[13px] font-black text-white font-mono truncate"
                          title={`Available: ${formatCurrency(mooeSubBalances.SHS.balance)} (Received: ${formatCurrency(mooeSubBalances.SHS.received)})`}
                        >
                          {formatCurrency(mooeSubBalances.SHS.balance)}
                        </div>
                        <div className="text-[9px] text-white/70 truncate mt-0.5">
                          Rec: {formatCurrency(mooeSubBalances.SHS.received)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Card Footer Bar */}
              <div className="bg-black/20 px-4 py-2 flex justify-between items-center gap-2 text-xs border-t border-white/10 font-medium min-w-0">
                <span className="text-white/80 shrink-0">Available Balance</span>
                <span className="font-bold text-white truncate font-mono">
                  {formatCurrency(data.balance)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Dedicated MOOE Sub-Category Breakdown & Ledger Ribbon */}
      <div className="bg-white rounded-2xl border border-sky-200 shadow-xs p-5 space-y-4 min-w-0">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <span className="p-2 sm:p-2.5 rounded-xl bg-sky-100 text-[#0369a1] font-bold text-base sm:text-lg shrink-0">
              🏫
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  MOOE Sub-Category Balances &amp; Fund Utilization
                </h3>
                <span className="text-[10px] sm:text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-sky-100 text-[#0369a1] border border-sky-200 uppercase">
                  ES • JHS • SHS
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Segregated MOOE balance and check disbursement tracking for Elementary, Junior High, and Senior High School levels
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateToChecks('MOOE')}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#0369a1] transition flex items-center gap-1 cursor-pointer"
            >
              <span>View MOOE Checks</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            {!isDivisionAuditor && (
              <button
                type="button"
                onClick={() => onNavigateToNewCheck('MOOE')}
                className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Issue MOOE Check</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Sub-Category Cards: ES, JHS, SHS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* ES: Elementary School */}
          <div className="rounded-xl border border-sky-200/90 bg-gradient-to-b from-sky-50/60 via-white to-white p-4 space-y-3 shadow-2xs hover:border-sky-300 transition">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-md bg-[#0284c7] text-white text-xs font-extrabold tracking-wide">
                ES
              </span>
              <span className="text-[11px] font-semibold text-slate-500">Elementary School</span>
            </div>
            <div>
              <div className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
                Available MOOE Balance
              </div>
              <div className="text-2xl font-black text-[#0369a1] font-mono tracking-tight mt-0.5">
                {formatCurrency(mooeSubBalances.ES.balance)}
              </div>
            </div>
            <div className="space-y-1.5 text-xs pt-2 border-t border-slate-100">
              <div className="flex justify-between text-slate-600">
                <span>Received Allocations:</span>
                <span className="font-semibold font-mono text-slate-800">{formatCurrency(mooeSubBalances.ES.received)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Cleared Checks:</span>
                <span className="font-semibold font-mono text-slate-800">{formatCurrency(mooeSubBalances.ES.cleared)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Pending (Issued):</span>
                <span className="font-semibold font-mono text-slate-800">{formatCurrency(mooeSubBalances.ES.pending)}</span>
              </div>
              <div className="flex justify-between text-slate-700 pt-1.5 border-t border-slate-100 font-bold">
                <span>Fund Utilization:</span>
                <span className="text-[#0369a1]">{mooeSubBalances.ES.utilizedPercent.toFixed(1)}%</span>
              </div>
            </div>
          </div>

          {/* JHS: Junior High School */}
          <div className="rounded-xl border border-sky-200/90 bg-gradient-to-b from-sky-50/60 via-white to-white p-4 space-y-3 shadow-2xs hover:border-sky-300 transition">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-md bg-[#0369a1] text-white text-xs font-extrabold tracking-wide">
                JHS
              </span>
              <span className="text-[11px] font-semibold text-slate-500">Junior High School</span>
            </div>
            <div>
              <div className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
                Available MOOE Balance
              </div>
              <div className="text-2xl font-black text-[#0369a1] font-mono tracking-tight mt-0.5">
                {formatCurrency(mooeSubBalances.JHS.balance)}
              </div>
            </div>
            <div className="space-y-1.5 text-xs pt-2 border-t border-slate-100">
              <div className="flex justify-between text-slate-600">
                <span>Received Allocations:</span>
                <span className="font-semibold font-mono text-slate-800">{formatCurrency(mooeSubBalances.JHS.received)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Cleared Checks:</span>
                <span className="font-semibold font-mono text-slate-800">{formatCurrency(mooeSubBalances.JHS.cleared)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Pending (Issued):</span>
                <span className="font-semibold font-mono text-slate-800">{formatCurrency(mooeSubBalances.JHS.pending)}</span>
              </div>
              <div className="flex justify-between text-slate-700 pt-1.5 border-t border-slate-100 font-bold">
                <span>Fund Utilization:</span>
                <span className="text-[#0369a1]">{mooeSubBalances.JHS.utilizedPercent.toFixed(1)}%</span>
              </div>
            </div>
          </div>

          {/* SHS: Senior High School */}
          <div className="rounded-xl border border-sky-200/90 bg-gradient-to-b from-sky-50/60 via-white to-white p-4 space-y-3 shadow-2xs hover:border-sky-300 transition">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-md bg-[#075985] text-white text-xs font-extrabold tracking-wide">
                SHS
              </span>
              <span className="text-[11px] font-semibold text-slate-500">Senior High School</span>
            </div>
            <div>
              <div className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">
                Available MOOE Balance
              </div>
              <div className="text-2xl font-black text-[#0369a1] font-mono tracking-tight mt-0.5">
                {formatCurrency(mooeSubBalances.SHS.balance)}
              </div>
            </div>
            <div className="space-y-1.5 text-xs pt-2 border-t border-slate-100">
              <div className="flex justify-between text-slate-600">
                <span>Received Allocations:</span>
                <span className="font-semibold font-mono text-slate-800">{formatCurrency(mooeSubBalances.SHS.received)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Cleared Checks:</span>
                <span className="font-semibold font-mono text-slate-800">{formatCurrency(mooeSubBalances.SHS.cleared)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Pending (Issued):</span>
                <span className="font-semibold font-mono text-slate-800">{formatCurrency(mooeSubBalances.SHS.pending)}</span>
              </div>
              <div className="flex justify-between text-slate-700 pt-1.5 border-t border-slate-100 font-bold">
                <span>Fund Utilization:</span>
                <span className="text-[#0369a1]">{mooeSubBalances.SHS.utilizedPercent.toFixed(1)}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Grand Total Strip */}
      <div className="bg-gradient-to-r from-[#56090B] via-[#6D0E10] to-[#7B1113] border border-amber-500/25 text-white rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 min-w-0">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-amber-200/90 tracking-wider uppercase">
            Grand Total Received
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-0.5 truncate font-mono">
            {formatCurrency(grandTotalReceived)}
          </div>
        </div>

        <div className="sm:text-right min-w-0">
          <div className="text-[11px] font-semibold text-slate-300 tracking-wider uppercase">
            Available Balance
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-0.5 truncate font-mono">
            {formatCurrency(totalAvailableBalance)}
          </div>
        </div>
      </div>

      {/* This Month Section */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4 min-w-0">
        <div className="flex items-center gap-2 text-slate-800 font-bold text-base md:text-lg">
          <span>📅</span> This Month
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 items-center min-w-0">
          {/* Month Summary text */}
          <div className="xl:col-span-1 space-y-0.5 border-b xl:border-b-0 xl:border-r border-slate-200 pb-3 xl:pb-0 pr-2 min-w-0">
            <div className="text-xs font-extrabold text-slate-700 tracking-wider uppercase truncate">
              {currentMonthLabel} — CHECKS {monthCount}
            </div>
            <div className="text-xs text-slate-500 font-medium truncate">
              Total: <span className="font-mono font-bold text-slate-800">{formatCurrency(monthTotalAmount)}</span> <span className="text-[11px]">(excl. cancelled)</span>
            </div>
          </div>

          {/* 4 Fund mini blocks */}
          <div className="xl:col-span-4 grid grid-cols-2 sm:grid-cols-4 gap-3 min-w-0">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                <span className="w-2.5 h-2.5 rounded-xs shrink-0 bg-[#0284c7]" />
                <span className="truncate">MOOE</span>
              </div>
              <div className="text-sm md:text-base font-bold text-slate-900 truncate font-mono">
                {formatCurrency(monthByFund.MOOE || 0)}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                <span className="w-2.5 h-2.5 rounded-xs shrink-0 bg-[#16a34a]" />
                <span className="truncate">SIIF</span>
              </div>
              <div className="text-sm md:text-base font-bold text-slate-900 truncate font-mono">
                {formatCurrency(monthByFund.SIIF || 0)}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                <span className="w-2.5 h-2.5 rounded-xs shrink-0 bg-[#d97706]" />
                <span className="truncate">SBFP</span>
              </div>
              <div className="text-sm md:text-base font-bold text-slate-900 truncate font-mono">
                {formatCurrency(monthByFund.SBFP || 0)}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                <span className="w-2.5 h-2.5 rounded-xs shrink-0 bg-[#9333ea]" />
                <span className="truncate">SBFP-OPEX</span>
              </div>
              <div className="text-sm md:text-base font-bold text-slate-900 truncate font-mono">
                {formatCurrency(monthByFund['SBFP-OPEX'] || 0)}
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};
