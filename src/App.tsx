/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Check,
  Funding,
  ArchiveRecord,
  SchoolSettings,
  UserAccount,
  AccessLog,
} from './types';
import {
  loadChecks,
  saveChecks,
  loadFundings,
  saveFundings,
  loadArchives,
  saveArchives,
  loadSettings,
  saveSettings,
  loadAllUserSchoolSettings,
  saveUserSchoolSettingsLocal,
  getEffectiveSchoolSettingsForUser,
  isPrimaryDefaultSchoolUser,
  loadLastBackup,
  calculateFundBalances,
  clearAllForRealTimeUse,
  loadSystemMode,
  saveSystemMode,
  isDemoUsed,
  loadUsers,
  saveUsers,
  saveCurrentUser,
  loadAccessLogs,
  saveAccessLogs,
  recordAccessLog,
  BackupData,
} from './utils/storage';
import {
  fetchUsersFromCloud,
  subscribeToUsers,
  saveUserToCloud,
  deleteUserFromCloud,
  fetchChecksFromCloud,
  subscribeToChecks,
  saveCheckToCloud,
  deleteCheckFromCloud,
  fetchFundingsFromCloud,
  subscribeToFundings,
  saveFundingToCloud,
  deleteFundingFromCloud,
  fetchSettingsFromCloud,
  saveSettingsToCloud,
  fetchAllSchoolSettingsFromCloud,
  subscribeToAllSchoolSettings,
  saveUserSchoolSettingsToCloud,
  purgeCloudSampleFinancialData,
} from './utils/cloudSync';
import { Header } from './components/Header';
import { Navbar, TabType } from './components/Navbar';
import { Dashboard } from './components/Dashboard';
import { SchoolsAccess } from './components/SchoolsAccess';
import { NewCheckView } from './components/NewCheckView';
import { AllChecks } from './components/AllChecks';
import { Fundings } from './components/Fundings';
import { MonthlyReport } from './components/MonthlyReport';
import { QuarterlyReport } from './components/QuarterlyReport';
import { Archive } from './components/Archive';
import { Settings } from './components/Settings';
import { Backup } from './components/Backup';
import { UserManagement } from './components/UserManagement';
import { LoginView } from './components/LoginView';
import { ToastContainer, ToastMessage } from './components/Toast';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [checks, setChecks] = useState<Check[]>(() => {
    if (!localStorage.getItem('smartfunds_sample_cleared_v3')) return [];
    return loadChecks();
  });
  const [fundings, setFundings] = useState<Funding[]>(() => {
    if (!localStorage.getItem('smartfunds_sample_cleared_v3')) return [];
    return loadFundings();
  });
  const [archives, setArchives] = useState<ArchiveRecord[]>(() => {
    if (!localStorage.getItem('smartfunds_sample_cleared_v3')) return [];
    return loadArchives();
  });
  const [settings, setSettings] = useState<SchoolSettings>(() => loadSettings());
  const [userSettingsMap, setUserSettingsMap] = useState<Record<string, SchoolSettings>>(() =>
    loadAllUserSchoolSettings()
  );
  const [lastBackupDate, setLastBackupDate] = useState<string>(() => loadLastBackup());
  const [systemMode, setSystemMode] = useState<'demo' | 'production'>(() => loadSystemMode());
  const [isDemoCompleted, setIsDemoCompleted] = useState<boolean>(() => isDemoUsed());

  // User Authentication & Access Log In states (Always show log in page when url is accessed or refreshed)
  // USER MANAGEMENT DATA (users) IS PRESERVED INTACT
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [users, setUsers] = useState<UserAccount[]>(() => loadUsers());
  const [accessLogs, setAccessLogs] = useState<AccessLog[]>(() => loadAccessLogs());

  // Automatically logged out after 10 minutes of inactivity
  useEffect(() => {
    if (!currentUser) return;

    const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes (600,000 ms)
    let timeoutId: NodeJS.Timeout;

    const handleInactivityLogout = () => {
      recordAccessLog(
        currentUser.username,
        currentUser.fullName,
        currentUser.role,
        'LOGOUT',
        'SUCCESS',
        'Automatically logged out after 10 minutes of inactivity'
      );
      setCurrentUser(null);
      saveCurrentUser(null);
      setActiveTab('dashboard');
      setAccessLogs(loadAccessLogs());
      showToast(
        'Session expired: You have been automatically logged out after 10 minutes of inactivity.',
        'warning'
      );
    };

    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(handleInactivityLogout, INACTIVITY_TIMEOUT_MS);
    };

    // Initialize timer
    resetTimer();

    // Listen to user interactions
    const activityEvents = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
    activityEvents.forEach((evt) => {
      window.addEventListener(evt, resetTimer, { passive: true });
    });

    return () => {
      clearTimeout(timeoutId);
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, resetTimer);
      });
    };
  }, [currentUser]);

  // One-time purge of legacy sample financial records (checks, fundings, archives)
  // CRITICAL: USER MANAGEMENT DATA (users/credentials) IS STRICTLY PRESERVED
  useEffect(() => {
    const isCleaned = localStorage.getItem('smartfunds_sample_cleared_v3');
    if (!isCleaned) {
      clearAllForRealTimeUse();
      setChecks([]);
      setFundings([]);
      setArchives([]);
      setSystemMode('production');
      setIsDemoCompleted(true);
      purgeCloudSampleFinancialData().catch(console.warn);
      localStorage.setItem('smartfunds_sample_cleared_v3', 'true');
    }
  }, []);

  // Cloud Database Synchronization for Multi-Device Logins & Real-Time Data
  useEffect(() => {
    // 1. Fetch & live subscribe to shared users across all devices (PRESERVED)
    fetchUsersFromCloud().then((cloudUsers) => {
      if (cloudUsers && cloudUsers.length > 0) setUsers(cloudUsers);
    }).catch(console.error);

    const unsubUsers = subscribeToUsers((updatedUsers) => {
      if (updatedUsers && updatedUsers.length > 0) setUsers(updatedUsers);
    });

    // 2. Fetch & live subscribe to checks
    fetchChecksFromCloud().then((cloudChecks) => {
      setChecks(cloudChecks || []);
    }).catch(console.error);

    const unsubChecks = subscribeToChecks((updatedChecks) => {
      setChecks(updatedChecks || []);
    });

    // 3. Fetch & live subscribe to fundings
    fetchFundingsFromCloud().then((cloudFundings) => {
      setFundings(cloudFundings || []);
    }).catch(console.error);

    const unsubFundings = subscribeToFundings((updatedFundings) => {
      setFundings(updatedFundings || []);
    });

    // 4. Fetch & live subscribe to division + per-school-user settings
    fetchSettingsFromCloud().then((cloudSettings) => {
      if (cloudSettings) setSettings(cloudSettings);
    }).catch(console.error);

    fetchAllSchoolSettingsFromCloud().then((allMap) => {
      if (allMap) setUserSettingsMap(allMap);
    }).catch(console.error);

    const unsubSettings = subscribeToAllSchoolSettings((updatedMap) => {
      setUserSettingsMap(updatedMap);
      if (updatedMap['division']) {
        setSettings(updatedMap['division']);
      }
    });

    return () => {
      unsubUsers();
      unsubChecks();
      unsubFundings();
      unsubSettings();
    };
  }, []);

  // Persistent sidebar collapse state: defaults to open and only collapses when explicitly toggled by user
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    const saved = localStorage.getItem('smartfunds_sidebar_open');
    return saved !== null ? saved === 'true' : true;
  });

  const handleToggleSidebar = () => {
    setIsSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('smartfunds_sidebar_open', String(next));
      } catch (e) {
        // ignore
      }
      return next;
    });
  };

  const [editingCheck, setEditingCheck] = useState<Check | null>(null);
  const [dvPreviewCheck, setDvPreviewCheck] = useState<Check | null>(null);
  const [targetFundForNewCheck, setTargetFundForNewCheck] = useState<string | undefined>(undefined);
  const [filterFundForChecks, setFilterFundForChecks] = useState<string | undefined>(undefined);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Show Toast Helper
  const showToast = (message: string, type: 'error' | 'success' | 'warning' = 'error') => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Sync to localStorage
  useEffect(() => {
    saveChecks(checks);
  }, [checks]);

  useEffect(() => {
    saveFundings(fundings);
  }, [fundings]);

  useEffect(() => {
    saveArchives(archives);
  }, [archives]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveUsers(users);
  }, [users]);

  useEffect(() => {
    saveAccessLogs(accessLogs);
  }, [accessLogs]);

  // Resolve active SchoolSettings isolated per logged-in School User
  const effectiveSettings = useMemo<SchoolSettings>(() => {
    if (!currentUser) return settings;
    if (currentUser.role === 'user') {
      const liveUser = users.find((u) => u.id === currentUser.id) || currentUser;
      return getEffectiveSchoolSettingsForUser(liveUser, userSettingsMap);
    }
    return userSettingsMap['division'] || settings;
  }, [currentUser, users, userSettingsMap, settings]);

  // Isolate checks & fundings per logged-in School User (Division Admin/Monitor see all)
  const scopedChecks = useMemo<Check[]>(() => {
    if (!currentUser || currentUser.role !== 'user') return checks;
    const isPrimary = isPrimaryDefaultSchoolUser(currentUser);
    const schoolId = effectiveSettings.schoolId?.trim();
    return checks.filter((c) => {
      if (c.userId) return c.userId === currentUser.id;
      if (c.createdBy) return c.createdBy.toLowerCase() === currentUser.username.toLowerCase();
      if (c.schoolId && schoolId) return c.schoolId === schoolId;
      return isPrimary && !c.userId && !c.createdBy && !c.schoolId;
    });
  }, [checks, currentUser, effectiveSettings.schoolId]);

  const scopedFundings = useMemo<Funding[]>(() => {
    if (!currentUser || currentUser.role !== 'user') return fundings;
    const isPrimary = isPrimaryDefaultSchoolUser(currentUser);
    const schoolId = effectiveSettings.schoolId?.trim();
    return fundings.filter((f) => {
      if (f.userId) return f.userId === currentUser.id;
      if (f.createdBy) return f.createdBy.toLowerCase() === currentUser.username.toLowerCase();
      if (f.schoolId && schoolId) return f.schoolId === schoolId;
      return isPrimary && !f.userId && !f.createdBy && !f.schoolId;
    });
  }, [fundings, currentUser, effectiveSettings.schoolId]);

  // Real-time fund balances (scoped to active view)
  const balances = calculateFundBalances(scopedFundings, scopedChecks);

  // Check Handlers
  const handleSaveCheck = (savedCheck: Check, openDvAfterSave = false) => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'monitor') {
      showToast('Division Auditors cannot create or edit checks (Audit view only)', 'error');
      return;
    }
    const enrichedCheck: Check = {
      ...savedCheck,
      schoolId: savedCheck.schoolId || effectiveSettings.schoolId || currentUser?.schoolId || '',
      createdBy: savedCheck.createdBy || currentUser?.username,
      userId: savedCheck.userId || currentUser?.id,
    };
    setChecks((prev) => {
      const exists = prev.some((c) => c.id === enrichedCheck.id);
      if (exists) {
        return prev.map((c) => (c.id === enrichedCheck.id ? enrichedCheck : c));
      } else {
        return [enrichedCheck, ...prev];
      }
    });
    saveCheckToCloud(enrichedCheck).catch(console.error);
    setEditingCheck(null);
    setDvPreviewCheck(openDvAfterSave ? enrichedCheck : null);
    setActiveTab('all-checks');
  };

  const handleEditCheck = (check: Check) => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'monitor') {
      showToast('Division Auditors cannot modify checks (Audit view only)', 'error');
      return;
    }
    setEditingCheck(check);
    setActiveTab('new-check');
  };

  const handleDeleteCheck = (id: string) => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'monitor') {
      showToast('Division Auditors cannot delete financial records', 'error');
      return;
    }
    setChecks((prev) => prev.filter((c) => c.id !== id));
    deleteCheckFromCloud(id).catch(console.error);
    showToast('Check deleted successfully', 'success');
  };

  const handleToggleCleared = (check: Check) => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'monitor') {
      showToast('Division Auditors cannot modify check clearance status', 'error');
      return;
    }
    const today = '2026-10-28';
    const updated: Check = {
      ...check,
      status: 'Cleared',
      clearedDate: today,
    };
    setChecks((prev) => prev.map((c) => (c.id === check.id ? updated : c)));
    saveCheckToCloud(updated).catch(console.error);
    showToast(`Check #${check.checkNo} marked as Cleared (${today})`, 'success');
  };

  const handleMarkCancelled = (check: Check) => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'monitor') {
      showToast('Division Auditors cannot cancel checks', 'error');
      return;
    }
    const updated: Check = {
      ...check,
      status: 'Cancelled',
    };
    setChecks((prev) => prev.map((c) => (c.id === check.id ? updated : c)));
    saveCheckToCloud(updated).catch(console.error);
    showToast(`Check #${check.checkNo} marked as Cancelled`, 'warning');
  };

  // Funding Handlers
  const handleAddFunding = (funding: Funding) => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'monitor') {
      showToast('Division Auditors cannot add funding allocations', 'error');
      return;
    }
    const enrichedFunding: Funding = {
      ...funding,
      schoolId: funding.schoolId || effectiveSettings.schoolId || currentUser?.schoolId || '',
      createdBy: funding.createdBy || currentUser?.username,
      userId: funding.userId || currentUser?.id,
    };
    setFundings((prev) => [enrichedFunding, ...prev]);
    saveFundingToCloud(enrichedFunding).catch(console.error);
  };

  const handleUpdateFunding = (funding: Funding) => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'monitor') {
      showToast('Division Auditors cannot edit funding records', 'error');
      return;
    }
    setFundings((prev) => prev.map((f) => (f.id === funding.id ? funding : f)));
    saveFundingToCloud(funding).catch(console.error);
  };

  const handleDeleteFunding = (id: string) => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'monitor') {
      showToast('Division Auditors cannot delete funding records', 'error');
      return;
    }
    setFundings((prev) => prev.filter((f) => f.id !== id));
    deleteFundingFromCloud(id).catch(console.error);
    showToast('Funding record deleted', 'success');
  };

  // Archive Handlers
  const handleArchiveQuarter = (record: ArchiveRecord) => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'monitor') {
      showToast('Division Auditors cannot archive quarter records', 'error');
      return;
    }
    setArchives((prev) => [record, ...prev]);
    // Mark these checks as archived in the checks list
    setChecks((prev) =>
      prev.map((c) => {
        if (record.checkIds.includes(c.id)) {
          const updated = { ...c, isArchived: true, archivedQuarter: record.quarter };
          saveCheckToCloud(updated).catch(console.error);
          return updated;
        }
        return c;
      })
    );
  };

  const handleRestoreArchive = (archiveId: string) => {
    if (currentUser?.role === 'admin' || currentUser?.role === 'monitor') {
      showToast('Division Auditors cannot restore or modify archived records', 'error');
      return;
    }
    const arch = archives.find((a) => a.id === archiveId);
    if (!arch) return;

    setChecks((prev) =>
      prev.map((c) => {
        if (arch.checkIds.includes(c.id) || c.archivedQuarter === arch.quarter) {
          const updated = { ...c, isArchived: false, archivedQuarter: undefined };
          saveCheckToCloud(updated).catch(console.error);
          return updated;
        }
        return c;
      })
    );
    setArchives((prev) => prev.filter((a) => a.id !== archiveId));
  };

  // Backup & Restore
  const handleRestoreData = (data: BackupData) => {
    if (data.settings) {
      setSettings(data.settings);
      saveSettingsToCloud(data.settings).catch(console.error);
    }
    if (data.fundings) {
      setFundings(data.fundings);
      data.fundings.forEach((f) => saveFundingToCloud(f).catch(console.error));
    }
    if (data.checks) {
      setChecks(data.checks);
      data.checks.forEach((c) => saveCheckToCloud(c).catch(console.error));
    }
    if (data.archives) setArchives(data.archives);
    if (data.users && data.users.length > 0) {
      setUsers(data.users);
      saveUsers(data.users);
      data.users.forEach((u) => saveUserToCloud(u).catch(console.error));
    }
    if (data.accessLogs && data.accessLogs.length > 0) {
      setAccessLogs(data.accessLogs);
      saveAccessLogs(data.accessLogs);
    }
    if (data.bankReconciliations) {
      localStorage.setItem('deped_monitor_bank_recon_v2', JSON.stringify(data.bankReconciliations));
    }
  };

  // Auth & Access Log In handlers
  const handleLogin = (user: UserAccount) => {
    setCurrentUser(user);
    saveCurrentUser(user);
    setActiveTab('dashboard');
    setEditingCheck(null);
    setTargetFundForNewCheck(undefined);
    setFilterFundForChecks(undefined);
    setSystemMode('production');
    saveSystemMode('production');
    if (user.id !== 'usr-demo-practice') {
      setUsers((prev) => prev.map((u) => (u.id === user.id ? user : u)));
      saveUserToCloud(user).catch(console.error);
    }
    setAccessLogs(loadAccessLogs());
  };

  const handleLogout = () => {
    if (currentUser) {
      recordAccessLog(
        currentUser.username,
        currentUser.fullName,
        currentUser.role,
        'LOGOUT',
        'SUCCESS',
        `${
          currentUser.role === 'admin'
            ? 'System Administrator'
            : currentUser.role === 'monitor'
            ? 'Division Monitor'
            : 'School User'
        } signed out`
      );
    }
    setCurrentUser(null);
    saveCurrentUser(null);
    setActiveTab('dashboard');
    setEditingCheck(null);
    setTargetFundForNewCheck(undefined);
    setFilterFundForChecks(undefined);
    setAccessLogs(loadAccessLogs());
    showToast('Logged out of system', 'success');
  };

  const handleAddUser = (newUser: UserAccount) => {
    setUsers((prev) => [newUser, ...prev]);
    saveUserToCloud(newUser).catch(console.error);
  };

  const handleBatchAddUsers = (newUsers: UserAccount[]) => {
    setUsers((prev) => [...newUsers, ...prev]);
    newUsers.forEach((u) => saveUserToCloud(u).catch(console.error));
  };

  const handleUpdateUser = (updatedUser: UserAccount) => {
    setUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
    saveUserToCloud(updatedUser).catch(console.error);

    if (updatedUser.role === 'user') {
      const existing = getEffectiveSchoolSettingsForUser(updatedUser, userSettingsMap);
      const syncedSchoolSettings: SchoolSettings = {
        ...existing,
        schoolName: updatedUser.schoolName ?? existing.schoolName,
        schoolId: updatedUser.schoolId ?? existing.schoolId,
        district: updatedUser.district ?? existing.district,
        schoolHead: updatedUser.schoolHead ?? existing.schoolHead,
        disbursingOfficer: existing.disbursingOfficer || updatedUser.disbursingOfficer || updatedUser.fullName.toUpperCase(),
      };
      const nextMap = saveUserSchoolSettingsLocal(updatedUser.id, syncedSchoolSettings);
      setUserSettingsMap(nextMap);
      saveUserSchoolSettingsToCloud(updatedUser.id, syncedSchoolSettings).catch(console.error);
    }

    if (currentUser && currentUser.id === updatedUser.id) {
      setCurrentUser(updatedUser);
      saveCurrentUser(updatedUser);
    }
  };

  const handleDeleteUser = (userId: string) => {
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    deleteUserFromCloud(userId).catch(console.error);
  };

  const handleSaveSettings = (newSettings: SchoolSettings) => {
    if (currentUser?.role === 'user') {
      const nextMap = saveUserSchoolSettingsLocal(currentUser.id, newSettings);
      setUserSettingsMap(nextMap);
      saveUserSchoolSettingsToCloud(currentUser.id, newSettings).catch(console.error);

      const updatedUser: UserAccount = {
        ...currentUser,
        schoolName: newSettings.schoolName,
        schoolId: newSettings.schoolId,
        district: newSettings.district,
        region: newSettings.region,
        division: newSettings.division,
        disbursingOfficer: newSettings.disbursingOfficer,
        disbursingOfficerTitle: newSettings.disbursingOfficerTitle,
        schoolHead: newSettings.schoolHead,
        schoolHeadTitle: newSettings.schoolHeadTitle,
      };
      setCurrentUser(updatedUser);
      saveCurrentUser(updatedUser);
      setUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
      saveUserToCloud(updatedUser).catch(console.error);
      return;
    }

    setSettings(newSettings);
    saveSettings(newSettings);
    const nextMap = saveUserSchoolSettingsLocal('division', newSettings);
    setUserSettingsMap(nextMap);
    saveSettingsToCloud(newSettings).catch(console.error);
  };

  // Clear Demo Data & Launch Real-Time Use
  const handleClearDemoForRealTime = () => {
    clearAllForRealTimeUse();
    setChecks([]);
    setFundings([]);
    setArchives([]);
    setSystemMode('production');
    setIsDemoCompleted(true);
    setLastBackupDate(loadLastBackup());
    setEditingCheck(null);
    setActiveTab('dashboard');
    showToast(
      'Demo entries cleared successfully. Real-Time Production Mode is now active!',
      'success'
    );
  };

  // Navigation shortcuts
  const handleNavigateToNewCheck = (fund?: string) => {
    setEditingCheck(null);
    setTargetFundForNewCheck(fund);
    setActiveTab('new-check');
  };

  const handleNavigateToChecks = (fund?: string) => {
    setFilterFundForChecks(fund);
    setActiveTab('all-checks');
  };

  // If no user is logged in, show the Access Log In screen
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#f0f4f8]">
        <LoginView
          users={users}
          systemMode={systemMode}
          onLogin={handleLogin}
          showToast={showToast}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  return (
    <div className="h-screen max-h-screen overflow-hidden bg-[#f8f6f2] text-slate-800 flex flex-row w-full print:block print:h-auto print:max-h-none print:overflow-visible print:bg-white">
      {/* DepEd Sarangani Maroon Sidebar (Stationary left column; stays fixed in place while working area scrolls) */}
      <Navbar
        activeTab={activeTab}
        userRole={currentUser.role}
        settings={effectiveSettings}
        isOpen={isSidebarOpen}
        onClose={handleToggleSidebar}
        onTabChange={(tab) => {
          if (tab === 'new-check' && activeTab !== 'new-check') {
            setEditingCheck(null);
          }
          setActiveTab(tab);
        }}
      />

      {/* Main Content Area: Independent scrollable working area; adjusts width automatically beside stationary sidebar */}
      <div className="flex-1 h-screen max-h-screen overflow-y-auto overflow-x-auto min-w-0 p-2.5 sm:p-4 md:p-5 lg:p-6 flex flex-col items-center transition-all duration-300 print:block print:h-auto print:max-h-none print:overflow-visible print:p-0">
        <div className="w-full max-w-none 2xl:max-w-[1536px] space-y-4 min-w-0 print:space-y-0">
          {/* Top Header with User Info and Logout on right, Title and Menu on left */}
          <Header
            systemMode={systemMode}
            currentUser={currentUser}
            settings={effectiveSettings}
            onLogout={handleLogout}
            onSwitchToUsersTab={() => setActiveTab('users')}
            onToggleSidebar={handleToggleSidebar}
            isSidebarOpen={isSidebarOpen}
          />

          {/* Tab Content */}
          <main className="w-full transition-all">
          {activeTab === 'dashboard' && (
            <Dashboard
              balances={balances}
              checks={scopedChecks}
              fundings={scopedFundings}
              settings={effectiveSettings}
              systemMode={systemMode}
              userRole={currentUser.role}
              onNavigateToNewCheck={handleNavigateToNewCheck}
              onNavigateToChecks={handleNavigateToChecks}
              onNavigateToFundings={() => setActiveTab('fundings')}
              onNavigateToSettings={() => setActiveTab('settings')}
            />
          )}

          {activeTab === 'schools-access' && (
            <SchoolsAccess
              users={users}
              checks={checks}
              fundings={fundings}
              settings={effectiveSettings}
              userSettingsMap={userSettingsMap}
              userRole={currentUser.role}
            />
          )}

          {activeTab === 'new-check' && (
            <NewCheckView
              initialFund={targetFundForNewCheck}
              editingCheck={editingCheck}
              checks={scopedChecks}
              fundings={scopedFundings}
              userRole={currentUser.role}
              settings={effectiveSettings}
              onSave={(saved) => handleSaveCheck(saved, false)}
              onSaveAndViewDv={(saved) => handleSaveCheck(saved, true)}
              onCancel={() => {
                setEditingCheck(null);
                setActiveTab('all-checks');
              }}
              showToast={showToast}
            />
          )}

          {activeTab === 'all-checks' && (
            <AllChecks
              checks={scopedChecks}
              userRole={currentUser.role}
              settings={effectiveSettings}
              onEditCheck={handleEditCheck}
              onDeleteCheck={handleDeleteCheck}
              onToggleCleared={handleToggleCleared}
              onMarkCancelled={handleMarkCancelled}
              selectedFundFilter={filterFundForChecks}
              initialDvCheck={dvPreviewCheck}
              onClearInitialDvCheck={() => setDvPreviewCheck(null)}
              showToast={showToast}
            />
          )}

          {activeTab === 'fundings' && (
            <Fundings
              fundings={scopedFundings}
              checks={scopedChecks}
              userRole={currentUser.role}
              onAddFunding={handleAddFunding}
              onUpdateFunding={handleUpdateFunding}
              onDeleteFunding={handleDeleteFunding}
              showToast={showToast}
            />
          )}

          {activeTab === 'monthly' && (
            <MonthlyReport
              checks={scopedChecks}
              fundings={scopedFundings}
              balances={balances}
              settings={effectiveSettings}
              userRole={currentUser.role}
              users={users}
              userSettingsMap={userSettingsMap}
              systemMode={systemMode}
            />
          )}

          {activeTab === 'quarterly' && (
            <QuarterlyReport
              checks={scopedChecks}
              settings={effectiveSettings}
              userRole={currentUser.role}
              onArchiveQuarter={handleArchiveQuarter}
              showToast={showToast}
            />
          )}

          {activeTab === 'archive' && (
            <Archive
              archives={archives}
              checks={scopedChecks}
              userRole={currentUser.role}
              onRestoreArchive={handleRestoreArchive}
              showToast={showToast}
            />
          )}

          {activeTab === 'users' && (
            <UserManagement
              currentUser={currentUser}
              users={users}
              accessLogs={accessLogs}
              userSettingsMap={userSettingsMap}
              onAddUser={handleAddUser}
              onBatchAddUsers={handleBatchAddUsers}
              onUpdateUser={handleUpdateUser}
              onDeleteUser={handleDeleteUser}
              showToast={showToast}
            />
          )}

          {activeTab === 'settings' && (
            <Settings
              settings={effectiveSettings}
              systemMode={systemMode}
              isDemoCompleted={isDemoCompleted}
              userRole={currentUser.role}
              currentUser={currentUser}
              users={users}
              userSettingsMap={userSettingsMap}
              onNavigateToUsers={() => setActiveTab('users')}
              onSaveSettings={handleSaveSettings}
              onClearDemoForRealTime={handleClearDemoForRealTime}
              showToast={showToast}
            />
          )}

          {activeTab === 'backup' && (
            <Backup
              lastBackupDate={lastBackupDate}
              checksCount={scopedChecks.length}
              fundingsCount={scopedFundings.length}
              archivesCount={archives.length}
              onRestoreData={handleRestoreData}
              showToast={showToast}
            />
          )}
        </main>
      </div>
    </div>

    {/* Floating Alerts & Toasts */}
    <ToastContainer toasts={toasts} onDismiss={dismissToast} />
  </div>
  );
}
