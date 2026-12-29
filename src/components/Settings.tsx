import React, { useState, useEffect } from 'react';
import { SchoolSettings, UserRole, UserAccount } from '../types';
import { validateUniqueSchoolProfile } from '../utils/storage';
import {
  Save,
  RotateCcw,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Users,
  Upload,
  Image as ImageIcon,
  Trash2,
  Landmark,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

interface SettingsProps {
  settings: SchoolSettings;
  systemMode: 'demo' | 'production';
  isDemoCompleted: boolean;
  userRole?: UserRole;
  currentUser?: UserAccount | null;
  users?: UserAccount[];
  userSettingsMap?: Record<string, SchoolSettings>;
  onNavigateToUsers?: () => void;
  onSaveSettings: (settings: SchoolSettings) => void;
  onClearDemoForRealTime: () => void;
  showToast: (message: string, type: 'error' | 'success' | 'warning') => void;
}

function compressLogoDataUrl(rawDataUrl: string, mimeType: string): Promise<string> {
  return new Promise((resolve) => {
    // Keep crisp SVG logos directly if well within Firestore document size limits
    if (mimeType === 'image/svg+xml' && rawDataUrl.length < 350_000) {
      resolve(rawDataUrl);
      return;
    }

    const img = new Image();
    img.onload = () => {
      try {
        const MAX_DIM = 320;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let compressed = canvas.toDataURL('image/png');
        if (compressed.length > 450_000) {
          compressed = canvas.toDataURL('image/webp', 0.85);
        }
        resolve(compressed);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export const Settings: React.FC<SettingsProps> = ({
  settings,
  systemMode,
  isDemoCompleted,
  userRole = 'admin',
  currentUser,
  users = [],
  userSettingsMap = {},
  onNavigateToUsers,
  onSaveSettings,
  onClearDemoForRealTime,
  showToast,
}) => {
  const [formData, setFormData] = useState<SchoolSettings>({ ...settings });
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setFormData({ ...settings });
    setValidationError(null);
  }, [settings, currentUser?.id]);

  const handleChange = (field: keyof SchoolSettings, value: string) => {
    if (validationError) setValidationError(null);
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please upload a valid image file (PNG, JPG, SVG, WebP)', 'error');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      showToast('Logo file size must be less than 2MB', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const result = event.target?.result as string;
      const optimizedLogo = await compressLogoDataUrl(result, file.type);
      setFormData((prev) => ({ ...prev, logoUrl: optimizedLogo }));
      showToast('School logo uploaded successfully. Click Save Settings to apply.', 'success');
    };
    reader.onerror = () => {
      showToast('Failed to read image file', 'error');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveLogo = () => {
    setFormData((prev) => ({ ...prev, logoUrl: undefined }));
    showToast('School logo removed. Default system icon will be used.', 'warning');
  };

  const isDivisionRole = userRole === 'admin' || userRole === 'monitor';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!isDivisionRole) {
      const normalized: SchoolSettings = {
        ...formData,
        schoolName: formData.schoolName.trim().toUpperCase(),
        schoolId: formData.schoolId.trim(),
        region: formData.region.trim(),
        division: formData.division.trim(),
        district: formData.district.trim(),
        disbursingOfficer: formData.disbursingOfficer.trim().toUpperCase(),
        disbursingOfficerTitle: formData.disbursingOfficerTitle.trim(),
        schoolHead: formData.schoolHead.trim().toUpperCase(),
        schoolHeadTitle: formData.schoolHeadTitle.trim(),
      };

      if (
        !normalized.schoolName ||
        !normalized.schoolId ||
        !normalized.region ||
        !normalized.division ||
        !normalized.district ||
        !normalized.disbursingOfficer ||
        !normalized.disbursingOfficerTitle ||
        !normalized.schoolHead ||
        !normalized.schoolHeadTitle
      ) {
        const msg = 'Please complete all required School Information and Official Report Signatory fields.';
        setValidationError(msg);
        showToast(msg, 'error');
        return;
      }

      const duplicateError = validateUniqueSchoolProfile(
        normalized,
        currentUser?.id,
        users,
        userSettingsMap
      );
      if (duplicateError) {
        setValidationError(duplicateError);
        showToast(duplicateError, 'error');
        return;
      }

      setFormData(normalized);
      onSaveSettings(normalized);
      showToast('Your School Information, Official Logo & Signatories have been saved!', 'success');
      return;
    }

    onSaveSettings(formData);
    showToast('Division and position settings saved successfully', 'success');
  };

  const handleResetToRealTime = () => {
    onClearDemoForRealTime();
    setShowConfirmReset(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 md:p-8 space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <h2 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2">
            <span>⚙️</span>{' '}
            {isDivisionRole
              ? userRole === 'admin'
                ? 'System Administrator Settings'
                : 'Division Monitor Settings'
              : 'School & Report Settings'}
          </h2>
          <span className="text-xs text-slate-500 font-medium">
            {isDivisionRole
              ? 'Division Office & Position Profile'
              : currentUser
              ? `Account: @${currentUser.username}`
              : 'Official DepEd Header Details'}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {isDivisionRole ? (
            /* System Administrator / Division Monitor Settings: ONLY Division and Position. No School Required. */
            <div className="space-y-6">
              <div className="p-4 rounded-xl border border-amber-200/90 bg-amber-50/70 flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-100 text-amber-900 shrink-0 mt-0.5">
                  <ShieldCheck className="w-5 h-5 text-amber-800" />
                </div>
                <div className="text-xs text-amber-950 leading-relaxed">
                  <strong>System Administrator Profile:</strong> Only <strong>Division</strong> and <strong>Position</strong> are required. School Name and School ID are not required for division administrative and monitoring accounts.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 tracking-wider uppercase">
                    SCHOOLS DIVISION *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.division}
                    onChange={(e) => handleChange('division', e.target.value)}
                    placeholder="e.g. Schools Division of Sarangani"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white font-medium text-slate-900"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Official division designation shown on headers &amp; reports.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 tracking-wider uppercase">
                    ADMINISTRATOR POSITION / DESIGNATION *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.adminPosition || formData.disbursingOfficerTitle || 'Education Program Supervisor II'}
                    onChange={(e) => {
                      handleChange('adminPosition', e.target.value);
                      handleChange('disbursingOfficerTitle', e.target.value);
                    }}
                    placeholder="e.g. Education Program Supervisor II"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white font-medium text-slate-900"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Your official title or supervisory position at the division office.
                  </p>
                </div>
              </div>

              {/* Optional Division Seal / Logo */}
              <div className="mt-4 p-4 rounded-xl border border-slate-200/90 bg-slate-50/50">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#7B1113]" />
                    <span>Official Division Logo / Seal (Optional)</span>
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 normal-case">
                    Displays in SMART-FUNDS header
                  </span>
                </label>

                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative group shrink-0">
                    {formData.logoUrl ? (
                      <div className="w-16 h-16 flex items-center justify-center overflow-hidden">
                        <img
                          src={formData.logoUrl}
                          alt="Division Logo"
                          className="w-full h-full object-contain drop-shadow-md"
                        />
                      </div>
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-amber-100 text-[#7B1113] flex flex-col items-center justify-center text-center p-2 shadow-xs">
                        <Landmark className="w-6 h-6 text-amber-700" />
                        <span className="text-[9px] font-bold text-amber-900 leading-tight">DepEd Seal</span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <label className="px-3.5 py-2 rounded-lg bg-[#7B1113] hover:bg-[#5B0B0E] text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs">
                        <Upload className="w-3.5 h-3.5 text-amber-300" />
                        <span>{formData.logoUrl ? 'Change Division Logo' : 'Upload Division Logo'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                      </label>

                      {formData.logoUrl && (
                        <button
                          type="button"
                          onClick={handleRemoveLogo}
                          className="px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-600" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Recommended: PNG or SVG with transparent background, square ratio (1:1), max 2MB.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* School User settings: Isolated Per-School Details, Official Logo, and Unique Signatories */
            <>
              <div className="p-4 rounded-xl border border-amber-200/90 bg-amber-50/70 flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-100 text-amber-900 shrink-0 mt-0.5">
                  <Landmark className="w-5 h-5 text-[#7B1113]" />
                </div>
                <div className="text-xs text-amber-950 leading-relaxed">
                  <strong>Your School Profile ({currentUser?.fullName || 'School User'}):</strong> Configure your school&apos;s own <strong>School Name</strong>, <strong>School ID</strong>, <strong>Official Logo</strong>, and <strong>Official Report Signatories</strong>. Every School User must have a unique School Name, School ID, and Official Report Signatories.
                </div>
              </div>

              {validationError && (
                <div className="p-4 rounded-xl border border-red-300 bg-red-50 flex items-start gap-2.5 text-xs text-red-900">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-red-950">Unique School Profile Required</p>
                    <p className="mt-0.5">{validationError}</p>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
                  School Information &amp; Official Logo
                </h3>

                {/* School Logo Upload & Preview */}
                <div className="mb-6 p-4 rounded-xl border border-amber-200/80 bg-gradient-to-r from-amber-50/50 via-white to-amber-50/30">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-[#7B1113]" />
                      <span>Official School Logo</span>
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 normal-case">
                      Displays in SMART-FUNDS header and official report banners
                    </span>
                  </label>

                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    {/* Logo Preview */}
                    <div className="relative group shrink-0">
                      {formData.logoUrl ? (
                        <div className="w-20 h-20 flex items-center justify-center overflow-hidden">
                          <img
                            src={formData.logoUrl}
                            alt="Uploaded School Logo"
                            className="w-full h-full object-contain drop-shadow-md"
                          />
                        </div>
                      ) : (
                        <div className="w-20 h-20 rounded-2xl bg-amber-100/80 border-2 border-dashed border-amber-300 text-[#7B1113] flex flex-col items-center justify-center text-center p-2 shadow-xs">
                          <Landmark className="w-7 h-7 mb-1 text-amber-700" />
                          <span className="text-[10px] font-bold text-amber-900 leading-tight">No Logo Yet</span>
                        </div>
                      )}
                    </div>

                    {/* Upload Actions & Guidelines */}
                    <div className="flex-1 space-y-2 text-center sm:text-left">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                        <label className="px-3.5 py-2 rounded-lg bg-[#7B1113] hover:bg-[#5B0B0E] text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs">
                          <Upload className="w-3.5 h-3.5 text-amber-300" />
                          <span>{formData.logoUrl ? 'Change School Logo' : 'Upload School Logo'}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            onChange={handleLogoUpload}
                            className="hidden"
                          />
                        </label>

                        {formData.logoUrl && (
                          <button
                            type="button"
                            onClick={handleRemoveLogo}
                            className="px-3 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-600" />
                            <span>Remove Logo</span>
                          </button>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500">
                        Recommended: PNG or SVG with transparent background, square ratio (1:1), max 2MB.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                      SCHOOL NAME *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.schoolName}
                      onChange={(e) => handleChange('schoolName', e.target.value)}
                      placeholder="e.g. ALEGRIA NATIONAL HIGH SCHOOL"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white uppercase font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                      SCHOOL ID *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.schoolId}
                      onChange={(e) => handleChange('schoolId', e.target.value)}
                      placeholder="e.g. 304567"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                      REGION *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.region}
                      onChange={(e) => handleChange('region', e.target.value)}
                      placeholder="Region XII – SOCCSKSARGEN"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                      SCHOOLS DIVISION *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.division}
                      onChange={(e) => handleChange('division', e.target.value)}
                      placeholder="Schools Division of Sarangani"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                      DISTRICT *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.district}
                      onChange={(e) => handleChange('district', e.target.value)}
                      placeholder="e.g. Alabel District"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Signatories */}
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Official Report Signatories
                </h3>
                <p className="text-[11px] text-slate-500 mb-3">
                  Must be unique to your school and not duplicated across other School Users.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                      PREPARED BY (DISBURSING OFFICER / BOOKKEEPER) *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.disbursingOfficer}
                      onChange={(e) => handleChange('disbursingOfficer', e.target.value)}
                      placeholder="e.g. YOUR FULL NAME"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white uppercase font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                      DISBURSING OFFICER TITLE / POSITION *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.disbursingOfficerTitle}
                      onChange={(e) => handleChange('disbursingOfficerTitle', e.target.value)}
                      placeholder="School Disbursing Officer / Bookkeeper"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                      CERTIFIED CORRECT (SCHOOL HEAD / PRINCIPAL) *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.schoolHead}
                      onChange={(e) => handleChange('schoolHead', e.target.value)}
                      placeholder="e.g. SCHOOL PRINCIPAL NAME"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white uppercase font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1 tracking-wider uppercase">
                      SCHOOL HEAD TITLE / POSITION *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.schoolHeadTitle}
                      onChange={(e) => handleChange('schoolHeadTitle', e.target.value)}
                      placeholder="School Head / Principal"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7B1113] bg-white"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="pt-2 flex items-center justify-between">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#7B1113] hover:bg-[#5B0B0E] text-white text-sm font-semibold transition flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <Save className="w-4 h-4 text-amber-300" />
              <span>Save Settings</span>
            </button>
          </div>
        </form>

        {/* User Management & Security Access Section */}
        {onNavigateToUsers && (
          <div className="pt-6 border-t border-slate-200">
            <div className="rounded-xl border border-amber-300 bg-amber-50/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#7B1113]" />
                  <span>User Accounts &amp; Access Log In</span>
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  {userRole === 'admin'
                    ? 'Manage system user accounts, create new users, set roles (Administrator/User), and audit access log ins.'
                    : 'View your account credentials and system access permissions.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onNavigateToUsers}
                className="px-4 py-2 rounded-lg bg-[#7B1113] hover:bg-[#5B0B0E] text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                <Users className="w-3.5 h-3.5 text-amber-300" />
                <span>{userRole === 'admin' ? 'Manage Users & Logs' : 'View My Profile'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Reset Demo Data Section */}
        <div className="pt-6 border-t border-slate-200">
          {isDemoCompleted || systemMode === 'production' ? (
            <div className="rounded-xl border border-emerald-300 bg-gradient-to-r from-emerald-50/90 via-white to-emerald-50/40 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Real-Time Production Mode Active
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                    <Lock className="w-3 h-3 text-slate-500" />
                    Demo Practice Locked
                  </span>
                </div>
                <h4 className="font-bold text-slate-900 text-base">
                  Real-Time Live Production Operations Active
                </h4>
                <p className="text-xs text-slate-600 max-w-xl leading-relaxed">
                  The system is operating in live real-time mode with active fund monitoring, check issuance, and cloud synchronization for SDO Sarangani.
                </p>
              </div>

              <div className="sm:self-center">
                <div className="text-center px-4 py-2.5 rounded-lg bg-emerald-600/10 border border-emerald-200/80 text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-700" />
                  <span>Real-Time Live Active</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-300 bg-gradient-to-r from-amber-50/90 via-orange-50/40 to-white p-5 sm:p-6 flex flex-col gap-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      Pilot Test / Demo Practice Mode
                    </span>
                    <span className="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                      Allowed Once Only
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900 text-base">
                    Reset Demo Data &amp; Transition to Real-Time Use
                  </h4>
                  <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
                    Resetting Demo Data will permanently clear all sample entries (checks, fundings, and archives), zeroing out balances to make the system completely clean and ready for real-time live check issuance. <strong className="text-slate-800">Demo practice or pilot test is only allowed once</strong> and cannot be reloaded once cleared.
                  </p>
                </div>

                {!showConfirmReset && (
                  <button
                    type="button"
                    onClick={() => setShowConfirmReset(true)}
                    className="self-start sm:self-center px-4 py-2.5 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] text-white text-xs font-bold flex items-center gap-2 shadow-xs transition cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset Demo Data for Real-Time Use</span>
                  </button>
                )}
              </div>

              {showConfirmReset && (
                <div className="pt-3 border-t border-amber-200/80 bg-red-50/80 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 p-4 sm:p-5 rounded-b-xl space-y-3">
                  <div className="flex items-start gap-2.5 text-xs text-red-900">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-red-950">
                        Confirm Permanent Reset to Real-Time Live Mode
                      </p>
                      <p className="text-red-800 text-[11px] mt-0.5 leading-relaxed">
                        This action will permanently delete all 20 demo checks, 6 sample fund releases, and 1 archive. All fund ledgers will reset to ₱0.00 ready for live entry. Remember: demo practice / pilot test is permitted once only.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleResetToRealTime}
                      className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold shadow-xs transition cursor-pointer flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Yes, Clear All Entries &amp; Go Real-Time</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowConfirmReset(false)}
                      className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
