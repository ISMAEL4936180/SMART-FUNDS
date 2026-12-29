import React, { useState, useRef } from 'react';
import { UserAccount, AccessLog, UserRole, SchoolSettings } from '../types';
import {
  Users,
  UserPlus,
  ShieldCheck,
  UserCheck,
  UserX,
  Pencil,
  Trash2,
  KeyRound,
  History,
  Lock,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  X,
  Save,
  Check,
  FileUp,
} from 'lucide-react';
import {
  recordAccessLog,
  getEffectiveSchoolSettingsForUser,
  validateUniqueSchoolProfile,
} from '../utils/storage';

interface UserManagementProps {
  currentUser: UserAccount;
  users: UserAccount[];
  accessLogs: AccessLog[];
  userSettingsMap?: Record<string, SchoolSettings>;
  onAddUser: (user: UserAccount) => void;
  onBatchAddUsers?: (newUsers: UserAccount[]) => void;
  onUpdateUser: (user: UserAccount) => void;
  onDeleteUser: (userId: string) => void;
  showToast: (message: string, type: 'error' | 'success' | 'warning') => void;
}

interface ParsedBatchUser {
  rowNumber: number;
  username: string;
  fullName: string;
  role: UserRole;
  title: string;
  password: string;
  isActive: boolean;
  schoolName?: string;
  schoolId?: string;
  district?: string;
  isValid: boolean;
  errors: string[];
}

