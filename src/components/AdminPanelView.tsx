import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Database,
  Edit3,
  Loader2,
  PhoneCall,
  Plus,
  Shield,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { BOOTSTRAP_ADMIN_EMAIL, formatPhoneHref } from '../lib/constants';
import {
  addMasterOption,
  createSubAdminInvite,
  deleteMasterOption,
  deleteSubAdminInvite,
  deleteUserProfile,
  deleteUserRole,
  fetchAllRoles,
  fetchAllUsers,
  fetchSubAdminInvites,
  markInviteActivated,
  saveSupportSettings,
  saveUserProfile,
  seedDefaultMasterLists,
  setUserRole,
  updateMasterOption,
  updateSubAdminInvite,
  validateProfileInput,
} from '../lib/dbService';
import { parseFriendlyError } from '../lib/firebase';
import type {
  MasterOption,
  RoleType,
  SubAdminInvite,
  SupportSettings,
  UserProfile,
  UserRole,
} from '../types';

type AdminSubTab = 'subadmins' | 'users' | 'departments' | 'locations' | 'settings';

interface AdminPanelViewProps {
  departmentDocs: MasterOption[];
  locationDocs: MasterOption[];
  issueDocs: MasterOption[];
  departments: string[];
  locations: string[];
  supportSettings: SupportSettings;
  onMasterChanged: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function AdminPanelView({
  departmentDocs,
  locationDocs,
  issueDocs,
  departments,
  locations,
  supportSettings,
  onMasterChanged,
  onNotify,
}: AdminPanelViewProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('subadmins');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [invites, setInvites] = useState<SubAdminInvite[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Add Sub-Admin form mode (existing employee OR invite by email)
  const [showAddSubAdmin, setShowAddSubAdmin] = useState(false);
  const [addMode, setAddMode] = useState<'existing' | 'invite'>('existing');
  const [selectedExistingUid, setSelectedExistingUid] = useState('');
  const [existingCanViewAll, setExistingCanViewAll] = useState(true);

  // Invite form (used for both Add & Edit Invite)
  const [editingInvite, setEditingInvite] = useState<SubAdminInvite | null>(null);
  const [inviteForm, setInviteForm] = useState({
    email: '',
    employeeId: '',
    name: '',
    phone: '',
    department: departments[0] || '',
    location: locations[0] || '',
    canViewAllLogs: true,
  });

  // User edit modal (also used to Edit active Sub-Admin details + access)
  const [editingUser, setEditingUser] = useState<{
    user: UserProfile;
    role: RoleType;
    canViewAllLogs: boolean;
    isSubAdminEdit: boolean;
  } | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    employeeId: '',
    name: '',
    phone: '',
    department: '',
    location: '',
    canViewAllLogs: true,
  });
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<string | null>(null);
  const [confirmRemoveSubAdmin, setConfirmRemoveSubAdmin] = useState<string | null>(null);
  const [confirmDeleteInvite, setConfirmDeleteInvite] = useState<string | null>(null);

  // Master list inputs
  const [newDept, setNewDept] = useState('');
  const [newLoc, setNewLoc] = useState('');
  const [newIssue, setNewIssue] = useState('');
  const [editingOption, setEditingOption] = useState<{
    col: 'departments' | 'locations' | 'issueTypes';
    id: string;
    value: string;
  } | null>(null);

