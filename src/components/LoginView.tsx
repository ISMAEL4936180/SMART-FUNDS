import React, { useState } from 'react';
import { UserAccount } from '../types';
import { Landmark, Lock, User, Eye, EyeOff, ShieldCheck, KeyRound, AlertCircle } from 'lucide-react';
import { recordAccessLog } from '../utils/storage';

interface LoginViewProps {
  users: UserAccount[];
  systemMode?: 'demo' | 'production';
  onLogin: (user: UserAccount) => void;
  showToast: (message: string, type: 'error' | 'success' | 'warning') => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  users,
  systemMode = 'production',
  onLogin,
  showToast,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const user = users.find(
      (u) => u.username.toLowerCase() === username.trim().toLowerCase()
    );

    if (!user) {
      setErrorMessage('User account not found. Please verify your username.');
      recordAccessLog(
        username.trim() || 'Unknown',
        'Unknown',
        'user',
        'FAILED_LOGIN',
        'FAILED',
        'Username not found in system'
      );
      return;
    }

    if (!user.isActive) {
      setErrorMessage('This account has been deactivated. Please contact the System Administrator.');
      recordAccessLog(
        user.username,
        user.fullName,
        user.role,
        'FAILED_LOGIN',
        'FAILED',
        'Attempted login to deactivated account'
      );
      return;
    }

    if (user.password !== password) {
      setErrorMessage('Incorrect password. Please try again.');
      recordAccessLog(
        user.username,
        user.fullName,
        user.role,
        'FAILED_LOGIN',
        'FAILED',
        'Incorrect password entered'
      );
      return;
    }

    // Success! Update last login and record log
    const now = new Date();
    const formattedLastLogin = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }) + ' ' + now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const updatedUser = {
      ...user,
      lastLogin: formattedLastLogin,
    };

    recordAccessLog(
      updatedUser.username,
      updatedUser.fullName,
      updatedUser.role,
      'LOGIN',
      'SUCCESS',
      `${
        updatedUser.role === 'admin'
          ? 'System Administrator'
          : updatedUser.role === 'monitor'
          ? 'Division Monitor'
          : 'User'
      } signed in`
    );

    showToast(`Welcome back, ${updatedUser.fullName}!`, 'success');
    onLogin(updatedUser);
  };

  const handleQuickLogin = (uname: string, pass: string) => {
    setUsername(uname);
    setPassword(pass);
    setErrorMessage(null);

    const existingDemo = users.find((u) => u.username.toLowerCase() === uname.toLowerCase() && u.isActive);
    const targetUser: UserAccount = existingDemo || {
      id: 'usr-demo-practice',
      username: 'demo',
      fullName: 'DEMO SCHOOL USER',
      role: 'user',
      password: pass,
      title: 'School Disbursing Officer (Practice)',
      schoolName: 'DEMO PRACTICE ELEMENTARY SCHOOL',
      schoolId: '000000',
      district: 'Practice District',
      region: 'Region XII – SOCCSKSARGEN',
      division: 'Schools Division of Sarangani',
      disbursingOfficer: 'DEMO DISBURSING OFFICER',
      disbursingOfficerTitle: 'School Disbursing Officer / Bookkeeper',
      schoolHead: 'DEMO SCHOOL HEAD',
      schoolHeadTitle: 'School Head / Principal',
      isActive: true,
      createdAt: '2026-01-01',
    };

    const now = new Date();
    const formattedLastLogin = now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }) + ' ' + now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const updatedUser: UserAccount = {
      ...targetUser,
      lastLogin: formattedLastLogin,
    };

    recordAccessLog(
      updatedUser.username,
      updatedUser.fullName,
      updatedUser.role,
      'LOGIN',
      'SUCCESS',
      'Demo practice login as School User'
    );

    showToast(`Logged in to Practice Mode as ${updatedUser.fullName} (School User)`, 'success');
    onLogin(updatedUser);
  };

  return (
    <div className="min-h-screen bg-[#f0f4f8] flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full space-y-5">
        {/* Logo and Header */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#5B0B0E] to-[#7B1113] text-amber-400 flex items-center justify-center mx-auto shadow-lg border-2 border-amber-400/40">
            <Landmark className="w-8 h-8" />
          </div>
          <div className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-[#7B1113] text-[11px] font-black uppercase tracking-wider border border-amber-300">
            SDO Sarangani
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            SMART-FUNDS
          </h1>
          <p className="text-xs text-slate-600 font-medium px-4">
            Strategic Monitoring and Reporting Tool for Funds Utilization and Disbursement System
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-md p-6 sm:p-8 space-y-6">
          <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#133E5E]" />
              <span>Access Log In</span>
            </h2>
            <span className="text-[11px] font-semibold text-slate-400 bg-slate-100 px-2.5 py-0.5 rounded-full">
              Authentication Portal
            </span>
          </div>

          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. admin or user"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-9 pr-10 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#600C0E] to-[#7B1113] text-white text-sm font-bold hover:from-[#7B1113] hover:to-[#91161A] transition shadow-md cursor-pointer flex items-center justify-center gap-2 border border-amber-500/20"
            >
              <ShieldCheck className="w-4 h-4 text-amber-300" />
              <span>Log In to Dashboard</span>
            </button>
          </form>

          {/* Demo Practice Access for School Users */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                School User Practice Mode
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-[#7B1113] border border-amber-300">
                Demo Practice
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-tight">
              For school users to practice before encoding live school records. Division Administrator and Monitor credentials must be entered manually above.
            </p>

            <div className="grid grid-cols-1 gap-2">
              {/* School User Demo Quick Access */}
              <button
                type="button"
                onClick={() => handleQuickLogin('user', 'user123')}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition text-left flex items-center justify-between cursor-pointer group"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <span>👤</span>
                    <span>Demo User (School Disbursing Officer)</span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Practice disbursement, check issuance &amp; school fund registers
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700 group-hover:bg-slate-300">
                  Practice
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Developer Attribution Footer */}
        <div className="text-center space-y-1 pt-2">
          <div className="text-xs font-bold text-[#7B1113]">
            Developed by: ISMAEL VILLALUZ, EPS II
          </div>
          <div className="text-[11px] text-slate-500">
            &copy; 2026 Schools Division Office of Sarangani. All Rights Reserved.
          </div>
        </div>
      </div>
    </div>
  );
};
