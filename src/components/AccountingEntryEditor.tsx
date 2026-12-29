import React, { useMemo, useState } from 'react';
import { AccountingEntryRow } from '../types';
import {
  UACS_ACCOUNTS,
  UACS_CATEGORIES,
  findUacsByTitle,
  findUacsByCode,
} from '../data/uacsAccounts';
import { formatNumber } from '../utils/formatters';
import { Plus, Trash2 } from 'lucide-react';

const CUSTOM_VALUE = '__CUSTOM__';

function parseEntryAmount(raw: string): number {
  const cleaned = (raw || '').replace(/,/g, '').trim();
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

interface AccountingEntryEditorProps {
  entries: AccountingEntryRow[];
  onChange: (next: AccountingEntryRow[]) => void;
  title?: string;
  compact?: boolean;
}

export const AccountingEntryEditor: React.FC<AccountingEntryEditorProps> = ({
  entries,
  onChange,
  title = 'DV Data — Accounting Entry (Box B)',
  compact = false,
}) => {
  // Track rows where the user explicitly switched to custom account title entry
  const [customRows, setCustomRows] = useState<Record<number, boolean>>({});

  const { totalDebit, totalCredit } = useMemo(
    () =>
      entries.reduce(
        (acc, row) => ({
          totalDebit: acc.totalDebit + parseEntryAmount(row.debit),
          totalCredit: acc.totalCredit + parseEntryAmount(row.credit),
        }),
        { totalDebit: 0, totalCredit: 0 }
      ),
    [entries]
  );

  const hasAnyAmount = totalDebit > 0 || totalCredit > 0;
  const isBalanced = hasAnyAmount && Math.abs(totalDebit - totalCredit) < 0.005;
  const diff = Math.abs(totalDebit - totalCredit);

  const handleSelectAccountTitle = (idx: number, selectedValue: string) => {
    if (selectedValue === CUSTOM_VALUE) {
      setCustomRows((prev) => ({ ...prev, [idx]: true }));
      const next = entries.map((r, i) => (i === idx ? { ...r, accountTitle: '' } : r));
      onChange(next);
      return;
    }

    setCustomRows((prev) => ({ ...prev, [idx]: false }));

    if (!selectedValue) {
      const next = entries.map((r, i) =>
        i === idx ? { ...r, accountTitle: '', uacsCode: '' } : r
      );
      onChange(next);
      return;
    }

    const matched = findUacsByTitle(selectedValue);
    const next = entries.map((r, i) =>
      i === idx
        ? {
            ...r,
            accountTitle: matched ? matched.title : selectedValue,
            uacsCode: matched ? matched.code : r.uacsCode,
          }
        : r
    );
    onChange(next);
  };

  const handleCodeChange = (idx: number, code: string) => {
    const matched = findUacsByCode(code);
    const next = entries.map((r, i) => {
      if (i !== idx) return r;
      if (matched) {
        return { ...r, uacsCode: code, accountTitle: matched.title };
      }
      return { ...r, uacsCode: code };
    });
    if (matched) {
      setCustomRows((prev) => ({ ...prev, [idx]: false }));
    }
    onChange(next);
  };

  const handleFieldChange = (
    idx: number,
    field: keyof AccountingEntryRow,
    value: string
  ) => {
    const next = entries.map((r, i) => (i === idx ? { ...r, [field]: value } : r));
    onChange(next);
  };

  const handleAddRow = () => {
    onChange([...entries, { accountTitle: '', uacsCode: '', debit: '', credit: '' }]);
  };

  const handleRemoveRow = (idx: number) => {
    if (entries.length <= 1) return;
    setCustomRows((prev) => {
      const updated: Record<number, boolean> = {};
      Object.entries(prev).forEach(([k, v]) => {
        const keyNum = Number(k);
        if (keyNum < idx) updated[keyNum] = v;
        else if (keyNum > idx) updated[keyNum - 1] = v;
      });
      return updated;
    });
    onChange(entries.filter((_, i) => i !== idx));
  };

  return (
    <div
      className={`${
        compact ? 'space-y-2.5' : 'rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">{title}</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Select a UACS Account Title to automatically fill its 10-digit UACS Code.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddRow}
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 flex items-center gap-1 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Entry Row</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-xs min-w-[640px]">
          <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] tracking-wider">
            <tr>
              <th className="py-2 px-2.5 text-left">UACS Account Title</th>
              <th className="py-2 px-2 text-left w-36">UACS Code</th>
              <th className="py-2 px-2 text-right w-32">Debit (₱)</th>
              <th className="py-2 px-2 text-right w-32">Credit (₱)</th>
              <th className="py-2 px-1 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {entries.map((row, idx) => {
              const matchedTitle = findUacsByTitle(row.accountTitle);
              const isCustomMode =
                Boolean(customRows[idx]) || (Boolean(row.accountTitle) && !matchedTitle);
              const selectValue = isCustomMode
                ? CUSTOM_VALUE
                : matchedTitle
                  ? matchedTitle.title
                  : '';

              return (
                <tr key={idx} className="align-top">
                  <td className="p-2 space-y-1.5">
                    <select
                      value={selectValue}
                      onChange={(e) => handleSelectAccountTitle(idx, e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">-- Select UACS Account Title --</option>
                      {UACS_CATEGORIES.map((category) => (
                        <optgroup key={category} label={category}>
                          {UACS_ACCOUNTS.filter((a) => a.category === category).map((acct) => (
                            <option key={acct.code} value={acct.title}>
                              {acct.title} ({acct.code})
                            </option>
                          ))}
                        </optgroup>
                      ))}
                      <option value={CUSTOM_VALUE}>Other / Custom Account Title...</option>
                    </select>

                    {isCustomMode && (
                      <input
                        type="text"
                        value={row.accountTitle}
                        onChange={(e) => handleFieldChange(idx, 'accountTitle', e.target.value)}
                        placeholder="Enter custom account title"
                        className="w-full px-2.5 py-1.5 text-xs rounded-md border border-amber-300 bg-amber-50/40 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    )}
                  </td>

                  <td className="p-2">
                    <input
                      type="text"
                      value={row.uacsCode}
                      onChange={(e) => handleCodeChange(idx, e.target.value)}
                      placeholder="Auto-filled"
                      className={`w-full px-2.5 py-1.5 text-xs font-mono rounded-md border focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        matchedTitle && row.uacsCode === matchedTitle.code
                          ? 'border-emerald-300 bg-emerald-50/50 text-emerald-900 font-semibold'
                          : 'border-slate-300 bg-white text-slate-800'
                      }`}
                    />
                  </td>

                  <td className="p-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={row.debit}
                      onChange={(e) => handleFieldChange(idx, 'debit', e.target.value)}
                      placeholder="0.00"
                      className="w-full px-2.5 py-1.5 text-xs font-mono text-right rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </td>

                  <td className="p-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={row.credit}
                      onChange={(e) => handleFieldChange(idx, 'credit', e.target.value)}
                      placeholder="0.00"
                      className="w-full px-2.5 py-1.5 text-xs font-mono text-right rounded-md border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </td>

                  <td className="p-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(idx)}
                      disabled={entries.length <= 1}
                      title="Remove row"
                      className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-slate-50 border-t border-slate-200 font-semibold text-xs">
            <tr>
              <td colSpan={2} className="py-2 px-2.5 text-right text-slate-600">
                <div className="flex items-center justify-between">
                  <div>
                    {hasAnyAmount && (
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          isBalanced
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {isBalanced
                          ? 'Balanced'
                          : `Out of balance by ₱ ${formatNumber(diff)}`}
                      </span>
                    )}
                  </div>
                  <span className="uppercase tracking-wider text-[11px]">Total</span>
                </div>
              </td>
              <td className="py-2 px-2.5 text-right font-mono text-slate-900">
                {totalDebit > 0 ? `₱ ${formatNumber(totalDebit)}` : '₱ 0.00'}
              </td>
              <td className="py-2 px-2.5 text-right font-mono text-slate-900">
                {totalCredit > 0 ? `₱ ${formatNumber(totalCredit)}` : '₱ 0.00'}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
