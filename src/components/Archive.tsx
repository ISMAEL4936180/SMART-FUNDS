import React, { useState } from 'react';
import { ArchiveRecord, Check, UserRole } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Package, RotateCcw, Eye, ChevronDown, ChevronUp } from 'lucide-react';

interface ArchiveProps {
  archives: ArchiveRecord[];
  checks: Check[];
  userRole?: UserRole;
  onRestoreArchive: (archiveId: string) => void;
  showToast: (message: string, type: 'error' | 'success' | 'warning') => void;
}

export const Archive: React.FC<ArchiveProps> = ({
  archives,
  checks,
  userRole = 'user',
  onRestoreArchive,
  showToast,
}) => {
  const isDivisionAuditor = userRole === 'admin' || userRole === 'monitor';
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const handleRestore = (arch: ArchiveRecord) => {
    if (isDivisionAuditor) {
      showToast('Division Auditors cannot restore or modify archived records', 'error');
      return;
    }
    onRestoreArchive(arch.id);
    showToast(`Unarchived ${arch.quarter} checks back to active list`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 md:p-8 space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <h2 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2">
            <span>📁</span> Archived Quarters
          </h2>
          <span className="text-xs text-slate-500 font-semibold">
            {archives.length} archived {archives.length === 1 ? 'period' : 'periods'}
          </span>
        </div>

        {archives.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <Package className="w-12 h-12 mx-auto text-slate-300 mb-2 stroke-1" />
            <p className="font-medium text-slate-600">No archived quarters yet.</p>
            <p className="text-xs text-slate-400 mt-1">
              You can archive completed quarters directly from the Quarterly Report tab.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {archives.map((arch) => {
              const isExpanded = expandedId === arch.id;
              const archivedChecks = checks.filter(
                (c) => arch.checkIds.includes(c.id) || c.archivedQuarter === arch.quarter
              );

              return (
                <div
                  key={arch.id}
                  className="rounded-xl border border-slate-200/90 bg-white hover:border-slate-300 transition shadow-2xs overflow-hidden"
                >
                  <div
                    onClick={() => toggleExpand(arch.id)}
                    className="p-4 flex items-center justify-between cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
                        <Package className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm md:text-base">
                          {arch.quarter}
                        </h3>
                        <p className="text-xs text-slate-600 font-medium">
                          {arch.checkCount} checks • {formatCurrency(arch.totalAmount)}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Archived {arch.archivedDate}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {!isDivisionAuditor && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRestore(arch);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                          title="Restore checks to active list"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Unarchive</span>
                        </button>
                      )}

                      <div className="text-slate-400 hover:text-slate-600 p-1">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Expanded checks list */}
                  {isExpanded && (
                    <div className="border-t border-slate-100 bg-slate-50/60 p-4">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                        Archived Checks Breakdown
                      </h4>
                      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100 font-bold text-slate-700 text-[10px] uppercase">
                              <th className="p-2">DV NO.</th>
                              <th className="p-2">CHECK #</th>
                              <th className="p-2">DATE</th>
                              <th className="p-2">FUND</th>
                              <th className="p-2">PAYEE</th>
                              <th className="p-2 text-right">AMOUNT</th>
                              <th className="p-2 text-center">STATUS</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {archivedChecks.map((c) => (
                              <tr key={c.id} className="hover:bg-slate-50">
                                <td className="p-2 font-semibold text-slate-800">{c.dvNo}</td>
                                <td className="p-2 text-slate-700">{c.checkNo}</td>
                                <td className="p-2 text-slate-600">{formatDate(c.checkDate)}</td>
                                <td className="p-2 font-bold">{c.fund}</td>
                                <td className="p-2 text-slate-900">{c.payee}</td>
                                <td className="p-2 text-right font-bold text-slate-900">
                                  {formatCurrency(c.amount)}
                                </td>
                                <td className="p-2 text-center text-[11px] font-semibold text-slate-600">
                                  {c.status}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
