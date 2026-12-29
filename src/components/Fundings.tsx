import React, { useState, useMemo } from 'react';
import { Funding, Check, FundCode, UserRole, MooeCategory } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { calculatePerFundingBalances } from '../utils/storage';
import { Save, Pencil, Trash2, ShieldCheck } from 'lucide-react';

interface FundingsProps {
  fundings: Funding[];
  checks?: Check[];
  userRole?: UserRole;
  onAddFunding: (funding: Funding) => void;
  onUpdateFunding: (funding: Funding) => void;
  onDeleteFunding: (id: string) => void;
  showToast: (message: string, type: 'error' | 'success' | 'warning') => void;
}

export const Fundings: React.FC<FundingsProps> = ({
  fundings,
  checks = [],
  userRole = 'user',
  onAddFunding,
  onUpdateFunding,
  onDeleteFunding,
  showToast,
}) => {
  const isDivisionAuditor = userRole === 'admin' || userRole === 'monitor';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fund, setFund] = useState<FundCode>('');
  const [mooeCategory, setMooeCategory] = useState<MooeCategory>('ES');
  const [dateReceived, setDateReceived] = useState<string>('2026-10-29');
  const [amount, setAmount] = useState<string>('');
  const [reference, setReference] = useState<string>('');

  const fundBadgeStyles: Record<string, { bg: string; text: string }> = {
    MOOE: { bg: 'bg-[#e0f2fe]', text: 'text-[#0369a1]' },
    SIIF: { bg: 'bg-[#dcfce7]', text: 'text-[#15803d]' },
    SBFP: { bg: 'bg-[#fef3c7]', text: 'text-[#b45309]' },
    'SBFP-OPEX': { bg: 'bg-[#f3e8ff]', text: 'text-[#7e22ce]' },
  };

  const totalFunding = fundings.reduce((sum, f) => sum + (Number(f.amount) || 0), 0);

  // Calculate disbursed and remaining balance for every saved funding
  // (explicitly linked checks first, FIFO fallback for legacy checks).
  const fundingBalances = useMemo(
    () => calculatePerFundingBalances(fundings, checks),
    [fundings, checks]
  );

  const totalDisbursed = useMemo(
    () =>
      fundings.reduce((sum, f) => sum + (fundingBalances[f.id]?.disbursed || 0), 0),
    [fundings, fundingBalances]
  );

  const totalBalance = useMemo(
    () =>
      fundings.reduce(
        (sum, f) => sum + (fundingBalances[f.id]?.balance ?? (Number(f.amount) || 0)),
        0
      ),
    [fundings, fundingBalances]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!fund) {
      showToast('Please select a fund', 'error');
      return;
    }
    if (!dateReceived) {
      showToast('Date received is required', 'error');
      return;
    }
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      showToast('Please enter a valid amount', 'error');
      return;
    }

    if (editingId) {
      const updated: Funding = {
        id: editingId,
        fund,
        mooeCategory: fund === 'MOOE' ? mooeCategory : undefined,
        dateReceived,
        amount: parsedAmount,
        reference: reference.trim(),
      };
      onUpdateFunding(updated);
      showToast('Funding updated successfully', 'success');
      setEditingId(null);
    } else {
      const newFunding: Funding = {
        id: `fund-${Date.now()}`,
        fund,
        mooeCategory: fund === 'MOOE' ? mooeCategory : undefined,
        dateReceived,
        amount: parsedAmount,
        reference: reference.trim() || `Deposit for ${fund}${fund === 'MOOE' ? ` (${mooeCategory})` : ''}`,
      };
      onAddFunding(newFunding);
      showToast('Funding added successfully', 'success');
    }

    // Reset form
    setFund('');
    setMooeCategory('ES');
    setAmount('');
    setReference('');
  };

  const handleEdit = (f: Funding) => {
    setEditingId(f.id);
    setFund(f.fund);
    setMooeCategory(f.mooeCategory || 'ES');
    setDateReceived(f.dateReceived);
    setAmount(f.amount.toString());
    setReference(f.reference);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFund('');
    setMooeCategory('ES');
    setAmount('');
    setReference('');
  };

  return (
    <div className="space-y-6">
      {/* Add Funding Form or Division Auditor Read-Only Notice */}
      {isDivisionAuditor ? (
        <div className="bg-gradient-to-r from-amber-50/90 via-amber-50/50 to-white rounded-2xl border border-amber-200/90 shadow-xs p-6 md:p-7 flex items-start gap-4">
          <div className="p-3 rounded-xl bg-amber-100 text-amber-900 shrink-0 mt-0.5">
            <ShieldCheck className="w-6 h-6 text-amber-800" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-base md:text-lg font-bold text-amber-950">
                Division Audit Access (Read-Only Mode)
              </h2>
              <span className="px-2 py-0.5 text-[10px] font-extrabold uppercase rounded bg-amber-200 text-amber-900">
                {userRole === 'admin' ? 'System Administrator' : 'Division Monitor'}
              </span>
            </div>
            <p className="text-xs md:text-sm text-amber-900/90 leading-relaxed">
              {userRole === 'admin' ? 'System Administrators' : 'Division Monitors'} can view all school fundings, sub-allocations, and historical deposits across SDO Sarangani, but cannot add, edit, or delete financial records. Operational modifications are reserved for the assigned School Disbursing Officer.
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 md:p-7">
          <h2 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2 pb-4 border-b border-slate-100">
            <span>💰</span> {editingId ? 'Edit Funding' : 'Add Funding'}
          </h2>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className={`grid grid-cols-1 ${fund === 'MOOE' ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'} gap-4`}>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                  FUND *
                </label>
                <select
                  value={fund}
                  required
                  onChange={(e) => setFund(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-green-500 bg-white font-medium"
                >
                  <option value="">— Select Fund —</option>
                  <option value="MOOE">MOOE</option>
                  <option value="SIIF">SIIF</option>
                  <option value="SBFP">SBFP</option>
                  <option value="SBFP-OPEX">SBFP-OPEX</option>
                </select>
              </div>

              {fund === 'MOOE' && (
                <div className="animate-in fade-in duration-200">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-[#0369a1] tracking-wider uppercase">
                      SUB-CATEGORY *
                    </label>
                    <span className="text-[10px] text-slate-400 font-semibold">DepEd MOOE</span>
                  </div>
                  <select
                    value={mooeCategory}
                    onChange={(e) => setMooeCategory(e.target.value as MooeCategory)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-500 bg-sky-50/50 font-bold text-slate-800"
                  >
                    <option value="ES">ES (Elementary School)</option>
                    <option value="JHS">JHS (Junior High School)</option>
                    <option value="SHS">SHS (Senior High School)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                  DATE RECEIVED *
                </label>
                <input
                  type="date"
                  required
                  value={dateReceived}
                  onChange={(e) => setDateReceived(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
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
                  placeholder="e.g. 150000.00"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-green-500 bg-white font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                REFERENCE / REMARKS
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. DepEd release Q4 2026"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
              />
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#15803d] text-white text-sm font-semibold hover:bg-[#166534] transition flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{editingId ? 'Update Funding' : 'Save Funding'}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Funding History Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 md:p-7 space-y-4">
        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <span>📜</span> Funding History
        </h3>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-[#5B0B0E] text-white text-[11px] font-bold tracking-wider uppercase border-b border-amber-500/20">
                <th className="py-3 px-4">DATE</th>
                <th className="py-3 px-4">FUND</th>
                <th className="py-3 px-4">REFERENCE</th>
                <th className="py-3 px-4 text-right">AMOUNT</th>
                <th className="py-3 px-4 text-right">DISBURSED</th>
                <th className="py-3 px-4 text-right">BALANCE</th>
                <th className="py-3 px-4 text-center">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs text-slate-800">
              {fundings.map((f) => {
                const badge = fundBadgeStyles[f.fund] || {
                  bg: 'bg-slate-100',
                  text: 'text-slate-800',
                };
                const stats = fundingBalances[f.id] || {
                  disbursed: 0,
                  balance: Number(f.amount) || 0,
                };
                const isDepleted = stats.balance <= 0;
                return (
                  <tr key={f.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-700 whitespace-nowrap">
                      {formatDate(f.dateReceived)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${badge.bg} ${badge.text}`}
                      >
                        <span>{f.fund}</span>
                        {f.fund === 'MOOE' && f.mooeCategory && (
                          <span className="px-1.5 py-0.2 rounded-xs bg-[#0369a1] text-white text-[10px] font-extrabold tracking-wide">
                            {f.mooeCategory}
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-medium">
                      {f.reference || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 whitespace-nowrap tabular-nums">
                      {formatCurrency(f.amount)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-500 whitespace-nowrap tabular-nums">
                      {formatCurrency(stats.disbursed)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-extrabold whitespace-nowrap tabular-nums ${
                        isDepleted ? 'text-slate-400' : 'text-[#15803d]'
                      }`}
                    >
                      {formatCurrency(stats.balance)}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {isDivisionAuditor ? (
                        <span className="text-[11px] font-semibold text-slate-400 italic">
                          View Only
                        </span>
                      ) : (
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleEdit(f)}
                            title="Edit Funding"
                            className="p-1.5 rounded-md bg-[#f59e0b] hover:bg-[#d97706] text-white transition cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteFunding(f.id)}
                            title="Delete Funding"
                            className="p-1.5 rounded-md bg-[#ef4444] hover:bg-[#dc2626] text-white transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100/90 font-extrabold text-xs text-slate-900 border-t border-slate-300">
                <td colSpan={3} className="py-3 px-4 uppercase tracking-wider text-right">
                  TOTAL
                </td>
                <td className="py-3 px-4 text-right text-sm font-extrabold text-[#5B0B0E] tabular-nums whitespace-nowrap">
                  {formatCurrency(totalFunding)}
                </td>
                <td className="py-3 px-4 text-right text-sm font-bold text-slate-600 tabular-nums whitespace-nowrap">
                  {formatCurrency(totalDisbursed)}
                </td>
                <td className="py-3 px-4 text-right text-sm font-extrabold text-[#15803d] tabular-nums whitespace-nowrap">
                  {formatCurrency(totalBalance)}
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
