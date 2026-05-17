// components/ProtectedRoute.tsx

'use client';

import { useEffect, type ReactNode } from 'react';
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
  const { user, profile, loading, initialized, profileReady } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!initialized) return;

    if (!user) {
      router.replace('/login');
      return;
    }

    if (adminOnly && profileReady && profile?.role !== 'admin') {
      router.replace('/dashboard');
    }
  }, [initialized, user, profileReady, profile?.role, adminOnly, router]);

  

  if (!user) return null;
  if (adminOnly && profileReady && profile?.role !== 'admin') return null;

  return <>{children}</>;
}