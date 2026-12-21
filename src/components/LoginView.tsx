import React, { useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  PhoneCall,
  Shield,
  TicketCheck,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import {
  DEFAULT_DEPARTMENTS,
  DEFAULT_LOCATIONS,
  employeeIdToAuthEmail,
  isValidEmployeeIdFormat,
} from '../lib/constants';
import { saveUserProfile, validateProfileInput } from '../lib/dbService';
import { auth, parseFriendlyError } from '../lib/firebase';
import type { UserProfile } from '../types';

const HERO_IMAGE = '/src/assets/images/roop_polymers_hero_1797873234951.jpg';

interface LoginViewProps {
  isAdminPortal?: boolean;
  departments?: string[];
  locations?: string[];
  onNavigate?: (path: string) => void;
  onProfileCreated?: (profile: UserProfile) => void;
  onNotify?: (type: 'success' | 'error', text: string) => void;
}

export function LoginView({
  isAdminPortal = false,
  departments = DEFAULT_DEPARTMENTS,
  locations = DEFAULT_LOCATIONS,
  onNavigate,
  onProfileCreated,
  onNotify,
}: LoginViewProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  // Login fields (Employee ID + Password)
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Create User fields
  const [signupName, setSignupName] = useState('');
  const [signupEmpId, setSignupEmpId] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupDept, setSignupDept] = useState(departments[0] || DEFAULT_DEPARTMENTS[0]);
  const [signupLoc, setSignupLoc] = useState(locations[0] || DEFAULT_LOCATIONS[0]);
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirm, setSignupConfirm] = useState('');

  const switchMode = (next: 'login' | 'signup') => {
    setMode(next);
    setError(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = loginId.trim();
    if (!trimmed) {
      setError('Please enter your Employee ID.');
      return;
    }

    // Map Employee ID to internal Firebase Auth email (also allows direct email if Admin uses one)
    const authEmail = trimmed.includes('@') ? trimmed : employeeIdToAuthEmail(trimmed);
    if (!trimmed.includes('@') && !isValidEmployeeIdFormat(trimmed)) {
      setError('Please enter a valid Employee ID (letters, numbers, - or _ only).');
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, authEmail, loginPassword);
      if (onNotify) onNotify('success', 'Logged in successfully.');
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const empId = signupEmpId.trim().toUpperCase();
    if (!isValidEmployeeIdFormat(empId)) {
      setError('Employee ID must be 2–40 characters using only letters, numbers, - or _.');
      return;
    }

    const profileErr = validateProfileInput({
      employeeId: empId,
      name: signupName,
      phone: signupPhone,
      department: signupDept,
      location: signupLoc,
    });
    if (profileErr) {
      setError(profileErr);
      return;
    }

    if (signupPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (signupPassword !== signupConfirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const authEmail = employeeIdToAuthEmail(empId);
      const cred = await createUserWithEmailAndPassword(auth, authEmail, signupPassword);
      await updateProfile(cred.user, { displayName: signupName.trim() });
      const savedProfile = await saveUserProfile(
        cred.user.uid,
        authEmail,
        {
          employeeId: empId,
          name: signupName,
          phone: signupPhone,
          department: signupDept,
          location: signupLoc,
        },
        false
      );
      if (onProfileCreated) onProfileCreated(savedProfile);
      if (onNotify) {
        onNotify('success', `Account created for ${empId}. You can now log IT support calls.`);
      }
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left editorial panel */}
      <div className="relative hidden lg:flex lg:col-span-5 xl:col-span-6 flex-col justify-between overflow-hidden bg-slate-900 text-white">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE}
            alt="Roop Polymers modern office and IT support operations"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/55 to-slate-900/35" />

        <div className="relative z-10 p-10 xl:p-14">
          <div className="text-lg font-display font-bold tracking-tight text-white">
            Roop Polymers
          </div>
        </div>

        <div className="relative z-10 p-10 xl:p-14 max-w-xl">
          <h1 className="text-3xl xl:text-4xl font-display font-bold tracking-tight leading-tight text-balance mb-4">
            {isAdminPortal ? 'Admin & Sub-Admin Portal' : 'IT Support Call Log & Ticket Desk'}
          </h1>
          <p className="text-base text-slate-200 leading-relaxed mb-8">
            {isAdminPortal
              ? 'Manage IT Support Sub-Admins, employee permissions, departments, locations, and full call log access.'
              : 'Log hardware, printer, Wi-Fi, and network complaints in seconds to reduce phone wait times and track every resolution cleanly.'}
          </p>

          <div className="grid grid-cols-1 gap-4 border-t border-white/20 pt-6 text-sm text-slate-100">
            <div className="flex items-start gap-3">
              <TicketCheck className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
              <span>Automatic ticket numbering starting at <span className="font-mono">CL30000</span> for direct search.</span>
            </div>
            <div className="flex items-start gap-3">
              <PhoneCall className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
              <span>One-tap click-to-call numbers on every logged complaint for fast follow-ups.</span>
            </div>
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
              <span>Live spreadsheet view with monthly and overall Excel (<span className="font-mono">.xlsx</span>) export.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="lg:col-span-7 xl:col-span-6 flex flex-col justify-center px-5 py-8 sm:px-10 bg-white lg:bg-[#F4F6F9]">
        <div className="w-full max-w-lg mx-auto lg:bg-white lg:border lg:border-slate-200 lg:rounded-xl lg:p-8">
          <div className="lg:hidden mb-6">
            <div className="text-xl font-display font-bold tracking-tight text-slate-900">
              Roop Polymers
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdminPortal ? 'Admin & Sub-Admin Portal' : 'IT Support Call Log System'}
            </p>
          </div>

          <div className="mb-5">
            <h2 className="text-2xl font-display font-bold tracking-tight text-slate-900">
              {isAdminPortal
                ? mode === 'signup'
                  ? 'Create Account'
                  : 'Admin Portal Login'
                : mode === 'signup'
                ? 'Create User Account'
                : 'Login to Call Log'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {mode === 'signup'
                ? 'Register once with your Employee ID, password, phone, department, and location.'
                : 'Sign in with your Employee ID and password.'}
            </p>
          </div>

          {/* Login / Create User Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-5">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 min-h-[40px] text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2 min-h-[40px] text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create User
            </button>
          </div>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700 leading-snug">
              {error}
            </div>
          )}

          {/* LOGIN FORM */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-emp-id" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Employee ID
                </label>
                <input
                  id="login-emp-id"
                  type="text"
                  required
                  autoComplete="username"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="e.g. RP1042"
                  className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-3.5 pr-11 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Logging in...
                  </>
                ) : (
                  'Login'
                )}
              </button>

              <p className="text-center text-xs text-slate-500 pt-1">
                New employee?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  Create User Account
                </button>
              </p>
            </form>
          )}

          {/* CREATE USER FORM */}
          {mode === 'signup' && (
            <form onSubmit={handleCreateUser} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="su-emp" className="block text-xs font-medium text-slate-700 mb-1">
                    Employee ID <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="su-emp"
                    type="text"
                    required
                    maxLength={40}
                    autoComplete="username"
                    value={signupEmpId}
                    onChange={(e) => setSignupEmpId(e.target.value)}
                    placeholder="e.g. RP1042"
                    className="w-full px-3 py-2 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm font-mono uppercase focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="su-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="su-name"
                    type="text"
                    required
                    maxLength={100}
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder="e.g. Rajesh Kumar"
                    className="w-full px-3 py-2 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="su-phone" className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number <span className="text-red-600">*</span>
                </label>
                <input
                  id="su-phone"
                  type="tel"
                  required
                  maxLength={24}
                  value={signupPhone}
                  onChange={(e) => setSignupPhone(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full px-3 py-2 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm font-mono focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="su-dept" className="block text-xs font-medium text-slate-700 mb-1">
                    Department <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="su-dept"
                    required
                    value={signupDept}
                    onChange={(e) => setSignupDept(e.target.value)}
                    className="w-full px-3 py-2 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm focus:border-blue-700 focus:outline-none"
                  >
                    {departments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="su-loc" className="block text-xs font-medium text-slate-700 mb-1">
                    Location <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="su-loc"
                    required
                    value={signupLoc}
                    onChange={(e) => setSignupLoc(e.target.value)}
                    className="w-full px-3 py-2 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm focus:border-blue-700 focus:outline-none"
                  >
                    {locations.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="su-pass" className="block text-xs font-medium text-slate-700 mb-1">
                    Password <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="su-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full px-3 py-2 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="su-confirm" className="block text-xs font-medium text-slate-700 mb-1">
                    Confirm Password <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="su-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={signupConfirm}
                    onChange={(e) => setSignupConfirm(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3 py-2 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer mt-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Account...
                  </>
                ) : (
                  'Create User Account'
                )}
              </button>

              <p className="text-center text-xs text-slate-500 pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  Login here
                </button>
              </p>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-500">
            {isAdminPortal ? (
              <a
                href="/"
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    onNavigate('/');
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Employee Call Log Portal
              </a>
            ) : (
              <a
                href="/adminportal"
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    onNavigate('/adminportal');
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-blue-700"
              >
                <Shield className="w-3.5 h-3.5" />
                Admin &amp; Sub-Admin Portal (/adminportal)
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
