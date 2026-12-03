'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  CheckSquare,
  Calendar,
  BookOpen,
  Bell,
  History,
  User,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Monitor,
  ClipboardList,
  PlusCircle,
  BarChart3,
  Send,
  GraduationCap,
  Users,
  ShieldCheck,
  FolderKanban,
  ArrowLeftRight,
  Bug,
  Activity,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useTheme } from '@/components/ThemeProvider';
import { NotificationBell } from '@/components/shared/NotificationBell';
import type { Profile } from '@/types/database';

interface AppShellProps {
  profile: Profile;
  children: React.ReactNode;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

export function AppShell({ profile, children, searchQuery, onSearchChange }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const studentNav = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/assignments', label: 'Assignments', icon: CheckSquare },
    { href: '/calendar', label: 'Calendar', icon: Calendar },
    { href: '/notes', label: 'Notes', icon: BookOpen },
    { href: '/notifications', label: 'Notifications', icon: Bell },
    { href: '/history', label: 'Academic History', icon: History },
    { href: '/profile', label: 'Profile & Help', icon: User },
  ];

  const crNav = [
    { href: '/cr', label: 'CR Overview', icon: ClipboardList },
    { href: '/cr/assignments', label: 'Manage Tasks', icon: PlusCircle },
    { href: '/cr/progress', label: 'Class Progress', icon: BarChart3 },
    { href: '/cr/reminders', label: 'Send Reminders', icon: Send },
    { href: '/cr/notes', label: 'Manage Notes', icon: BookOpen },
    { href: '/cr/semester', label: 'Semester Mgmt', icon: GraduationCap },
  ];

  const adminNav = [
    { href: '/admin', label: 'Admin Overview', icon: ShieldCheck },
    { href: '/admin/students', label: 'Students', icon: Users },
    { href: '/admin/crs', label: 'Class Reps', icon: User },
    { href: '/admin/classes', label: 'Classes & Semesters', icon: FolderKanban },
    { href: '/admin/class-requests', label: 'Class Requests', icon: ArrowLeftRight },
    { href: '/admin/assignments', label: 'All Assignments', icon: CheckSquare },
    { href: '/admin/bugs', label: 'Bug Reports', icon: Bug },
    { href: '/admin/logs', label: 'Activity Logs', icon: Activity },
    { href: '/admin/settings', label: 'Settings', icon: Settings },
  ];

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const initials = profile.full_name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderNavGroup = (title: string, items: typeof studentNav) => (
    <div className="mb-4">
      {!collapsed && (
        <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-brand-muted">
          {title}
        </p>
      )}
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-brand-nav-active text-brand-accent'
                  : 'text-brand-muted hover:text-brand-text hover:bg-brand-bg/70'
              }`}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </div>
    </div>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-brand-sidebar border-r border-brand-border">
      {/* Logo Header */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-brand-border shrink-0">
        <Link href="/" className="flex items-center gap-2 min-w-0">
          {collapsed ? (
            <img src="/icon.png" alt="NotCooked" className="w-8 h-8 object-contain" />
          ) : (
            <img
              src={resolvedTheme === 'dark' ? '/logo-dark.png' : '/logo-light.png'}
              alt="NotCooked"
              className="h-9 w-auto object-contain"
            />
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex p-1.5 rounded-md text-brand-muted hover:text-brand-text hover:bg-brand-bg/60"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-brand-muted hover:text-brand-text"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-4">
        {renderNavGroup('Workspace', studentNav)}
        {(profile.role === 'cr' || profile.role === 'admin') &&
          renderNavGroup('Class Rep', crNav)}
        {profile.role === 'admin' && renderNavGroup('Administration', adminNav)}
      </nav>

      {/* Theme Toggle & User Footer */}
      <div className="p-3 border-t border-brand-border space-y-2.5 shrink-0">
        {!collapsed && (
          <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-brand-surface border border-brand-border">
            <span className="text-xs text-brand-muted">Theme</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`p-1 rounded ${theme === 'light' ? 'bg-brand-nav-active text-brand-accent' : 'text-brand-muted'}`}
                title="Light mode"
              >
                <Sun className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`p-1 rounded ${theme === 'dark' ? 'bg-brand-nav-active text-brand-accent' : 'text-brand-muted'}`}
                title="Dark mode"
              >
                <Moon className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTheme('system')}
                className={`p-1 rounded ${theme === 'system' ? 'bg-brand-nav-active text-brand-accent' : 'text-brand-muted'}`}
                title="System theme"
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-1">
          <Link href="/profile" className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-brand-accent text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {initials}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-semibold text-brand-text truncate">
                  {profile.full_name}
                </p>
                <p className="text-[11px] text-brand-muted truncate">
                  {profile.classes?.class_name || 'No Class'} · {profile.role.toUpperCase()}
                </p>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="p-1.5 rounded-md text-brand-muted hover:text-brand-danger hover:bg-brand-surface shrink-0"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-brand-bg text-brand-text">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-brand-bg/95 backdrop-blur border-b border-brand-border px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-brand-muted hover:text-brand-text hover:bg-brand-sidebar"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-brand-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery ?? ''}
                onChange={(e) => {
                  if (onSearchChange) {
                    onSearchChange(e.target.value);
                  } else if (e.target.value.trim()) {
                    router.push(`/assignments?q=${encodeURIComponent(e.target.value)}`);
                  }
                }}
                placeholder="Search assignments, notes..."
                className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg bg-brand-input border border-brand-border text-brand-text placeholder:text-brand-muted focus:outline-none focus:ring-2 focus:ring-brand-accent/30"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell userId={profile.id} classId={profile.class_id} />
            <Link
              href="/profile"
              className="w-8 h-8 rounded-full bg-brand-accent text-white text-xs font-semibold flex items-center justify-center"
              title={profile.full_name}
            >
              {initials}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-brand-surface border-t border-brand-border flex items-center justify-around px-2">
        {[
          { href: '/', label: 'Home', icon: Home },
          { href: '/assignments', label: 'Tasks', icon: CheckSquare },
          { href: '/calendar', label: 'Calendar', icon: Calendar },
          { href: '/notes', label: 'Notes', icon: BookOpen },
          { href: '/profile', label: 'Profile', icon: User },
        ].map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-medium ${
                active ? 'text-brand-accent' : 'text-brand-muted'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