  // Support settings form
  const [supportForm, setSupportForm] = useState({
    companyName: supportSettings.companyName,
    supportName: supportSettings.supportName,
    supportPhone: supportSettings.supportPhone,
  });
  const [seeding, setSeeding] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadDirectory = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const [u, r, inv] = await Promise.all([
        fetchAllUsers(),
        fetchAllRoles(),
        fetchSubAdminInvites(),
      ]);
      setUsers(u);
      setRoles(r);
      setInvites(inv);
    } catch (err) {
      onNotify('error', parseFriendlyError(err));
    } finally {
      setLoadingUsers(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  useEffect(() => {
    setSupportForm({
      companyName: supportSettings.companyName,
      supportName: supportSettings.supportName,
      supportPhone: supportSettings.supportPhone,
    });
  }, [supportSettings]);

  const roleMap = useMemo(() => {
    const map = new Map<string, UserRole>();
    roles.forEach((r) => map.set(r.uid, r));
    return map;
  }, [roles]);

  const getEffectiveRole = useCallback(
    (u: UserProfile): { role: RoleType; canViewAllLogs: boolean } => {
      if (u.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
        return { role: 'admin', canViewAllLogs: true };
      }
      const found = roleMap.get(u.uid);
      if (found) return { role: found.role, canViewAllLogs: found.canViewAllLogs };
      return { role: 'user', canViewAllLogs: false };
    },
    [roleMap]
  );

  const activeSubAdmins = useMemo(
    () => users.filter((u) => getEffectiveRole(u).role === 'sub_admin'),
    [users, getEffectiveRole]
  );

  const promotableUsers = useMemo(
    () => users.filter((u) => getEffectiveRole(u).role === 'user'),
    [users, getEffectiveRole]
  );

  const pendingInvites = useMemo(
    () => invites.filter((inv) => inv.status !== 'activated'),
    [invites]
  );

  const handleUpdateRole = async (u: UserProfile, role: RoleType, canViewAllLogs: boolean) => {
    try {
      await setUserRole({
        uid: u.uid,
        email: u.email,
        name: u.name,
        role,
        canViewAllLogs,
      });
      onNotify(
        'success',
        role === 'sub_admin'
          ? `${u.name} set as Sub-Admin (IT Support).`
          : role === 'admin'
          ? `${u.name} set as Admin.`
          : `${u.name} removed from Sub-Admin (now regular Employee).`
      );
      setConfirmRemoveSubAdmin(null);
      loadDirectory();
    } catch (err) {
      onNotify('error', parseFriendlyError(err));
    }
  };

  const handlePromoteExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = users.find((u) => u.uid === selectedExistingUid);
    if (!target) {
      onNotify('error', 'Please select a registered employee.');
      return;
    }
    await handleUpdateRole(target, 'sub_admin', existingCanViewAll);
    setSelectedExistingUid('');
    setShowAddSubAdmin(false);
  };

  const handleActivateInvite = async (invite: SubAdminInvite, matchedUser: UserProfile) => {
    try {
      await setUserRole({
        uid: matchedUser.uid,
        email: matchedUser.email,
        name: matchedUser.name,
        role: 'sub_admin',
        canViewAllLogs: invite.canViewAllLogs,
      });
      await markInviteActivated(invite.id);
      onNotify('success', `Sub-Admin access activated for ${matchedUser.name}.`);
      loadDirectory();
    } catch (err) {
      onNotify('error', parseFriendlyError(err));
    }
  };

  const handleSaveInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateProfileInput({
      employeeId: inviteForm.employeeId,
      name: inviteForm.name,
      phone: inviteForm.phone,
      department: inviteForm.department || departments[0] || '',
      location: inviteForm.location || locations[0] || '',
    });
    if (err) {
      onNotify('error', err);
      return;
    }
    try {
      const payload = {
        ...inviteForm,
        department: inviteForm.department || departments[0] || '',
        location: inviteForm.location || locations[0] || '',
      };
      if (editingInvite) {
        await updateSubAdminInvite(editingInvite.id, {
          ...payload,
          status: editingInvite.status,
        });
        onNotify('success', `Updated Sub-Admin invite for ${payload.name}.`);
        setEditingInvite(null);
      } else {
        await createSubAdminInvite(payload);
        onNotify('success', `Sub-Admin invite added for ${payload.name}.`);
        setShowAddSubAdmin(false);
      }
      setInviteForm({
        email: '',
        employeeId: '',
        name: '',
        phone: '',
        department: departments[0] || '',
        location: locations[0] || '',
        canViewAllLogs: true,
      });
      loadDirectory();
    } catch (error) {
      onNotify('error', parseFriendlyError(error));
    }
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const err = validateProfileInput({
      employeeId: editUserForm.employeeId,
      name: editUserForm.name,
      phone: editUserForm.phone,
      department: editUserForm.department,
      location: editUserForm.location,
    });
    if (err) {
      onNotify('error', err);
      return;
    }
    try {
      await saveUserProfile(
        editingUser.user.uid,
        editingUser.user.email,
        {
          employeeId: editUserForm.employeeId,
          name: editUserForm.name,
          phone: editUserForm.phone,
          department: editUserForm.department,
          location: editUserForm.location,
        },
        true
      );
      if (editingUser.isSubAdminEdit) {
        await setUserRole({
          uid: editingUser.user.uid,
          email: editingUser.user.email,
          name: editUserForm.name,
          role: 'sub_admin',
          canViewAllLogs: editUserForm.canViewAllLogs,
        });
      }
      onNotify('success', `Updated details for ${editUserForm.name}.`);
      setEditingUser(null);
      loadDirectory();
    } catch (error) {
      onNotify('error', parseFriendlyError(error));
    }
  };

  const handleDeleteUser = async (uid: string) => {
    try {
      await deleteUserProfile(uid);
      if (roleMap.has(uid)) {
        await deleteUserRole(uid);
      }
      onNotify('success', 'User profile removed.');
      setConfirmDeleteUser(null);
      loadDirectory();
    } catch (err) {
      onNotify('error', parseFriendlyError(err));
    }
  };

  const handleAddOption = async (
    col: 'departments' | 'locations' | 'issueTypes',
    value: string,
    existingCount: number,
    clear: () => void
  ) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    try {
      await addMasterOption(col, trimmed, existingCount + 1);
      clear();
      onMasterChanged();
      onNotify('success', `Added "${trimmed}".`);
    } catch (err) {
      onNotify('error', parseFriendlyError(err));
    }
  };

  const handleRenameOption = async () => {
    if (!editingOption || !editingOption.value.trim()) return;
    try {
      await updateMasterOption(editingOption.col, editingOption.id, editingOption.value);
      setEditingOption(null);
      onMasterChanged();
      onNotify('success', 'Updated option.');
    } catch (err) {
      onNotify('error', parseFriendlyError(err));
    }
  };

  const handleDeleteOption = async (col: 'departments' | 'locations' | 'issueTypes', id: string) => {
    try {
      await deleteMasterOption(col, id);
      onMasterChanged();
      onNotify('success', 'Removed option.');
    } catch (err) {
      onNotify('error', parseFriendlyError(err));
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      await seedDefaultMasterLists();
      onMasterChanged();
      onNotify('success', 'Default Roop Polymers departments, locations, and issue categories saved.');
    } catch (err) {
      onNotify('error', parseFriendlyError(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await saveSupportSettings(supportForm);
      onMasterChanged();
      onNotify('success', 'IT Support helpline updated.');
    } catch (err) {
      onNotify('error', parseFriendlyError(err));
    } finally {
      setSavingSettings(false);
    }
  };

  const listsAreEmpty = departmentDocs.length === 0 || locationDocs.length === 0 || issueDocs.length === 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            Admin Portal
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Add, edit, and remove IT Support Sub-Admins, manage employees, departments, locations, and helpline settings.
          </p>
        </div>

        {listsAreEmpty && (
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedDefaults}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            {seeding ? 'Saving Defaults...' : 'Save Default Dropdown Lists'}
          </button>
        )}
      </div>

      {/* Sub-navigation */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        {(
          [
            { key: 'subadmins', label: `Sub-Admins (${activeSubAdmins.length + pendingInvites.length})` },
            { key: 'users', label: `All Users (${users.length})` },
            { key: 'departments', label: 'Departments' },
            { key: 'locations', label: 'Locations' },
            { key: 'settings', label: 'Issues & Helpline' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSubTab(tab.key)}
            className={`px-3.5 py-1.5 min-h-[36px] text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subTab === tab.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SUB-ADMINS TAB (Add, Edit, Remove) */}
      {subTab === 'subadmins' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-display font-semibold text-slate-900">
                  IT Support Sub-Admins
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Only Admin and active Sub-Admins can see all call logs and use Resolve / Not Resolve buttons.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingInvite(null);
                  setInviteForm({
                    email: '',
                    employeeId: '',
                    name: '',
                    phone: '',
                    department: departments[0] || '',
                    location: locations[0] || '',
                    canViewAllLogs: true,
                  });
                  setShowAddSubAdmin((v) => !v);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                Add Sub-Admin
              </button>
            </div>

            {showAddSubAdmin && (
              <div className="p-5 bg-slate-50 border-b border-slate-200 space-y-4">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setAddMode('existing')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                      addMode === 'existing' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    From Registered Users
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddMode('invite')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                      addMode === 'invite' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Add New by Email
                  </button>
                </div>

                {addMode === 'existing' ? (
                  <form onSubmit={handlePromoteExisting} className="space-y-4">
                    {promotableUsers.length === 0 ? (
                      <p className="text-xs text-slate-600">
                        No regular employees waiting for promotion. Use <strong>Add New by Email</strong> to add a Sub-Admin before their first login.
                      </p>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Select Employee
                            </label>
                            <select
                              required
                              value={selectedExistingUid}
                              onChange={(e) => setSelectedExistingUid(e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                            >
                              <option value="">Choose an employee...</option>
                              {promotableUsers.map((u) => (
                                <option key={u.uid} value={u.uid}>
                                  {u.name} ({u.employeeId}) — {u.email}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-end pb-2">
                            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={existingCanViewAll}
                                onChange={(e) => setExistingCanViewAll(e.target.checked)}
                                className="rounded border-slate-300 text-blue-700"
                              />
                              Allow viewing all call logs &amp; Resolve / Not Resolve
                            </label>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setShowAddSubAdmin(false)}
                            className="px-3 py-2 text-xs font-medium text-slate-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            Grant Sub-Admin Access
                          </button>
                        </div>
                      </>
                    )}
                  </form>
                ) : (
                  <form onSubmit={handleSaveInvite} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <input
                        type="email"
                        required
                        placeholder="Google Email *"
                        value={inviteForm.email}
                        onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                        className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Employee ID *"
                        value={inviteForm.employeeId}
                        onChange={(e) => setInviteForm({ ...inviteForm, employeeId: e.target.value })}
                        className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Full Name *"
                        value={inviteForm.name}
                        onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                        className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="tel"
                        required
                        placeholder="Phone Number *"
                        value={inviteForm.phone}
                        onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })}
                        className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono"
                      />
                      <select
                        value={inviteForm.department || departments[0] || ''}
                        onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })}
                        className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                      >
                        {departments.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                      <select
                        value={inviteForm.location || locations[0] || ''}
                        onChange={(e) => setInviteForm({ ...inviteForm, location: e.target.value })}
                        className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm"
                      >
                        {locations.map((l) => (
                          <option key={l} value={l}>{l}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={inviteForm.canViewAllLogs}
                          onChange={(e) => setInviteForm({ ...inviteForm, canViewAllLogs: e.target.checked })}
                          className="rounded border-slate-300 text-blue-700"
                        />
                        Allow viewing all call logs &amp; Resolve / Not Resolve
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddSubAdmin(false)}
                          className="px-3 py-2 text-xs font-medium text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Save Sub-Admin
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Active Sub-Admins List */}
            {loadingUsers ? (
              <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading Sub-Admins...
              </div>
            ) : activeSubAdmins.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-slate-700">No active Sub-Admins yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Click <strong>Add Sub-Admin</strong> above to assign IT Support members who can check all call logs and resolve tickets.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {activeSubAdmins.map((u) => {
                  const effective = getEffectiveRole(u);
                  return (
                    <div
                      key={u.uid}
                      className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900">{u.name}</span>
                          <span className="text-xs font-mono text-slate-500">{u.employeeId}</span>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs text-slate-600">{u.department} / {u.location}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-500">
                          <span className="font-mono">{u.email}</span>
                          <a
                            href={formatPhoneHref(u.phone)}
                            className="inline-flex items-center gap-1 font-mono text-blue-700 hover:underline"
                          >
                            <PhoneCall className="w-3 h-3" />
                            {u.phone}
                          </a>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleUpdateRole(u, 'sub_admin', !effective.canViewAllLogs)}
                          className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap ${
                            effective.canViewAllLogs
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          All Logs: {effective.canViewAllLogs ? 'Allowed' : 'Paused'}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingUser({
                              user: u,
                              role: 'sub_admin',
                              canViewAllLogs: effective.canViewAllLogs,
                              isSubAdminEdit: true,
                            });
                            setEditUserForm({
                              employeeId: u.employeeId,
                              name: u.name,
                              phone: u.phone,
                              department: u.department,
                              location: u.location,
                              canViewAllLogs: effective.canViewAllLogs,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>

                        {confirmRemoveSubAdmin === u.uid ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleUpdateRole(u, 'user', false)}
                              className="px-3 py-1.5 min-h-[36px] bg-red-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              Confirm Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveSubAdmin(null)}
                              className="px-2 py-1.5 text-xs text-slate-600 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveSubAdmin(u.uid)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pre-Authorized Sub-Admin Invites (Editable + Removable) */}
          {pendingInvites.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 sm:px-5 border-b border-slate-100">
                <h3 className="text-sm font-display font-semibold text-slate-900">
                  Pre-Authorized Sub-Admin Invites ({pendingInvites.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Once an invited person signs in once, click <strong>Activate</strong> to grant them immediate Sub-Admin access.
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {pendingInvites.map((inv) => {
                  const matched = users.find((u) => u.email.toLowerCase() === inv.email.toLowerCase());
                  return (
                    <div
                      key={inv.id}
                      className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">
                          {inv.name} <span className="font-mono text-xs text-slate-500 font-normal">({inv.employeeId})</span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono">{inv.email}</span> · {inv.phone} · {inv.department} / {inv.location}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          All Logs: {inv.canViewAllLogs ? 'Allowed' : 'Paused'} ·{' '}
                          <span className={matched ? 'text-emerald-700 font-semibold' : 'text-amber-700'}>
                            {matched ? 'Signed in — Ready to activate' : 'Awaiting first login'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {matched && (
                          <button
                            type="button"
                            onClick={() => handleActivateInvite(inv, matched)}
                            className="px-3 py-1.5 min-h-[36px] bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            Activate Now
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingInvite(inv);
                            setInviteForm({
                              email: inv.email,
                              employeeId: inv.employeeId,
                              name: inv.name,
                              phone: inv.phone,
                              department: inv.department,
                              location: inv.location,
                              canViewAllLogs: inv.canViewAllLogs,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        {confirmDeleteInvite === inv.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteSubAdminInvite(inv.id);
                                setConfirmDeleteInvite(null);
                                onNotify('success', 'Invite removed.');
                                loadDirectory();
                              }}
                              className="px-3 py-1.5 min-h-[36px] bg-red-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteInvite(null)}
                              className="px-2 py-1.5 text-xs text-slate-600 cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteInvite(inv.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ALL USERS TAB */}
      {subTab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100">
            <h2 className="text-base font-display font-semibold text-slate-900">
              All Registered Employees
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Update employee details, change roles, or remove user profiles.
            </p>
          </div>

          {loadingUsers ? (
            <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading employees...
            </div>
          ) : users.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No users registered yet.</div>
          ) : (
            <div className="overflow-x-auto sheet-scroll">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 whitespace-nowrap">Employee</th>
                    <th className="py-3 px-4 whitespace-nowrap">Phone</th>
                    <th className="py-3 px-4 whitespace-nowrap">Dept / Location</th>
                    <th className="py-3 px-4 whitespace-nowrap">Role</th>
                    <th className="py-3 px-4 whitespace-nowrap">All Logs Access</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const effective = getEffectiveRole(u);
                    const isBootstrap = u.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
                    return (
                      <tr key={u.uid} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{u.name}</div>
                          <div className="text-xs text-slate-500 font-mono">
                            {u.employeeId} · {u.email}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-mono text-xs">
                          <a href={formatPhoneHref(u.phone)} className="inline-flex items-center gap-1 text-blue-700 hover:underline">
                            <PhoneCall className="w-3 h-3" />
                            {u.phone}
                          </a>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          <div>{u.department}</div>
                          <div className="text-slate-400">{u.location}</div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isBootstrap ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900">
                              <Shield className="w-3.5 h-3.5 text-blue-700" />
                              Owner Admin
                            </span>
                          ) : (
                            <select
                              aria-label={`Role for ${u.name}`}
                              value={effective.role}
                              onChange={(e) => {
                                const nextRole = e.target.value as RoleType;
                                handleUpdateRole(u, nextRole, nextRole !== 'user');
                              }}
                              className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs font-medium"
                            >
                              <option value="user">Employee (Own Logs)</option>
                              <option value="sub_admin">Sub-Admin (IT Support)</option>
                              <option value="admin">Admin (Full Access)</option>
                            </select>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-xs">
                          {effective.role === 'sub_admin' ? (
                            <button
                              type="button"
                              onClick={() => handleUpdateRole(u, 'sub_admin', !effective.canViewAllLogs)}
                              className={`px-2.5 py-1 rounded-md border font-medium cursor-pointer ${
                                effective.canViewAllLogs
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {effective.canViewAllLogs ? 'Allowed' : 'Paused'}
                            </button>
                          ) : effective.role === 'admin' ? (
                            <span className="text-slate-700 font-medium">Full Access</span>
                          ) : (
                            <span className="text-slate-400">Own tickets only</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingUser({
                                  user: u,
                                  role: effective.role,
                                  canViewAllLogs: effective.canViewAllLogs,
                                  isSubAdminEdit: effective.role === 'sub_admin',
                                });
                                setEditUserForm({
                                  employeeId: u.employeeId,
                                  name: u.name,
                                  phone: u.phone,
                                  department: u.department,
                                  location: u.location,
                                  canViewAllLogs: effective.canViewAllLogs,
                                });
                              }}
                              aria-label={`Edit ${u.name}`}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {!isBootstrap && (
                              confirmDeleteUser === u.uid ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUser(u.uid)}
                                    className="px-2 py-1 text-xs font-semibold bg-red-700 text-white rounded-md cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUser(null)}
                                    className="px-1.5 py-1 text-xs text-slate-600 cursor-pointer"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  aria-label={`Remove ${u.name}`}
                                  onClick={() => setConfirmDeleteUser(u.uid)}
                                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* DEPARTMENTS */}
      {subTab === 'departments' && (
        <MasterOptionEditor
          title="Departments"
          description="Add, rename, or remove departments shown in user profiles and the Call Log form."
          collectionName="departments"
          items={departmentDocs}
          inputValue={newDept}
          placeholder="e.g. Maintenance, Accounts, HR"
          onInputChange={setNewDept}
          onAdd={() => handleAddOption('departments', newDept, departmentDocs.length, () => setNewDept(''))}
          editingOption={editingOption}
          onStartEdit={(id, value) => setEditingOption({ col: 'departments', id, value })}
          onChangeEdit={(value) => setEditingOption((prev) => (prev ? { ...prev, value } : null))}
          onSaveEdit={handleRenameOption}
          onCancelEdit={() => setEditingOption(null)}
          onDelete={(id) => handleDeleteOption('departments', id)}
          onSeedDefaults={handleSeedDefaults}
          seeding={seeding}
        />
      )}

      {/* LOCATIONS */}
      {subTab === 'locations' && (
        <MasterOptionEditor
          title="Locations"
          description="Manage Roop Polymers plants and corporate office locations."
          collectionName="locations"
          items={locationDocs}
          inputValue={newLoc}
          placeholder="e.g. Unit 1, Unit 2, Warehouse"
          onInputChange={setNewLoc}
          onAdd={() => handleAddOption('locations', newLoc, locationDocs.length, () => setNewLoc(''))}
          editingOption={editingOption}
          onStartEdit={(id, value) => setEditingOption({ col: 'locations', id, value })}
          onChangeEdit={(value) => setEditingOption((prev) => (prev ? { ...prev, value } : null))}
          onSaveEdit={handleRenameOption}
          onCancelEdit={() => setEditingOption(null)}
          onDelete={(id) => handleDeleteOption('locations', id)}
          onSeedDefaults={handleSeedDefaults}
          seeding={seeding}
        />
      )}

      {/* ISSUES & HELPLINE */}
      {subTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7">
            <MasterOptionEditor
              title="Issue Categories"
              description="Manage dropdown issue types for incoming IT complaints."
              collectionName="issueTypes"
              items={issueDocs}
              inputValue={newIssue}
              placeholder="e.g. ERP / SAP Issue, CCTV, Email"
              onInputChange={setNewIssue}
              onAdd={() => handleAddOption('issueTypes', newIssue, issueDocs.length, () => setNewIssue(''))}
              editingOption={editingOption}
              onStartEdit={(id, value) => setEditingOption({ col: 'issueTypes', id, value })}
              onChangeEdit={(value) => setEditingOption((prev) => (prev ? { ...prev, value } : null))}
              onSaveEdit={handleRenameOption}
              onCancelEdit={() => setEditingOption(null)}
              onDelete={(id) => handleDeleteOption('issueTypes', id)}
              onSeedDefaults={handleSeedDefaults}
              seeding={seeding}
            />
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-display font-semibold text-slate-900">
              IT Support Helpline
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Displayed across the portal as a one-tap click-to-call link.
            </p>

            <form onSubmit={handleSaveSupport} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Company Name</label>
                <input
                  type="text"
                  required
                  value={supportForm.companyName}
                  onChange={(e) => setSupportForm({ ...supportForm, companyName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Support Desk Label</label>
                <input
                  type="text"
                  required
                  value={supportForm.supportName}
                  onChange={(e) => setSupportForm({ ...supportForm, supportName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Helpline Phone Number</label>
                <input
                  type="tel"
                  required
                  value={supportForm.supportPhone}
                  onChange={(e) => setSupportForm({ ...supportForm, supportPhone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="w-full px-4 py-2.5 min-h-[42px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {savingSettings ? 'Saving...' : 'Save Helpline Settings'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Sub-Admin Invite Modal */}
      {editingInvite && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-display font-bold text-slate-900">Edit Sub-Admin Invite</h3>
              <button
                type="button"
                onClick={() => setEditingInvite(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveInvite} className="space-y-3.5">
              <input
                type="email"
                required
                placeholder="Google Email *"
                value={inviteForm.email}
                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                type="text"
                required
                placeholder="Employee ID *"
                value={inviteForm.employeeId}
                onChange={(e) => setInviteForm({ ...inviteForm, employeeId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
              />
              <input
                type="text"
                required
                placeholder="Full Name *"
                value={inviteForm.name}
                onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                type="tel"
                required
                placeholder="Phone Number *"
                value={inviteForm.phone}
                onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={inviteForm.department}
                  onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {departments.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <select
                  value={inviteForm.location}
                  onChange={(e) => setInviteForm({ ...inviteForm, location: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {locations.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inviteForm.canViewAllLogs}
                  onChange={(e) => setInviteForm({ ...inviteForm, canViewAllLogs: e.target.checked })}
                  className="rounded border-slate-300 text-blue-700"
                />
                Allow viewing all call logs &amp; Resolve / Not Resolve
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingInvite(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User / Active Sub-Admin Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-display font-bold text-slate-900">
                {editingUser.isSubAdminEdit ? 'Edit Sub-Admin Details' : 'Edit Employee Details'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveUserEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Employee ID</label>
                <input
                  type="text"
                  required
                  value={editUserForm.employeeId}
                  onChange={(e) => setEditUserForm({ ...editUserForm, employeeId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editUserForm.name}
                  onChange={(e) => setEditUserForm({ ...editUserForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={editUserForm.phone}
                  onChange={(e) => setEditUserForm({ ...editUserForm, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                  <select
                    value={editUserForm.department}
                    onChange={(e) => setEditUserForm({ ...editUserForm, department: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {departments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                  <select
                    value={editUserForm.location}
                    onChange={(e) => setEditUserForm({ ...editUserForm, location: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {locations.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>
              </div>
              {editingUser.isSubAdminEdit && (
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={editUserForm.canViewAllLogs}
                    onChange={(e) => setEditUserForm({ ...editUserForm, canViewAllLogs: e.target.checked })}
                    className="rounded border-slate-300 text-blue-700"
                  />
                  Allow viewing all call logs &amp; Resolve / Not Resolve
                </label>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Save Details
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

interface MasterOptionEditorProps {
  title: string;
  description: string;
  collectionName: 'departments' | 'locations' | 'issueTypes';
  items: MasterOption[];
  inputValue: string;
  placeholder: string;
  onInputChange: (val: string) => void;
  onAdd: () => void;
  editingOption: { col: 'departments' | 'locations' | 'issueTypes'; id: string; value: string } | null;
  onStartEdit: (id: string, value: string) => void;
  onChangeEdit: (value: string) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onDelete: (id: string) => void;
  onSeedDefaults: () => void;
  seeding: boolean;
}

function MasterOptionEditor({
  title,
  description,
  collectionName,
  items,
  inputValue,
  placeholder,
  onInputChange,
  onAdd,
  editingOption,
  onStartEdit,
  onChangeEdit,
  onSaveEdit,
  onCancelEdit,
  onDelete,
  onSeedDefaults,
  seeding,
}: MasterOptionEditorProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-5 border-b border-slate-100">
        <h2 className="text-base font-display font-semibold text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onAdd();
              }
            }}
            placeholder={placeholder}
            className="flex-1 px-3.5 py-2 min-h-[42px] bg-white border border-slate-300 rounded-lg text-sm"
          />
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[42px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="p-6 text-center space-y-3">
          <p className="text-xs text-slate-500">
            Using built-in Roop Polymers defaults right now. Click below to save them so you can edit or delete individual items.
          </p>
          <button
            type="button"
            disabled={seeding}
            onClick={onSeedDefaults}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            {seeding ? 'Saving...' : 'Initialize Editable Default List'}
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((opt) => {
            const isEditing = editingOption?.col === collectionName && editingOption.id === opt.id;
            return (
              <li key={opt.id} className="px-5 py-3 flex items-center justify-between gap-3">
                {isEditing ? (
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={editingOption.value}
                      onChange={(e) => onChangeEdit(e.target.value)}
                      className="flex-1 px-3 py-1.5 border border-blue-700 rounded-md text-sm"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={onSaveEdit}
                      className="p-1.5 bg-emerald-700 text-white rounded-md cursor-pointer"
                      aria-label="Save name"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onCancelEdit}
                      className="p-1.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                      aria-label="Cancel edit"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="text-sm font-medium text-slate-800">{opt.name}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onStartEdit(opt.id, opt.name)}
                        aria-label={`Edit ${opt.name}`}
                        className="p-1.5 text-slate-400 hover:text-slate-800 rounded-md cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(opt.id)}
                        aria-label={`Delete ${opt.name}`}
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
