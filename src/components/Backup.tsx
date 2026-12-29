import React, { useRef } from 'react';
import { exportBackupData, BackupData } from '../utils/storage';
import { ShieldCheck, HardDrive, FileSpreadsheet, FolderArchive, Download, Upload } from 'lucide-react';
import { UserRole } from '../types';

interface BackupProps {
  lastBackupDate: string;
  checksCount: number;
  fundingsCount: number;
  archivesCount: number;
  userRole?: UserRole;
  onRestoreData: (data: BackupData) => void;
  showToast: (message: string, type: 'error' | 'success' | 'warning') => void;
}

export const Backup: React.FC<BackupProps> = ({
  lastBackupDate,
  checksCount,
  fundingsCount,
  archivesCount,
  userRole = 'user',
  onRestoreData,
  showToast,
}) => {
  const isDivisionAuditor = userRole === 'admin' || userRole === 'monitor';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleBackupNow = () => {
    try {
      exportBackupData();
      showToast('Backup file downloaded successfully!', 'success');
    } catch (e) {
      showToast('Failed to generate backup file', 'error');
    }
  };

  const handleRestoreClick = () => {
    if (isDivisionAuditor) {
      showToast('Division Auditors cannot overwrite school financial data via restore', 'error');
      return;
    }
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text) as BackupData;

        if (!parsed.checks || !parsed.fundings) {
          showToast('Invalid backup file format', 'error');
          return;
        }

        onRestoreData(parsed);
        showToast('System data successfully restored from backup!', 'success');
      } catch (err) {
        showToast('Error reading backup JSON file', 'error');
      }
    };
    reader.readAsText(file);
    // Reset input
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 md:p-8 space-y-6">
        {/* Title */}
        <h2 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2 pb-4 border-b border-slate-100">
          <span>🛡️</span> Data Backup &amp; Restore
        </h2>

        {/* 4 Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200/90 p-4 bg-slate-50/50">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              LAST BACKUP
            </div>
            <div className="text-base md:text-lg font-bold text-slate-900 mt-1">
              {lastBackupDate}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">1 day ago</div>
          </div>

          <div className="rounded-xl border border-slate-200/90 p-4 bg-slate-50/50">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              CHECKS
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {checksCount}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/90 p-4 bg-slate-50/50">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              FUNDINGS
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {fundingsCount}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/90 p-4 bg-slate-50/50">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              ARCHIVES
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {archivesCount}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            onClick={handleBackupNow}
            className="px-5 py-2.5 rounded-lg bg-[#7B1113] hover:bg-[#5B0B0E] text-white text-sm font-semibold transition flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4 text-amber-300" />
            <span>Backup Now</span>
          </button>

          {!isDivisionAuditor ? (
            <button
              onClick={handleRestoreClick}
              className="px-5 py-2.5 rounded-lg bg-[#15803d] text-white text-sm font-semibold hover:bg-[#166534] transition flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Restore</span>
            </button>
          ) : (
            <span className="px-3 py-2 rounded-lg bg-slate-100 text-slate-500 text-xs font-semibold border border-slate-200">
              Data Restore Disabled (Division Audit Mode)
            </span>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* How Backup & Multi-Device Cloud Persistence Works */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 text-xs text-slate-700 space-y-2.5">
          <div className="font-bold text-emerald-950 flex items-center gap-1.5 text-sm">
            <span>🌐</span> Multi-Device Access &amp; Cloud Persistence
          </div>
          <ul className="space-y-1.5 pl-1 leading-relaxed text-slate-600">
            <li>
              • <strong className="text-emerald-900">Multi-Device Login:</strong> Cloud database synchronization is active. Users, disbursing officers, and division monitors can log in from other computers, laptops, tablets, or mobile devices once published.
            </li>
            <li>
              • <strong className="text-emerald-900">Real-Time Cloud Sync:</strong> Checks, fund balances, settings, and user accounts update across all active terminals in real time.
            </li>
            <li>
              • <strong className="text-slate-800">Offline Resilience:</strong> Local browser storage caches your work automatically so data remains accessible even during intermittent connectivity.
            </li>
            <li>
              • <strong className="text-slate-800">Encrypted Backup File:</strong> Click "Download Backup File" to save an official local archive for COA audit trails or compliance records.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