export const UserManagement: React.FC<UserManagementProps> = ({
  currentUser,
  users,
  accessLogs,
  userSettingsMap = {},
  onAddUser,
  onBatchAddUsers,
  onUpdateUser,
  onDeleteUser,
  showToast,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'users' | 'logs'>('users');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);

  // Form states
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('user');
  const [title, setTitle] = useState('');
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [schoolName, setSchoolName] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [district, setDistrict] = useState('Alabel District');
  const [schoolHead, setSchoolHead] = useState('');

  // Batch upload states
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [batchFileName, setBatchFileName] = useState('');
  const [parsedBatchUsers, setParsedBatchUsers] = useState<ParsedBatchUser[]>([]);

  const isAdmin = currentUser.role === 'admin';
  const isMonitor = currentUser.role === 'monitor';

  const handleOpenAddModal = () => {
    if (isMonitor) {
      showToast('Division Monitors cannot add users. Please contact the System Administrator.', 'warning');
      return;
    }
    setEditingUser(null);
    setUsername('');
    setFullName('');
    setRole('user');
    setTitle('');
    setPassword('');
    setIsActive(true);
    setSchoolName('');
    setSchoolId('');
    setDistrict('');
    setSchoolHead('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (user: UserAccount) => {
    if (isMonitor) {
      showToast('Division Monitors cannot edit user credentials', 'warning');
      return;
    }
    const effective =
      user.role === 'user' ? getEffectiveSchoolSettingsForUser(user, userSettingsMap) : null;
    setEditingUser(user);
    setUsername(user.username);
    setFullName(user.fullName);
    setRole(user.role);
    setTitle(user.title);
    setPassword(user.password);
    setIsActive(user.isActive);
    setSchoolName(effective?.schoolName || user.schoolName || '');
    setSchoolId(effective?.schoolId || user.schoolId || '');
    setDistrict(effective?.district || user.district || '');
    setSchoolHead(effective?.schoolHead || user.schoolHead || '');
    setIsModalOpen(true);
  };

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();

    if (isMonitor) {
      showToast('Division Monitors cannot save user modifications', 'error');
      return;
    }

    if (!username.trim() || !fullName.trim() || !password.trim()) {
      showToast('Please fill out all required fields', 'error');
      return;
    }

    // Check duplicate username
    const duplicate = users.some(
      (u) =>
        u.id !== editingUser?.id &&
        u.username.toLowerCase() === username.trim().toLowerCase()
    );
    if (duplicate) {
      showToast(`Username "${username.trim()}" is already taken`, 'error');
      return;
    }

    // Enforce unique School Name, School ID, and Official Report Signatories across School Users
    if (role === 'user') {
      const existingEffective = editingUser
        ? getEffectiveSchoolSettingsForUser(editingUser, userSettingsMap)
        : null;
      const candidateDisbursing =
        existingEffective?.disbursingOfficer?.trim() || fullName.trim().toUpperCase();
      const uniqueError = validateUniqueSchoolProfile(
        {
          schoolName: schoolName.trim().toUpperCase(),
          schoolId: schoolId.trim(),
          disbursingOfficer: candidateDisbursing,
          schoolHead: schoolHead.trim().toUpperCase(),
        },
        editingUser?.id,
        users,
        userSettingsMap
      );
      if (uniqueError) {
        showToast(uniqueError, 'error');
        return;
      }
    }

    const schoolAssignmentFields =
      role === 'user'
        ? {
            ...(schoolName.trim() ? { schoolName: schoolName.trim().toUpperCase() } : {}),
            ...(schoolId.trim() ? { schoolId: schoolId.trim() } : {}),
            ...(district.trim() ? { district: district.trim() } : {}),
            ...(schoolHead.trim() ? { schoolHead: schoolHead.trim().toUpperCase() } : {}),
            disbursingOfficer:
              (editingUser && userSettingsMap[editingUser.id]?.disbursingOfficer) ||
              editingUser?.disbursingOfficer ||
              fullName.trim().toUpperCase(),
          }
        : {};

    if (editingUser) {
      const {
        schoolName: _sn,
        schoolId: _si,
        district: _d,
        schoolHead: _sh,
        ...restEditingUser
      } = editingUser;
      const updated: UserAccount = {
        ...restEditingUser,
        username: username.trim(),
        fullName: fullName.trim(),
        role,
        title:
          title.trim() ||
          (role === 'admin'
            ? 'System Administrator'
            : role === 'monitor'
            ? 'Division Monitor / EPS II'
            : 'School Disbursing Officer'),
        password: password.trim(),
        isActive,
        ...schoolAssignmentFields,
      };
      onUpdateUser(updated);
      showToast(`User ${updated.fullName} updated successfully`, 'success');
    } else {
      const newUser: UserAccount = {
        id: `usr-${Date.now()}`,
        username: username.trim(),
        fullName: fullName.trim(),
        role,
        title:
          title.trim() ||
          (role === 'admin'
            ? 'System Administrator'
            : role === 'monitor'
            ? 'Division Monitor / EPS II'
            : 'School Disbursing Officer'),
        password: password.trim(),
        isActive,
        createdAt: new Date().toISOString().slice(0, 10),
        ...schoolAssignmentFields,
      };
      onAddUser(newUser);
      showToast(`User ${newUser.fullName} created successfully`, 'success');
    }

    setIsModalOpen(false);
  };

  const handleToggleActive = (user: UserAccount) => {
    if (isMonitor) {
      showToast('Division Monitors cannot modify account status', 'warning');
      return;
    }
    if (user.id === currentUser.id) {
      showToast('You cannot deactivate your own logged-in account', 'warning');
      return;
    }
    const updated: UserAccount = {
      ...user,
      isActive: !user.isActive,
    };
    onUpdateUser(updated);
    showToast(
      `Account ${user.username} ${updated.isActive ? 'activated' : 'deactivated'}`,
      'success'
    );
  };

  const handleDelete = (user: UserAccount) => {
    if (isMonitor) {
      showToast('Division Monitors cannot delete user accounts', 'warning');
      return;
    }
    if (user.id === currentUser.id) {
      showToast('You cannot delete your own logged-in account', 'error');
      return;
    }
    onDeleteUser(user.id);
    showToast(`User ${user.username} deleted successfully`, 'success');
  };

  // CSV Template Download
  const handleDownloadTemplate = () => {
    const headers = ['username', 'fullName', 'role', 'title', 'password', 'isActive', 'schoolName', 'schoolId', 'district'];
    const sampleRows = [
      ['clerk_roberto', 'Roberto M. Gomez', 'user', 'School Bookkeeper', 'Pass1234!', 'true', 'ALEGRIA NATIONAL HIGH SCHOOL', '304567', 'Alabel District'],
      ['head_santos', 'Elena R. Santos', 'admin', 'Assistant Principal', 'AdminPass2026', 'true', '', '', ''],
      ['disbursing_ana', 'Ana P. Reyes', 'user', 'Disbursing Officer II', 'Teacher#2026', 'true', 'MALAPATAN NATIONAL HIGH SCHOOL', '304588', 'Malapatan District'],
      ['finance_june', 'June C. Dela Cruz', 'user', 'Senior Clerk', 'JuneDepEd#26', 'true', 'KIAMBA NATIONAL HIGH SCHOOL', '304612', 'Kiamba District'],
    ];

    const csvContent = [
      headers.join(','),
      ...sampleRows.map((row) =>
        row.map((val) => `"${val.replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'users_batch_upload_template.csv';
    link.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded users_batch_upload_template.csv', 'success');
  };

  // CSV Parser supporting quotes and commas
  const parseCSVLines = (text: string): string[][] => {
    const lines: string[][] = [];
    const rawLines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);

    for (const rawLine of rawLines) {
      const row: string[] = [];
      let insideQuotes = false;
      let field = '';

      for (let i = 0; i < rawLine.length; i++) {
        const char = rawLine[i];
        if (char === '"') {
          if (insideQuotes && rawLine[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            insideQuotes = !insideQuotes;
          }
        } else if (char === ',' && !insideQuotes) {
          row.push(field.trim());
          field = '';
        } else {
          field += char;
        }
      }
      row.push(field.trim());
      lines.push(row);
    }
    return lines;
  };

  // File Upload Handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setBatchFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const rows = parseCSVLines(text);

        if (rows.length === 0) {
          showToast('The uploaded CSV file is empty', 'error');
          return;
        }

        // Check if first row is header
        const headerRow = rows[0].map((h) => h.toLowerCase().replace(/[^a-z]/g, ''));
        const hasHeader =
          headerRow.includes('username') ||
          headerRow.includes('fullname') ||
          headerRow.includes('name');

        const dataRows = hasHeader ? rows.slice(1) : rows;

        if (dataRows.length === 0) {
          showToast('No user data rows found in CSV file', 'error');
          return;
        }

        // Map column indices
        let userIdx = 0;
        let nameIdx = 1;
        let roleIdx = 2;
        let titleIdx = 3;
        let passIdx = 4;
        let activeIdx = 5;
        let schoolNameIdx = 6;
        let schoolIdIdx = 7;
        let districtIdx = 8;

        if (hasHeader) {
          headerRow.forEach((col, idx) => {
            if (col === 'username' || col === 'user') userIdx = idx;
            else if (col === 'fullname' || col === 'name') nameIdx = idx;
            else if (col === 'role') roleIdx = idx;
            else if (col === 'title' || col === 'designation' || col === 'position') titleIdx = idx;
            else if (col === 'password' || col === 'pass') passIdx = idx;
            else if (col === 'isactive' || col === 'active' || col === 'status') activeIdx = idx;
            else if (col === 'schoolname' || col === 'school') schoolNameIdx = idx;
            else if (col === 'schoolid') schoolIdIdx = idx;
            else if (col === 'district') districtIdx = idx;
          });
        }

        const existingUsernames = new Set(users.map((u) => u.username.toLowerCase()));
        const existingSchoolIds = new Set(
          users
            .filter((u) => u.role === 'user')
            .map((u) => getEffectiveSchoolSettingsForUser(u, userSettingsMap).schoolId.trim().toUpperCase())
            .filter(Boolean)
        );
        const existingSchoolNames = new Set(
          users
            .filter((u) => u.role === 'user')
            .map((u) => getEffectiveSchoolSettingsForUser(u, userSettingsMap).schoolName.trim().toUpperCase())
            .filter(Boolean)
        );
        const seenInBatch = new Set<string>();
        const seenSchoolIdsInBatch = new Set<string>();
        const seenSchoolNamesInBatch = new Set<string>();

        const parsedUsers: ParsedBatchUser[] = dataRows.map((row, index) => {
          const rowNumber = index + (hasHeader ? 2 : 1);
          const rawUsername = (row[userIdx] || '').trim();
          const rawFullName = (row[nameIdx] || '').trim();
          const rawRole = (row[roleIdx] || '').toLowerCase().trim();
          const rawTitle = (row[titleIdx] || '').trim();
          const rawPassword = (row[passIdx] || '').trim();
          const rawActive = (row[activeIdx] || '').toLowerCase().trim();
          const rawSchoolName = (row[schoolNameIdx] || '').trim();
          const rawSchoolId = (row[schoolIdIdx] || '').trim();
          const rawDistrict = (row[districtIdx] || '').trim();

          const errors: string[] = [];

          // Validate Username
          if (!rawUsername) {
            errors.push('Missing username');
          } else if (existingUsernames.has(rawUsername.toLowerCase())) {
            errors.push('Username already exists in system');
          } else if (seenInBatch.has(rawUsername.toLowerCase())) {
            errors.push('Duplicate username in this CSV');
          } else {
            seenInBatch.add(rawUsername.toLowerCase());
          }

          // Validate Full Name
          if (!rawFullName) {
            errors.push('Missing full name');
          }

          // Validate Role
          let role: UserRole = 'user';
          if (rawRole === 'admin' || rawRole === 'administrator' || rawRole === 'system administrator') {
            role = 'admin';
          } else if (rawRole === 'monitor' || rawRole === 'division monitor' || rawRole === 'auditor') {
            role = 'monitor';
          } else if (rawRole === 'user' || rawRole === 'staff' || rawRole === '' || rawRole === 'clerk') {
            role = 'user';
          } else {
            errors.push(`Invalid role "${rawRole}" (must be admin, monitor, or user)`);
          }

          if (role === 'user') {
            const normId = rawSchoolId.toUpperCase();
            const normName = rawSchoolName.toUpperCase();
            if (normId) {
              if (existingSchoolIds.has(normId) || seenSchoolIdsInBatch.has(normId)) {
                errors.push(`Duplicate School ID "${rawSchoolId}"`);
              } else {
                seenSchoolIdsInBatch.add(normId);
              }
            }
            if (normName) {
              if (existingSchoolNames.has(normName) || seenSchoolNamesInBatch.has(normName)) {
                errors.push(`Duplicate School Name "${rawSchoolName}"`);
              } else {
                seenSchoolNamesInBatch.add(normName);
              }
            }
          }

          // Validate Password
          if (!rawPassword) {
            errors.push('Missing password');
          } else if (rawPassword.length < 4) {
            errors.push('Password must be at least 4 characters');
          }

          // Parse isActive
          const isActive =
            rawActive === 'false' || rawActive === '0' || rawActive === 'no' || rawActive === 'inactive'
              ? false
              : true;

          const title = rawTitle || (role === 'admin' ? 'School Administrator' : 'Staff / Disbursing Officer');

          return {
            rowNumber,
            username: rawUsername,
            fullName: rawFullName,
            role,
            title,
            password: rawPassword,
            isActive,
            schoolName: rawSchoolName ? rawSchoolName.toUpperCase() : undefined,
            schoolId: rawSchoolId || undefined,
            district: rawDistrict || undefined,
            isValid: errors.length === 0,
            errors,
          };
        });

        setParsedBatchUsers(parsedUsers);
        setIsBatchModalOpen(true);
      } catch (err) {
        showToast('Error reading or parsing CSV file', 'error');
      }
    };
    reader.readAsText(file);

    // Reset input value so same file can be chosen again if needed
    e.target.value = '';
  };

  // Execute Batch Import
  const handleExecuteBatchImport = () => {
    const validRows = parsedBatchUsers.filter((u) => u.isValid);

    if (validRows.length === 0) {
      showToast('No valid rows available to import', 'error');
      return;
    }

    const newUsers: UserAccount[] = validRows.map((v, idx) => ({
      id: `usr-batch-${Date.now()}-${idx}`,
      username: v.username,
      fullName: v.fullName,
      role: v.role,
      title: v.title,
      password: v.password,
      isActive: v.isActive,
      createdAt: new Date().toISOString().slice(0, 10),
      ...(v.role === 'user' && v.schoolName ? { schoolName: v.schoolName } : {}),
      ...(v.role === 'user' && v.schoolId ? { schoolId: v.schoolId } : {}),
      ...(v.role === 'user' && v.district ? { district: v.district } : {}),
    }));

    if (onBatchAddUsers) {
      onBatchAddUsers(newUsers);
    } else {
      newUsers.forEach((u) => onAddUser(u));
    }

    // Log the batch upload in security access logs
    recordAccessLog(
      currentUser.username,
      currentUser.fullName,
      currentUser.role,
      'LOGIN',
      'SUCCESS',
      `Batch imported ${newUsers.length} user accounts via CSV file (${batchFileName})`
    );

    showToast(`Successfully imported ${newUsers.length} users from CSV!`, 'success');
    setIsBatchModalOpen(false);
  };

  const handleExportLogsCSV = () => {
    const headers = ['LOG ID', 'DATE & TIME', 'USERNAME', 'FULL NAME', 'ROLE', 'ACTION', 'STATUS', 'DETAILS'];
    const rows = accessLogs.map((l) => [
      `"${l.id}"`,
      `"${l.timestamp}"`,
      `"${l.username}"`,
      `"${l.fullName}"`,
      `"${l.role}"`,
      `"${l.action}"`,
      `"${l.status}"`,
      `"${(l.details || '').replace(/"/g, '""')}"`,
    ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(',')), ''].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Access_Log_History_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // If user is standard User, show their profile and view-only notice
  if (!isAdmin && !isMonitor) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <h2 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2">
              <Users className="w-5 h-5 text-[#7B1113]" />
              <span>User Profile &amp; Access</span>
            </h2>
            <span className="text-xs px-3 py-1 rounded-full bg-slate-100 font-bold text-slate-700">
              Role: School User
            </span>
          </div>

          {/* Current User Card */}
          <div className="rounded-xl border border-slate-200 p-5 bg-slate-50 flex items-start gap-4">
            <div className="w-14 h-14 rounded-full bg-[#7B1113] text-white flex items-center justify-center font-bold text-xl">
              {currentUser.fullName.charAt(0)}
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-base text-slate-900">{currentUser.fullName}</h3>
              <p className="text-xs text-slate-600 font-medium">
                @{currentUser.username} • {currentUser.title}
              </p>
              <div className="pt-1 flex items-center gap-2">
                <span className="text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-green-100 text-green-800">
                  ● Active Status
                </span>
                <span className="text-[11px] text-slate-500">
                  Last Login: {currentUser.lastLogin || 'Current Session'}
                </span>
              </div>
            </div>
          </div>

          {/* Notice about permissions */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-5 flex items-start gap-3">
            <Lock className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <div className="text-xs text-blue-900 space-y-1">
              <p className="font-bold">Administrative User Management Restricted</p>
              <p className="text-blue-800 leading-relaxed">
                As a <strong>School User</strong>, you have full privileges to issue checks, record fund deposits, generate monthly and quarterly reports, and monitor balances. Creating, adding, and configuring system user accounts is reserved for the <strong>System Administrator</strong>.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const validBatchCount = parsedBatchUsers.filter((u) => u.isValid).length;
  const invalidBatchCount = parsedBatchUsers.filter((u) => !u.isValid).length;

  // System Administrator & Division Monitor View
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Division Monitor Audit Notice */}
      {isMonitor && (
        <div className="rounded-2xl border border-purple-200 bg-purple-50/90 p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="p-2 sm:p-2.5 rounded-xl bg-purple-200 text-purple-900 font-bold shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-purple-950">
                  Division Monitor — User Directory &amp; Security Logs Audit View
                </h3>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-900 text-purple-100">
                  Audit Access
                </span>
              </div>
              <p className="text-xs text-purple-900/90 mt-0.5">
                Division Monitors have supervisory authority to review all registered accounts and audit login security logs across SDO Sarangani schools. <strong>Creating, batch importing, and modifying user accounts are strictly reserved</strong> for the designated System Administrator.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 md:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2">
              <Users className="w-5 h-5 text-[#7B1113]" />
              <span>
                {isAdmin
                  ? 'User Management & Access Log In'
                  : 'Division User Directory & Security Logs'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdmin
                ? 'System Administrator portal for user creation, roles, and security audit logs'
                : 'Supervisory inspection of user credentials and division access history'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Download CSV Template Button */}
            {isAdmin && (
              <button
                onClick={handleDownloadTemplate}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                title="Download CSV template for batch user import"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Download CSV Template</span>
              </button>
            )}

            {/* Batch Upload Button - Admin Only */}
            {isAdmin && (
              <>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-lg border border-blue-300 bg-blue-50/80 hover:bg-blue-100/90 text-[#7B1113] text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                  title="Upload CSV file to add multiple users at once"
                >
                  <FileUp className="w-4 h-4 text-[#7B1113]" />
                  <span>Batch Upload CSV</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </>
            )}

            {/* Add Single User Button - Admin Only */}
            {isAdmin ? (
              <button
                onClick={handleOpenAddModal}
                className="px-4 py-2 rounded-lg bg-[#7B1113] text-white text-xs font-bold hover:bg-[#5B0B0E] transition flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>+ Add User</span>
              </button>
            ) : (
              <span
                title="Division Monitors cannot create users. Reserved for System Administrator."
                className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-500 text-xs font-medium border border-slate-200 flex items-center gap-1"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Add User (Admin Only)</span>
              </span>
            )}
          </div>
        </div>

        {/* Sub-tab Navigation */}
        <div className="flex items-center gap-2 border-b border-slate-200">
          <button
            onClick={() => setActiveSubTab('users')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'users'
                ? 'border-[#7B1113] text-[#7B1113]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Users ({users.length})</span>
          </button>
          <button
            onClick={() => setActiveSubTab('logs')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition cursor-pointer flex items-center gap-1.5 ${
              activeSubTab === 'logs'
                ? 'border-[#7B1113] text-[#7B1113]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Access Log In Records ({accessLogs.length})</span>
          </button>
        </div>

        {/* Tab 1: Users List */}
        {activeSubTab === 'users' && (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#5B0B0E] text-white text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-3 px-4">USER / ACCOUNT</th>
                    <th className="py-3 px-4">ROLE &amp; PERMISSIONS</th>
                    <th className="py-3 px-4">DESIGNATION / TITLE</th>
                    <th className="py-3 px-4 text-center">STATUS</th>
                    <th className="py-3 px-4">LAST LOGIN</th>
                    <th className="py-3 px-4 text-center">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser.id;
                    const isUserAdmin = u.role === 'admin';

                    return (
                      <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                                isUserAdmin
                                  ? 'bg-blue-100 text-blue-800 border border-blue-300'
                                  : 'bg-slate-100 text-slate-800 border border-slate-300'
                              }`}
                            >
                              {u.fullName.charAt(0)}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <span>{u.fullName}</span>
                                {isSelf && (
                                  <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded font-semibold">
                                    You
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500">@{u.username}</div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          {u.role === 'admin' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                              <span>👑</span> System Administrator
                            </span>
                          ) : u.role === 'monitor' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-900 border border-purple-300">
                              <span>🔍</span> Division Monitor
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                              <span>👤</span> School User
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-slate-700 font-medium">
                          <div>{u.title}</div>
                          {u.role === 'user' ? (
                            (() => {
                              const eff = getEffectiveSchoolSettingsForUser(u, userSettingsMap);
                              return (
                                <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                                  {eff.logoUrl && (
                                    <img
                                      src={eff.logoUrl}
                                      alt={eff.schoolName || u.fullName}
                                      className="w-4 h-4 object-contain shrink-0"
                                    />
                                  )}
                                  {eff.schoolName ? (
                                    <span>
                                      🏫 {eff.schoolName}
                                      {eff.schoolId ? ` (ID: ${eff.schoolId})` : ''}
                                      {eff.district ? ` • ${eff.district}` : ''}
                                    </span>
                                  ) : (
                                    <span className="italic text-slate-400">
                                      School profile editable by user in School Settings
                                    </span>
                                  )}
                                </div>
                              );
                            })()
                          ) : (
                            <div className="text-[10px] font-bold text-[#7B1113] uppercase mt-0.5">
                              DIVISION OFFICE
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-center">
                          {u.isActive ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-green-100 text-green-800 border border-green-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                              Inactive
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-slate-500 text-[11px]">
                          {u.lastLogin || 'Never'}
                        </td>

                        <td className="py-3 px-4 text-center">
                          {isAdmin ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => handleOpenEditModal(u)}
                                title="Edit user details"
                                className="p-1.5 rounded bg-amber-500 hover:bg-amber-600 text-white transition cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>

                              {!isSelf && (
                                <button
                                  onClick={() => handleToggleActive(u)}
                                  title={u.isActive ? 'Deactivate account' : 'Activate account'}
                                  className={`p-1.5 rounded text-white transition cursor-pointer ${
                                    u.isActive
                                      ? 'bg-slate-500 hover:bg-slate-600'
                                      : 'bg-green-600 hover:bg-green-700'
                                  }`}
                                >
                                  {u.isActive ? (
                                    <UserX className="w-3.5 h-3.5" />
                                  ) : (
                                    <UserCheck className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}

                              {!isSelf && (
                                <button
                                  onClick={() => handleDelete(u)}
                                  title="Delete user"
                                  className="p-1.5 rounded bg-red-600 hover:bg-red-700 text-white transition cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] font-semibold text-slate-400 italic">
                              View Only
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Access Log In History */}
        {activeSubTab === 'logs' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-600 font-semibold">
                Audit Trail of User Access Log Ins &amp; Security Events
              </span>
              <button
                onClick={handleExportLogsCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Access Log CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#5B0B0E] text-white text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-3 px-4">DATE &amp; TIME</th>
                    <th className="py-3 px-4">USERNAME</th>
                    <th className="py-3 px-4">FULL NAME</th>
                    <th className="py-3 px-4">ROLE</th>
                    <th className="py-3 px-4">EVENT ACTION</th>
                    <th className="py-3 px-4 text-center">STATUS</th>
                    <th className="py-3 px-4">DETAILS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {accessLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {log.timestamp}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900">@{log.username}</td>
                      <td className="py-3 px-4 text-slate-800">{log.fullName}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                            log.role === 'admin'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {log.role === 'admin' ? 'Admin' : 'User'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{log.action}</td>
                      <td className="py-3 px-4 text-center">
                        {log.status === 'SUCCESS' ? (
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-green-100 text-green-800">
                            Success
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800">
                            Failed
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 text-[11px]">{log.details || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Batch Upload Preview & Validation */}
      {isBatchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-scale-up">
            {/* Header */}
            <div className="px-6 py-4 bg-[#7B1113] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="w-5 h-5 text-emerald-300" />
                <div>
                  <h3 className="font-bold text-base leading-tight">Batch Upload Users from CSV</h3>
                  <p className="text-xs text-blue-200">File: {batchFileName}</p>
                </div>
              </div>
              <button
                onClick={() => setIsBatchModalOpen(false)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Validation Overview Bar */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 shrink-0 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-slate-600">Total in File:</span>
                  <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                    {parsedBatchUsers.length}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-emerald-700">Valid &amp; Ready:</span>
                  <span className="font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                    {validBatchCount}
                  </span>
                </div>
                {invalidBatchCount > 0 && (
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-rose-700">Errors to Skip:</span>
                    <span className="font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded border border-rose-300">
                      {invalidBatchCount}
                    </span>
                  </div>
                )}
              </div>

              <div className="text-[11px] text-slate-500">
                Only valid entries will be added to the system database.
              </div>
            </div>

            {/* Table Preview */}
            <div className="p-6 overflow-y-auto grow">
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-bold text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 px-3 text-center">Row</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Username</th>
                      <th className="py-2.5 px-3">Full Name</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Designation / Title</th>
                      <th className="py-2.5 px-3">Password</th>
                      <th className="py-2.5 px-3 text-center">Active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedBatchUsers.map((item) => (
                      <tr
                        key={item.rowNumber}
                        className={item.isValid ? 'hover:bg-slate-50' : 'bg-red-50/60 hover:bg-red-50'}
                      >
                        <td className="py-2 px-3 text-center font-mono text-[11px] text-slate-500">
                          {item.rowNumber}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {item.isValid ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-800 border border-green-200">
                              <Check className="w-3 h-3 text-green-600" />
                              Ready
                            </span>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 border border-red-200"
                              title={item.errors.join(', ')}
                            >
                              <AlertCircle className="w-3 h-3 text-red-600" />
                              {item.errors[0]}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900">
                          {item.username || <span className="text-red-500 italic">missing</span>}
                        </td>
                        <td className="py-2 px-3 text-slate-800">
                          {item.fullName || <span className="text-red-500 italic">missing</span>}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                              item.role === 'admin'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {item.role === 'admin' ? '👑 Admin' : '👤 User'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-600">{item.title}</td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-700">
                          {item.password ? '••••••••' : <span className="text-red-500 italic">missing</span>}
                        </td>
                        <td className="py-2 px-3 text-center">
                          {item.isActive ? (
                            <span className="text-green-700 font-bold text-[11px]">Yes</span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">No</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 shrink-0 flex items-center justify-between">
              <div className="text-xs text-slate-600">
                {validBatchCount > 0 ? (
                  <span>
                    Ready to create <strong className="text-slate-900">{validBatchCount} user account(s)</strong>.
                  </span>
                ) : (
                  <span className="text-rose-600 font-medium">
                    No valid rows found. Please fix the CSV file and re-upload.
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsBatchModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={validBatchCount === 0}
                  onClick={handleExecuteBatchImport}
                  className="px-5 py-2 rounded-lg bg-[#7B1113] hover:bg-[#1a4f78] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold shadow-xs transition cursor-pointer flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Import {validBatchCount} User{validBatchCount !== 1 ? 's' : ''}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Single User */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-scale-up">
            <div className="px-6 py-4 bg-[#7B1113] text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-300" />
                <span>{editingUser ? 'Edit User Account' : 'Add New User'}</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                  Username *
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. clerk1 or jdelacruz"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Juan D. Dela Cruz"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                  Access Role *
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium"
                >
                  <option value="user">1. User (School Disbursing Officer / Clerk)</option>
                  <option value="monitor">2. Division Monitor (Supervisory audit across all schools; cannot add users)</option>
                  <option value="admin">3. System Administrator (Full division control &amp; user management)</option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  {role === 'admin'
                    ? 'Administrator has full privileges, including user creation & account management.'
                    : role === 'monitor'
                    ? 'Division Monitor can view all schools, reports, and check registries, but cannot add new users.'
                    : 'School user can issue checks, record fundings, and manage school financial records.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                  Position / Designation Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Disbursing Officer / Bookkeeper"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>

              {role === 'user' && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div>
                    <div className="text-[11px] font-extrabold text-[#7B1113] uppercase tracking-wider">
                      School Assignment (Optional — Editable by User)
                    </div>
                    <p className="text-[10.5px] text-slate-500 mt-0.5">
                      Each School User must have a unique School Name, School ID, and Official Report Signatories. Once created, the School User can edit their own School Info, Official Logo &amp; Signatories.
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                      School Name
                    </label>
                    <input
                      type="text"
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                      placeholder="e.g. ALEGRIA NATIONAL HIGH SCHOOL"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white uppercase"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                        School ID
                      </label>
                      <input
                        type="text"
                        value={schoolId}
                        onChange={(e) => setSchoolId(e.target.value)}
                        placeholder="e.g. 304567"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                        District
                      </label>
                      <select
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        className="w-full px-2.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      >
                        <option value="">Select District (Optional)</option>
                        <option value="Alabel District">Alabel District</option>
                        <option value="Malapatan District">Malapatan District</option>
                        <option value="Glan District">Glan District</option>
                        <option value="Kiamba District">Kiamba District</option>
                        <option value="Maasim District">Maasim District</option>
                        <option value="Maitum District">Maitum District</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                      School Head / Principal (Signatory)
                    </label>
                    <input
                      type="text"
                      value={schoolHead}
                      onChange={(e) => setSchoolHead(e.target.value)}
                      placeholder="e.g. PRINCIPAL FULL NAME (Optional)"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white uppercase"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                  Password *
                </label>
                <input
                  type="text"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter account password"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-mono"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isActiveToggle"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300"
                />
                <label htmlFor="isActiveToggle" className="text-xs font-semibold text-slate-700 cursor-pointer">
                  Active Account (Permit access to login)
                </label>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#7B1113] text-white text-xs font-bold hover:bg-[#1a4f78] cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingUser ? 'Save Changes' : 'Create User'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
