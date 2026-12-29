import React from 'react';
import { Landmark, LogOut, Menu, User as UserIcon } from 'lucide-react';
import { UserAccount, SchoolSettings } from '../types';

interface HeaderProps {
  systemMode?: 'demo' | 'production';
  currentUser?: UserAccount | null;
  settings?: SchoolSettings;
  onLogout?: () => void;
  onSwitchToUsersTab?: () => void;
  onToggleSidebar?: () => void;
  isSidebarOpen?: boolean;
  onToggleSystemMode?: (mode?: 'demo' | 'production') => void;
}

export const Header: React.FC<HeaderProps> = ({
  systemMode = 'production',
  currentUser,
  settings,
  onLogout,
  onSwitchToUsersTab,
  onToggleSidebar,
  isSidebarOpen = true,
  onToggleSystemMode,
}) => {
  const isDivisionRole = currentUser?.role === 'admin' || currentUser?.role === 'monitor';

  return (
    <header className="no-print w-full bg-gradient-to-r from-[#5B0B0E] via-[#7B1113] to-[#8C1619] border border-amber-500/25 text-white px-3 sm:px-5 py-3 rounded-2xl shadow-md flex items-center justify-between gap-3 transition-all">
      {/* LEFT: Collapsible Sidebar Menu Button, School Logo & System Title */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            title={isSidebarOpen ? 'Collapse sidebar menu' : 'Expand sidebar menu'}
            className="p-2 sm:p-2.5 rounded-xl bg-white/10 hover:bg-white/20 active:bg-white/30 text-white transition cursor-pointer flex items-center justify-center border border-white/15 shadow-xs shrink-0"
            aria-label={isSidebarOpen ? 'Collapse sidebar menu' : 'Expand sidebar menu'}
          >
            <Menu className="w-5 h-5 text-amber-300" />
          </button>
        )}

        {/* School Logo for school users, or DepEd Landmark division emblem for Division Office administrators & monitors */}
        {!isDivisionRole && settings?.logoUrl ? (
          <div
            title={`School Logo: ${settings.schoolName}`}
            className="w-11 h-11 sm:w-12 sm:h-12 flex items-center justify-center overflow-hidden shrink-0"
          >
            <img
              src={settings.logoUrl}
              alt={settings.schoolName || 'School Logo'}
              className="w-full h-full object-contain drop-shadow-xs"
            />
          </div>
        ) : (
          <div
            title={isDivisionRole ? `${settings?.division || 'SDO Sarangani'} Division Office` : "DepEd SMART-FUNDS (Upload your School Logo in School Settings)"}
            className="p-2 sm:p-2.5 bg-amber-400 text-[#5B0B0E] rounded-xl flex items-center justify-center shadow-xs font-bold shrink-0"
          >
            <Landmark className="w-5 h-5" />
          </div>
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-xl md:text-2xl font-black tracking-tight text-white leading-none">
              SMART-FUNDS
            </h1>
            <span className="hidden sm:inline-block text-[10px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-200 border border-amber-400/30">
              {settings?.division || 'SDO Sarangani'}
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-amber-100/90 font-medium truncate mt-0.5" title="Strategic Monitoring and Reporting Tool for Funds Utilization and Disbursement System">
            Strategic Monitoring and Reporting Tool for Funds Utilization and Disbursement System
          </p>
          {/* For System Administrator and Division Monitor: No School Assignment & No School ID (Belongs to Division Office -> Only DIVISION OFFICE) */}
          {isDivisionRole ? (
            <div className="flex items-center gap-1.5 mt-0.5 text-xs sm:text-[13px] font-bold text-amber-300 tracking-wide truncate">
              <span className="text-amber-100 font-extrabold tracking-wide uppercase truncate">
                DIVISION OFFICE
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 mt-0.5 text-xs sm:text-[13px] font-bold text-amber-300 tracking-wide truncate">
              <span className="text-amber-200/80 text-[10px] uppercase font-semibold">School:</span>
              <span className="text-amber-100 font-extrabold tracking-wide uppercase truncate">
                {settings?.schoolName?.trim() || 'SCHOOL PROFILE NOT SET'}
              </span>
              {settings?.schoolId?.trim() && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] text-amber-200/70 font-medium pl-1 border-l border-white/20">
                  <span>ID:</span>
                  <span>{settings.schoolId.trim()}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: User Name and Log Out Button */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">

        {/* Current User Name & Role Chip */}
        {currentUser && (
          <div className="flex items-center gap-2 pl-2 border-l border-white/20">
            <button
              onClick={onSwitchToUsersTab}
              title={`Logged in as ${currentUser.fullName} (${currentUser.role === 'admin' ? 'System Administrator' : currentUser.role === 'monitor' ? 'Division Monitor' : 'User'})`}
              className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/15 transition cursor-pointer text-left"
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                  currentUser.role === 'admin'
                    ? 'bg-amber-400 text-slate-900'
                    : currentUser.role === 'monitor'
                    ? 'bg-purple-200 text-purple-950 font-black'
                    : 'bg-amber-200 text-slate-900'
                }`}
              >
                {currentUser.fullName.charAt(0)}
              </div>
              <div className="hidden sm:block leading-tight max-w-[130px]">
                <div className="text-xs font-bold text-white truncate">
                  {currentUser.fullName}
                </div>
                <div className="text-[10px] text-amber-200 flex items-center gap-1">
                  <span>
                    {currentUser.role === 'admin'
                      ? '👑 Admin'
                      : currentUser.role === 'monitor'
                      ? '🔍 Monitor'
                      : '👤 User'}
                  </span>
                </div>
              </div>
            </button>

            {onLogout && (
              <button
                onClick={onLogout}
                title="Log Out of system"
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/40 text-red-200 hover:text-white border border-red-400/30 transition cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Log Out</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
