import type * as React from 'react';
import { AdminDashboardShell } from '@/components/layout/admin-sidebar';

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return <AdminDashboardShell>{children}</AdminDashboardShell>;
}
