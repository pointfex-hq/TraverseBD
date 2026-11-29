'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { notify } from '@frontend/components/admin/AdminToast';

interface AdminHeaderProps {
  title: string;
  subtitle?: string;
  currentUser?: {
    id?: string;
    email: string;
    name: string;
    role: string;
  };
  onToggleMobileSidebar?: () => void;
}

export default function AdminHeader({
  title,
  subtitle,
  currentUser = { id: 'u1', name: 'Shahidur Rahman Shishir', email: 'admin@traversebd.com', role: 'SUPER_ADMIN' },
  onToggleMobileSidebar,
}: AdminHeaderProps) {
  const router = useRouter();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [nameInput, setNameInput] = useState(currentUser.name || 'Shahidur Rahman Shishir');
  const [passwordInput, setPasswordInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  const handleOpenProfileModal = () => {
    setNameInput(currentUser.name);
    setPasswordInput('');
    setSaveSuccessMsg('');
    setIsProfileModalOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setIsSaving(true);
    setSaveSuccessMsg('');
    try {
      const targetId = currentUser.id || 'u1';
      const payload: any = { name: nameInput.trim() };
      if (passwordInput.trim()) {
        payload.password = passwordInput.trim();
      }

      const res = await fetch(`/api/admin/users/${targetId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success && data.data?.user) {
        setSaveSuccessMsg('Profile updated successfully!');
        notify('Profile updated successfully!', 'success');
        window.dispatchEvent(new CustomEvent('admin-user-updated', { detail: data.data.user }));
        setTimeout(() => {
          setIsProfileModalOpen(false);
        }, 800);
      } else {
        notify(data.error?.message || 'Failed to update profile.', 'error');
      }
    } catch {
      notify('Network error while updating profile.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/admin/login');
    }
  };

  return (
    <>
      <header className="h-16 shrink-0 border-b border-slate-800 bg-slate-900/90 backdrop-blur-md px-3 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {onToggleMobileSidebar && (
            <button
              onClick={onToggleMobileSidebar}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition lg:hidden shrink-0 border border-slate-800 cursor-pointer active:scale-95"
              aria-label="Toggle navigation menu"
            >
              <span className="material-symbols-outlined text-[20px]">menu</span>
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-white tracking-tight truncate">{title}</h1>
            {subtitle && <p className="text-[10px] sm:text-[11px] text-slate-400 truncate hidden xs:block">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          {/* Live Portal Shortcut */}
          <Link
            href="/"
            target="_blank"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 border border-slate-700 transition"
          >
            <span className="material-symbols-outlined text-[15px] text-primary-fixed">open_in_new</span>
            <span>View Public Site</span>
          </Link>

          {/* User Pill - Clickable to Edit Profile */}
          <button
            onClick={handleOpenProfileModal}
            title="Click to edit your administrator name and password"
            className="flex items-center gap-2.5 sm:gap-3 pl-2 sm:pl-3 pr-2 py-1.5 rounded-xl hover:bg-slate-800/80 border border-transparent hover:border-slate-700 transition cursor-pointer group text-left"
          >
            <div className="w-8 h-8 rounded-full bg-primary/20 text-primary-fixed border border-primary/40 flex items-center justify-center font-bold text-xs shrink-0 group-hover:scale-105 transition">
              {currentUser.name
                ? currentUser.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                : 'AD'}
            </div>
            <div className="hidden sm:block text-left">
              <span className="text-xs font-bold text-white block leading-tight group-hover:text-primary transition">
                {currentUser.name}
              </span>
              <span className="text-[10px] text-emerald-400 font-semibold uppercase tracking-wider flex items-center gap-1">
                <span>{currentUser.role}</span>
                <span className="material-symbols-outlined text-[12px] opacity-70 group-hover:opacity-100">edit</span>
              </span>
            </div>
          </button>

          {/* Logout Button */}
          <button
            onClick={handleLogout}
            title="Sign Out"
            className="p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition border border-slate-800 shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
          </button>
        </div>
      </header>

      {/* QUICK EDIT PROFILE MODAL */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
          <div className="w-full max-w-md rounded-2xl sm:rounded-3xl bg-slate-900 border border-slate-800 p-5 sm:p-7 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-primary/20 text-primary-fixed flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">badge</span>
                </span>
                <div>
                  <h3 className="text-base font-bold text-white">Administrator Profile</h3>
                  <p className="text-[11px] text-slate-400">Update your display name and credentials</p>
                </div>
              </div>
              <button
                onClick={() => setIsProfileModalOpen(false)}
                className="text-slate-400 hover:text-white transition p-1 cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {saveSuccessMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                <span>{saveSuccessMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">Administrator Full Name:</label>
                <input
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Shahidur Rahman Shishir"
                  className="w-full bg-slate-800 text-white text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">Email Address (Read-only):</label>
                <input
                  type="email"
                  disabled
                  value={currentUser.email}
                  className="w-full bg-slate-950/60 text-slate-400 text-xs px-3.5 py-2.5 rounded-xl border border-slate-800 cursor-not-allowed font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300">Change Password (Optional):</label>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Leave blank to keep unchanged"
                  className="w-full bg-slate-800 text-white text-xs px-3.5 py-2.5 rounded-xl border border-slate-700 focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer shadow-lg shadow-primary/20"
                >
                  {isSaving ? 'Saving Changes...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
