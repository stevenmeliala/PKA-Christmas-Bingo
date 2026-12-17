import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { usePlayerSession } from '../../hooks/usePlayerSession';

export function AdminRoute({ children }: { children: ReactNode }) {
  const { user, isAdmin, loading } = usePlayerSession();
  const location = useLocation();

  if (loading) {
    return <LoadingSpinner label="Verifying administrator session..." />;
  }

  if (!user || !isAdmin) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
