import { useState } from 'react';
import { PhoneCall, FileSpreadsheet, TicketCheck, Loader2, Shield, ArrowLeft } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider, parseFriendlyError } from '../lib/firebase';

const HERO_IMAGE = '/src/assets/images/roop_polymers_hero_1797873234951.jpg';

interface LoginViewProps {
  isAdminPortal?: boolean;
  onNavigate?: (path: string) => void;
}

export function LoginView({ isAdminPortal = false, onNavigate }: LoginViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left editorial panel */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between overflow-hidden bg-slate-900 text-white">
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

      {/* Right login card */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-12 bg-white lg:bg-[#F4F6F9]">
        <div className="w-full max-w-md mx-auto lg:bg-white lg:border lg:border-slate-200 lg:rounded-xl lg:p-10">
          <div className="lg:hidden mb-8">
            <div className="text-xl font-display font-bold tracking-tight text-slate-900">
              Roop Polymers
            </div>
            <p className="text-sm text-slate-500 mt-1">
              {isAdminPortal ? 'Admin & Sub-Admin Portal' : 'IT Support Call Log System'}
            </p>
          </div>

          <h2 className="text-2xl font-display font-bold tracking-tight text-slate-900 mb-2">
            {isAdminPortal ? 'Admin Portal Sign In' : 'Sign in to continue'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-8">
            {isAdminPortal
              ? 'Sign in with your Admin Google account to add, edit, or remove IT Support Sub-Admins.'
              : 'Use your Google account to log IT support calls, search your tickets, or manage daily call logs.'}
          </p>

          {error && (
            <div className="mb-5 px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 px-5 py-3 min-h-[48px] bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing in...
              </>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                Sign in with Google
              </>
            )}
          </button>

          <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col gap-3 text-xs text-slate-500">
            {isAdminPortal ? (
              <a
                href="/"
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    onNavigate('/');
                  }
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Employee Call Log Portal
              </a>
            ) : (
              <>
                <p>
                  First time logging in? You will complete your Employee ID, Phone Number, Department, and Location right after sign-in.
                </p>
                <a
                  href="/adminportal"
                  onClick={(e) => {
                    if (onNavigate) {
                      e.preventDefault();
                      onNavigate('/adminportal');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-blue-700 pt-1"
                >
                  <Shield className="w-3.5 h-3.5" />
                  Open Admin &amp; Sub-Admin Portal (/adminportal)
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
