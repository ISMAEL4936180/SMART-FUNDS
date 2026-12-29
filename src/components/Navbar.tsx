import React from 'react';
import {
  LayoutDashboard,
  Plus,
  FileText,
  Coins,
  Calendar,
  CalendarDays,
  FolderArchive,
  Settings as SettingsIcon,
  ShieldCheck,
  Users,
  X,
  Landmark,
  Sparkles,
  ChevronLeft,
  Building2,
} from 'lucide-react';

export type TabType =
  | 'dashboard'
  | 'schools-access'
  | 'new-check'
  | 'all-checks'
  | 'fundings'
  | 'monthly'
  | 'quarterly'
  | 'archive'
  | 'users'
  | 'settings'
  | 'backup';

import { SchoolSettings, UserRole } from '../types';

interface NavbarProps {
  activeTab: TabType;
  userRole?: UserRole;
  settings?: SchoolSettings;
  onTabChange: (tab: TabType) => void;
  isOpen?: boolean;
  onClose?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  userRole = 'admin',
  settings,
  onTabChange,
  isOpen = true,
  onClose,
}) => {
  const isDivisionRole = userRole === 'admin' || userRole === 'monitor';

  const navGroups = [
    {
      group: 'MAIN OPERATIONS',
      items: [
        {
          id: 'dashboard' as TabType,
          label: 'Dashboard',
          icon: LayoutDashboard,
          badge: isDivisionRole ? 'Audit' : null,
        },
        ...(isDivisionRole
          ? [
              {
                id: 'schools-access' as TabType,
                label: 'Schools with Access',
                icon: Building2,
                badge: 'Live',
              },
            ]
          : []),
        ...(isDivisionRole
          ? []
          : [{ id: 'new-check' as TabType, label: 'Issue New Check', icon: Plus, badge: 'New' }]),
        { id: 'all-checks' as TabType, label: 'All Checks', icon: FileText, badge: null },
        { id: 'fundings' as TabType, label: 'Fundings', icon: Coins, badge: null },
      ],
    },
    {
      group: 'REPORTS & REGISTRIES',
      items: [
        { id: 'monthly' as TabType, label: 'Monthly Report', icon: Calendar, badge: 'GAM' },
        { id: 'quarterly' as TabType, label: 'Quarterly Report', icon: CalendarDays, badge: null },
        { id: 'archive' as TabType, label: 'Archive', icon: FolderArchive, badge: null },
      ],
    },
    {
      group: 'ADMINISTRATION',
      items: [
        {
          id: 'users' as TabType,
          label:
            userRole === 'admin'
              ? 'User Management'
              : userRole === 'monitor'
              ? 'User Directory & Logs'
              : 'User Profile',
          icon: Users,
          badge: userRole === 'admin' ? 'Admin' : userRole === 'monitor' ? 'Monitor' : null,
        },
        { id: 'settings' as TabType, label: isDivisionRole ? 'Division Settings' : 'School Settings', icon: SettingsIcon, badge: null },
        { id: 'backup' as TabType, label: 'Backup & Restore', icon: ShieldCheck, badge: null },
      ],
    },
  ];

  const handleSelectTab = (tab: TabType) => {
    onTabChange(tab);
    // Do not collapse sidebar menu until user explicitly chooses to collapse it
  };

  return (
    <>
      {/* Main Sidebar Menu (In-flow side-by-side flex layout: screen adjusts automatically and all data remains 100% active and workable) */}
      <nav
        className={`no-print sticky top-0 left-0 h-screen bg-gradient-to-b from-[#56090B] via-[#6D0E10] to-[#7B1113] text-white flex flex-col justify-between shadow-xl z-20 transition-all duration-300 ease-in-out shrink-0 overflow-hidden ${
          isOpen
            ? 'w-60 sm:w-64 border-r border-amber-500/20 opacity-100'
            : 'w-0 border-none opacity-0 pointer-events-none'
        }`}
      >
        <div className="w-60 sm:w-64 h-full flex flex-col justify-between shrink-0">
          {/* Top Header & Branding Section */}
          <div className="p-4 sm:p-5 border-b border-white/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              {!isDivisionRole && settings?.logoUrl ? (
                <div
                  title={settings.schoolName || 'School Logo'}
                  className="w-10 h-10 flex items-center justify-center overflow-hidden shrink-0"
                >
                  <img
                    src={settings.logoUrl}
                    alt={settings.schoolName || 'School Logo'}
                    className="w-full h-full object-contain drop-shadow-xs"
                  />
                </div>
              ) : (
                <div
                  title={isDivisionRole ? `${settings?.division || 'SDO Sarangani'} Division Office` : "DepEd SMART-FUNDS"}
                  className="w-10 h-10 rounded-xl bg-amber-400 text-[#56090B] flex items-center justify-center shadow-md font-bold shrink-0"
                >
                  <Landmark className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <h2 className="text-lg font-black tracking-tight text-white leading-tight">
                  SMART-FUNDS
                </h2>
                <p className="text-[11px] text-amber-200/90 font-semibold tracking-wide truncate">
                  {settings?.division || 'SDO SARANGANI'}
                </p>
              </div>
            </div>

            {/* Collapse toggle button inside sidebar */}
            {onClose && (
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
                title="Collapse sidebar menu"
                aria-label="Collapse sidebar menu"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="mt-3 pt-2.5 border-t border-white/10">
            <div className="text-[10px] text-rose-200/80 uppercase tracking-wider font-semibold">
              Region XII · SOCCSKSARGEN
            </div>
            <div className="text-[11px] text-white/95 font-medium leading-snug">
              Funds Utilization &amp; Check Registry
            </div>
          </div>
        </div>

        {/* Scrollable Navigation Menu Items */}
        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5 scrollbar-thin scrollbar-thumb-rose-900 scrollbar-track-transparent">
          {navGroups.map((group, idx) => (
            <div key={idx} className="space-y-1">
              <div className="px-3 text-[10px] font-bold text-amber-300/80 uppercase tracking-widest mb-1.5">
                {group.group}
              </div>
              <div className="space-y-1">
                {group.items.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => handleSelectTab(tab.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs sm:text-[13px] font-semibold transition-all duration-150 cursor-pointer select-none group text-left ${
                        isActive
                          ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-bold shadow-md shadow-amber-950/20 scale-[1.01]'
                          : 'text-rose-100/90 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon
                          className={`w-4 h-4 transition-transform group-hover:scale-110 ${
                            isActive ? 'text-slate-950' : 'text-amber-300/80'
                          }`}
                        />
                        <span className="truncate">{tab.label}</span>
                      </div>

                      {tab.badge && (
                        <span
                          className={`text-[9.5px] font-extrabold uppercase px-1.5 py-0.5 rounded tracking-wide ${
                            isActive
                              ? 'bg-slate-950 text-amber-300'
                              : 'bg-white/15 text-amber-200'
                          }`}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom of Sidebar Developer Footer */}
        <div className="p-4 border-t border-white/15 bg-[#4B0709]/80 space-y-1.5 text-center">
          <div className="flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <div className="text-[11px] font-normal text-amber-300 tracking-tight">
              Developed by: ISMAEL VILLALUZ, EPS II
            </div>
          </div>
          <div className="text-[10px] text-rose-200/90 leading-tight">
            &copy; 2026 Schools Division Office of Sarangani. All Rights Reserved.
          </div>
        </div>
      </div>
    </nav>
  </>
);
};
