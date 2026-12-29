import React, { useState, useEffect, useMemo } from 'react';
import { Check, UserRole, SchoolSettings } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { loadSettings, loadDvDetails } from '../utils/storage';
import { DisbursementVoucherModal, createDefaultDvDetails } from './DisbursementVoucher';
import { Search, Check as CheckIcon, Pencil, Trash2, FileText } from 'lucide-react';

interface AllChecksProps {
  checks: Check[];
  userRole?: UserRole;
  settings?: SchoolSettings;
  onEditCheck: (check: Check) => void;
  onDeleteCheck: (id: string) => void;
  onToggleCleared: (check: Check) => void;
  onMarkCancelled: (check: Check) => void;
  selectedFundFilter?: string;
  initialDvCheck?: Check | null;
  onClearInitialDvCheck?: () => void;
  showToast?: (message: string, type: 'error' | 'success' | 'warning') => void;
}

export const AllChecks: React.FC<AllChecksProps> = ({
  checks,
  userRole = 'user',
  settings,
  onEditCheck,
  onDeleteCheck,
  onToggleCleared,
  selectedFundFilter,
  initialDvCheck,
  onClearInitialDvCheck,
  showToast,
}) => {
  const isDivisionAuditor = userRole === 'admin' || userRole === 'monitor';
  const effectiveSettings = useMemo(() => settings || loadSettings(), [settings]);
  const [activeDvCheck, setActiveDvCheck] = useState<Check | null>(initialDvCheck || null);

  useEffect(() => {
    if (initialDvCheck) {
      setActiveDvCheck(initialDvCheck);
    }
  }, [initialDvCheck]);

  const handleCloseDvModal = () => {
    setActiveDvCheck(null);
    if (onClearInitialDvCheck) onClearInitialDvCheck();
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [fundFilter, setFundFilter] = useState<string>(selectedFundFilter || 'ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Filter checks (excluding archived ones from active list)
  const activeChecks = checks.filter((c) => !c.isArchived);

  const filteredChecks = activeChecks.filter((c) => {
    // Search
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      c.checkNo.toLowerCase().includes(q) ||
      c.dvNo.toLowerCase().includes(q) ||
      c.payee.toLowerCase().includes(q) ||
      c.particulars.toLowerCase().includes(q) ||
      (c.remarks && c.remarks.toLowerCase().includes(q));

    // Fund
    // Fund matching including MOOE sub-categories
    let matchesFund = true;
    if (fundFilter === 'ALL') {
      matchesFund = true;
    } else if (fundFilter === 'MOOE') {
      matchesFund = c.fund === 'MOOE';
    } else if (fundFilter === 'MOOE-ES') {
      matchesFund = c.fund === 'MOOE' && c.mooeCategory === 'ES';
    } else if (fundFilter === 'MOOE-JHS') {
      matchesFund = c.fund === 'MOOE' && c.mooeCategory === 'JHS';
    } else if (fundFilter === 'MOOE-SHS') {
      matchesFund = c.fund === 'MOOE' && c.mooeCategory === 'SHS';
    } else {
      matchesFund = c.fund === fundFilter;
    }

    // Status
    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;

    return matchesSearch && matchesFund && matchesStatus;
  });

  const fundBadgeStyles: Record<string, { bg: string; text: string }> = {
    MOOE: { bg: 'bg-[#e0f2fe]', text: 'text-[#0369a1]' },
    SIIF: { bg: 'bg-[#dcfce7]', text: 'text-[#15803d]' },
    SBFP: { bg: 'bg-[#fef3c7]', text: 'text-[#b45309]' },
    'SBFP-OPEX': { bg: 'bg-[#f3e8ff]', text: 'text-[#7e22ce]' },
  };

  return (
    <div className="space-y-4">
      {/* Container Card */}
      <div className={`bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 md:p-6 space-y-4 ${activeDvCheck ? 'no-print' : ''}`}>
        {/* Title */}
        <div className="flex items-center justify-between">
          <h2 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2">
            <span>📋</span> All Checks
          </h2>
          <span className="text-xs text-slate-500 font-semibold">
            {filteredChecks.length} of {activeChecks.length} checks
          </span>
        </div>

        {/* Filters bar */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          {/* Search box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search check #, DV #, payee..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            />
          </div>

          {/* Fund Filter with MOOE sub-categories */}
          <select
            value={fundFilter}
            onChange={(e) => setFundFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium"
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

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium"
          >
            <option value="ALL">All Status</option>
            <option value="Issued">Issued</option>
            <option value="Cleared">Cleared</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        {/* Division Auditor Read-Only Notice */}
        {isDivisionAuditor && (
          <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-3 flex items-center justify-between gap-3 text-xs text-amber-950">
            <div className="flex items-center gap-2">
              <span className="text-base">🔒</span>
              <span>
                <strong>{userRole === 'admin' ? 'System Administrator' : 'Division Monitor'} Audit Mode:</strong> You can inspect, search, and review all checks across Division records. Check issuance, modification, clearance, and cancellation are restricted to School Disbursing Officers.
              </span>
            </div>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-200 text-[#7B1113] shrink-0">
              Read-Only
            </span>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse min-w-[950px]">
            <thead>
              <tr className="bg-[#5B0B0E] text-white text-[11px] font-bold tracking-wider uppercase border-b border-amber-500/20">
                <th className="py-3 px-3">DV NO.</th>
                <th className="py-3 px-3">CHECK #</th>
                <th className="py-3 px-3">CHECK DATE</th>
                <th className="py-3 px-3">FUND</th>
                <th className="py-3 px-3">PAYEE</th>
                <th className="py-3 px-4">PARTICULARS</th>
                <th className="py-3 px-3 text-right">AMOUNT</th>
                <th className="py-3 px-3 text-center">STATUS</th>
                <th className="py-3 px-3">REMARKS</th>
                <th className="py-3 px-3 text-center">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs text-slate-800">
              {filteredChecks.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400 font-medium">
                    No checks found matching filters.
                  </td>
                </tr>
              ) : (
                filteredChecks.map((check) => {
                  const badge = fundBadgeStyles[check.fund] || {
                    bg: 'bg-slate-100',
                    text: 'text-slate-800',
                  };

                  const isCancelled = check.status === 'Cancelled';

                  return (
                    <tr
                      key={check.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isCancelled ? 'bg-slate-50/50 opacity-80' : ''
                      }`}
                    >
                      <td className="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">
                        {check.dvNo}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700 whitespace-nowrap">
                        {check.checkNo}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                        {formatDate(check.checkDate)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${badge.bg} ${badge.text}`}
                        >
                          <span>{check.fund}</span>
                          {check.fund === 'MOOE' && check.mooeCategory && (
                            <span className="px-1.5 py-0.2 rounded-xs bg-[#0369a1] text-white text-[10px] font-extrabold tracking-wide">
                              {check.mooeCategory}
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900 max-w-[180px] truncate">
                        {check.payee}
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-[220px] truncate">
                        {check.particulars}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-bold whitespace-nowrap ${
                          isCancelled ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {formatCurrency(check.amount)}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {check.status === 'Issued' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#fef3c7] text-[#b45309]">
                            <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
                            Issued
                          </span>
                        )}
                        {check.status === 'Cleared' && (
                          <div className="flex flex-col items-center">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#dcfce7] text-[#15803d]">
                              <span className="w-2 h-2 rounded-full bg-[#22c55e]" />
                              Cleared
                            </span>
                            {check.clearedDate && (
                              <span className="text-[10px] text-slate-500 mt-0.5">
                                {formatDate(check.clearedDate)}
                              </span>
                            )}
                          </div>
                        )}
                        {check.status === 'Cancelled' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#fee2e2] text-[#b91c1c]">
                            <span className="w-2 h-2 rounded-full bg-[#ef4444]" />
                            Cancelled
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-500 text-[11px] max-w-[160px] truncate">
                        {check.remarks || '—'}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setActiveDvCheck(check)}
                            title="View / Print Disbursement Voucher (Appendix 32)"
                            className="p-1.5 rounded-md bg-[#7B1113] hover:bg-[#5B0B0E] text-white transition cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-amber-300" />
                          </button>
                          {!isDivisionAuditor && (
                            <>
                              {check.status === 'Issued' && (
                                <button
                                  onClick={() => onToggleCleared(check)}
                                  title="Mark as Cleared"
                                  className="p-1.5 rounded-md bg-[#16a34a] hover:bg-[#15803d] text-white transition cursor-pointer"
                                >
                                  <CheckIcon className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                onClick={() => onEditCheck(check)}
                                title="Edit Check"
                                className="p-1.5 rounded-md bg-[#f59e0b] hover:bg-[#d97706] text-white transition cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => onDeleteCheck(check.id)}
                                title="Delete Check"
                                className="p-1.5 rounded-md bg-[#ef4444] hover:bg-[#dc2626] text-white transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {activeDvCheck && (
        <DisbursementVoucherModal
          check={activeDvCheck}
          settings={effectiveSettings}
          readOnly={isDivisionAuditor}
          initialDetails={createDefaultDvDetails(
            activeDvCheck,
            effectiveSettings,
            loadDvDetails(activeDvCheck.id)
          )}
          onClose={handleCloseDvModal}
          onSaved={() => {
            if (showToast) {
              showToast(`Disbursement Voucher ${activeDvCheck.dvNo} saved`, 'success');
            }
          }}
        />
      )}
    </div>
  );
};
