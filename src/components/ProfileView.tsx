import React, { useEffect, useState } from 'react';
import { Loader2, PhoneCall, Save, UserCheck } from 'lucide-react';
import { formatPhoneHref } from '../lib/constants';
import { saveUserProfile, validateProfileInput } from '../lib/dbService';
import { parseFriendlyError } from '../lib/firebase';
import type { RoleType, SupportSettings, UserProfile } from '../types';

interface ProfileViewProps {
  uid: string;
  email: string;
  displayName: string;
  role: RoleType;
  profile: UserProfile | null;
  departments: string[];
  locations: string[];
  supportSettings: SupportSettings;
  isOnboarding?: boolean;
  onSaved: (profile: UserProfile) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function ProfileView({
  uid,
  email,
  displayName,
  role,
  profile,
  departments,
  locations,
  supportSettings,
  isOnboarding = false,
  onSaved,
  onNotify,
}: ProfileViewProps) {
  const [employeeId, setEmployeeId] = useState(profile?.employeeId || '');
  const [name, setName] = useState(profile?.name || displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [department, setDepartment] = useState(profile?.department || departments[0] || '');
  const [location, setLocation] = useState(profile?.location || locations[0] || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setEmployeeId(profile.employeeId);
      setName(profile.name);
      setPhone(profile.phone);
      setDepartment(profile.department);
      setLocation(profile.location);
    }
  }, [profile]);

  useEffect(() => {
    if (!department && departments.length > 0) setDepartment(departments[0]);
  }, [department, departments]);

  useEffect(() => {
    if (!location && locations.length > 0) setLocation(locations[0]);
  }, [location, locations]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const validationError = validateProfileInput({
      employeeId,
      name,
      phone,
      department,
      location,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      const saved = await saveUserProfile(
        uid,
        email,
        { employeeId, name, phone, department, location },
        Boolean(profile)
      );
      onSaved(saved);
      onNotify(
        'success',
        isOnboarding ? 'Profile saved. You can now log IT support calls.' : 'Profile updated successfully.'
      );
    } catch (err) {
      const msg = parseFriendlyError(err);
      setError(msg);
      onNotify('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const roleLabel =
    role === 'admin' ? 'Administrator' : role === 'sub_admin' ? 'IT Support (Sub-Admin)' : 'Employee';

  return (
    <div className={isOnboarding ? 'min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4 sm:p-6' : 'max-w-2xl'}>
      <div className={`w-full bg-white border border-slate-200 rounded-xl ${isOnboarding ? 'max-w-xl p-6 sm:p-8' : 'p-6 sm:p-8'}`}>
        <div className="mb-6">
          {isOnboarding && (
            <div className="text-xs font-medium text-slate-500 mb-2">
              Roop Polymers <span aria-hidden="true">·</span> First-Time Setup
            </div>
          )}
          <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-slate-900">
            {isOnboarding ? 'Complete your employee profile' : 'Employee Profile'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isOnboarding
              ? 'Save your details once so every future IT complaint fills in automatically.'
              : 'Your details auto-fill whenever you log a new call ticket.'}
          </p>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 py-3 border-y border-slate-100 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-slate-800">
              {employeeId || 'New User'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{roleLabel}</span>
          </div>
          <a
            href={formatPhoneHref(supportSettings.supportPhone)}
            className="inline-flex items-center gap-1.5 text-blue-700 hover:text-blue-800 font-medium whitespace-nowrap"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            Call IT Desk ({supportSettings.supportPhone})
          </a>
        </div>

        {error && (
          <div className="mb-5 px-4 py-3 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-emp-id" className="block text-sm font-medium text-slate-700 mb-1.5">
                Employee ID <span className="text-red-600">*</span>
              </label>
              <input
                id="prof-emp-id"
                type="text"
                required
                maxLength={40}
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                placeholder="e.g. RP1042"
                className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prof-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
                Phone Number <span className="text-red-600">*</span>
              </label>
              <input
                id="prof-phone"
                type="tel"
                required
                maxLength={24}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Full Name <span className="text-red-600">*</span>
            </label>
            <input
              id="prof-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-dept" className="block text-sm font-medium text-slate-700 mb-1.5">
                Department <span className="text-red-600">*</span>
              </label>
              <select
                id="prof-dept"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
                {profile?.department && !departments.includes(profile.department) && (
                  <option value={profile.department}>{profile.department}</option>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="prof-loc" className="block text-sm font-medium text-slate-700 mb-1.5">
                Location <span className="text-red-600">*</span>
              </label>
              <select
                id="prof-loc"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                {locations.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
                {profile?.location && !locations.includes(profile.location) && (
                  <option value={profile.location}>{profile.location}</option>
                )}
              </select>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {phone.trim().length >= 6 && (
              <a
                href={formatPhoneHref(phone)}
                className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-blue-700 font-medium"
              >
                <PhoneCall className="w-4 h-4" />
                Test call link: <span className="font-mono">{phone}</span>
              </a>
            )}
            <button
              type="submit"
              disabled={saving}
              className="sm:ml-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : isOnboarding ? (
                <>
                  <UserCheck className="w-4 h-4" />
                  Save &amp; Continue
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Profile
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
