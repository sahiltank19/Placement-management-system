import React from 'react';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children, requireAdmin = false }) => {
  // Check if user is authenticated
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');

  console.log('ProtectedRoute - token:', !!token);
  console.log('ProtectedRoute - user:', user);

  if (!token || !user) {
    console.log('ProtectedRoute - No token or user, redirecting to login');
    // Redirect to appropriate login based on requireAdmin
    return <Navigate to={requireAdmin ? "/admin-login" : "/student-login"} replace />;
  }

  if (requireAdmin) {
    try {
      const userData = JSON.parse(user);
      console.log('ProtectedRoute - User role:', userData.role);
      if (userData.role !== 'admin' && userData.role !== 'super_admin') {
        console.log('ProtectedRoute - Invalid role, redirecting to login');
        // Redirect to admin login if not admin or super admin
        return <Navigate to="/admin-login" replace />;
      }
    } catch (error) {
      console.error('ProtectedRoute - Error parsing user:', error);
      // Invalid user data, redirect to login
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      return <Navigate to={requireAdmin ? "/admin-login" : "/student-login"} replace />;
    }
  }

  console.log('ProtectedRoute - Access granted');
  return children;
};

export default ProtectedRoute;
