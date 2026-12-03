'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRouter } from 'next/navigation';
import {
  Home,
  Bell,
  FileText,
  Calendar,
  MessageSquare,
  Settings,
  Shield,
  LogOut,
  LogIn,
} from 'lucide-react';
import type { Role } from '@/lib/membership';

const allNavItems = [
  { name: 'Home', href: '/', icon: Home, roles: ['staff', 'representative', 'student'] },
  { name: 'Announcements', href: '/announcements', icon: Bell, roles: ['staff', 'representative', 'student'] },
  { name: 'Resources', href: '/resources', icon: FileText, roles: ['staff', 'representative', 'student'] },
  { name: 'Calendar', href: '/calendar', icon: Calendar, roles: ['staff', 'representative', 'student'] },
  { name: 'Messages', href: '/messages', icon: MessageSquare, roles: ['staff', 'representative', 'student'] },
  { name: 'Settings', href: '/settings', icon: Settings, roles: ['staff', 'representative', 'student'] },
  { name: 'Admin', href: '/admin', icon: Shield, roles: ['staff'] },
];

interface NavigationProps {
  role: Role | null;
}

export function Navigation({ role }: NavigationProps) {
  const pathname = usePathname();
  const router = useRouter();

  const navItems = role
    ? allNavItems.filter((item) => item.roles.includes(role))
    : [];

  const handleSignOut = async () => {
    await fetch('/auth/sign-out', { method: 'POST' });
    router.push('/auth/sign-in');
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:border-r md:bg-background md:p-4 md:h-screen md:sticky md:top-0">
        <h1 className="text-xl font-bold mb-6">ClassEdu</h1>
        <nav className="flex flex-col gap-2 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-2 rounded-lg transition-colors ${
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-muted'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto pt-4 border-t">
          {role ? (
            <button
              onClick={handleSignOut}
              className="flex items-center gap-3 px-4 py-2 rounded-lg transition-colors hover:bg-muted w-full"
            >
              <LogOut className="h-5 w-5" />
              <span>Sign out</span>
            </button>
          ) : (
            <Link
              href="/auth/sign-in"
              className="flex items-center gap-3 px-4 py-2 rounded-lg transition-colors hover:bg-muted"
            >
              <LogIn className="h-5 w-5" />
              <span>Sign in</span>
            </Link>
          )}
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 border-t bg-background p-2">
        <div className="flex justify-around">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-colors ${
                  isActive
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-xs">{item.name}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
