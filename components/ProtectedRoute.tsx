'use client';

import { useEffect, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface ProtectedRouteProps {
  children: ReactNode;
  adminOnly?: boolean;
}

export default function ProtectedRoute({
  children,
  adminOnly = false,
}: ProtectedRouteProps) {
  const { user, profile, loading, initialized } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!initialized) return;

    if (!user) {
      router.replace('/login');
      return;
    }

    if (adminOnly && profile?.role !== 'admin') {
      router.replace('/dashboard');
    }
  }, [user, profile, initialized, adminOnly, router]);

  if (!initialized || (loading && !user)) {
    return (
      null
    );
  }

  if (!user) return null;
  if (adminOnly && profile?.role !== 'admin') return null;

  return <>{children}</>;
}