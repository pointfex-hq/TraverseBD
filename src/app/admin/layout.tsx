'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import AdminSidebar from '@frontend/components/admin/AdminSidebar';
import AdminHeader from '@frontend/components/admin/AdminHeader';
import AdminToast from '@frontend/components/admin/AdminToast';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    const handleUserUpdated = (e: any) => {
      if (e.detail) {
        setCurrentUser((prev: any) => (prev?.id === e.detail.id ? { ...prev, ...e.detail } : prev));
      }
    };
    window.addEventListener('admin-user-updated', handleUserUpdated);
    return () => window.removeEventListener('admin-user-updated', handleUserUpdated);
  }, []);

  useEffect(() => {
    if (pathname === '/admin/login') {
      setIsCheckingAuth(false);
      return;
    }

    let isMounted = true;

    async function checkAuth() {
      try {
        const res = await fetch('/api/auth/me');
        if (!res.ok) {
          router.replace('/admin/login');
          return;
        }
        const json = await res.json();
        if (!json.data?.user || !['SUPER_ADMIN', 'ADMIN'].includes(json.data.user.role)) {
          router.replace('/admin/login');
          return;
        }
        if (isMounted) {
          setCurrentUser(json.data.user);
          setIsAuthenticated(true);
        }
      } catch {
        router.replace('/admin/login');
      } finally {
        if (isMounted) {
          setIsCheckingAuth(false);
        }
      }
    }

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, [pathname, router]);

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  if (isCheckingAuth) {
    return (
      <div className="h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-3xl text-primary animate-spin">
            progress_activity
          </span>
          <p className="text-xs text-slate-400 font-semibold tracking-wider uppercase">
            Verifying Staff Access Session...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  const getPageTitle = () => {
    if (pathname.includes('/packages')) return 'Tour Packages & Departures';
    if (pathname.includes('/categories')) return 'Tour Categories';
    if (pathname.includes('/gallery')) return 'Gallery Visual Dispatches';
    if (pathname.includes('/blogs')) return 'Travel Blogs & Guides';
    if (pathname.includes('/settings')) return 'Platform Global Settings';
    if (pathname.includes('/users')) return 'Staff & Role Management';
    return 'Executive Overview';
  };

  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex font-sans overflow-hidden">
      <AdminToast />
      <AdminSidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <AdminHeader
          title={getPageTitle()}
          subtitle="TraverseBD Operations & Control Center"
          currentUser={currentUser || undefined}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
        />
        <main className="flex-1 overflow-y-auto min-w-0">{children}</main>
      </div>
    </div>
  );
}
