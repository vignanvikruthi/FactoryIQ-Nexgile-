import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingState, ErrorState } from './UI';

export default function ProtectedRoute({ children, allowedLevels }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9]">
        <LoadingState message="Loading FactoryIQ workspace..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  if (allowedLevels && !allowedLevels.includes(user.access_level)) {
    return (
      <ErrorState
        message={`Access restricted. Your access level (${user.access_level}) does not have permission to open this module.`}
      />
    );
  }
  return children;
}
