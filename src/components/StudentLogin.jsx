import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { User, Lock, Eye, EyeOff, GraduationCap } from 'lucide-react';
import Header from './Header';
import Footer from './Footer';

const StudentLogin = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorType, setErrorType] = useState(null);
  const navigate = useNavigate();

  // Get API base URL from environment variable or use default
  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    // Clear error when user starts typing
    if (errorType) {
      setErrorType(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Client-side validation
    if (!formData.email || !formData.email.trim()) {
      toast.error('Please enter your email address');
      return;
    }
    
    if (!formData.password || formData.password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    
    setLoading(true);

    try {
      console.log('Attempting login with:', formData);
      
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      console.log('Response status:', response.status);

      // Check if response is OK before parsing JSON
      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        console.error('HTTP error details:', errorData);
        
        // Handle validation errors specifically
        if (errorData?.error === 'Validation failed' && errorData?.details?.fieldErrors) {
          const fieldErrors = errorData.details.fieldErrors;
          const errorMessages = [];
          
          if (fieldErrors.email) {
            errorMessages.push(...fieldErrors.email);
          }
          if (fieldErrors.password) {
            errorMessages.push(...fieldErrors.password);
          }
          
          throw new Error(errorMessages.join(', ') || 'Please check your input and try again.');
        }
        
        // Handle specific error types with professional messages
        if (errorData?.error === 'Account not found') {
          setErrorType('not_found');
          throw new Error('No account found with this email address. Please check your email or register for a new account.');
        }
        
        if (errorData?.error === 'Invalid credentials') {
          setErrorType('invalid_credentials');
          throw new Error('Incorrect password. Please check your password and try again.');
        }
        
        if (errorData?.error === 'Account deactivated') {
          setErrorType('deactivated');
          throw new Error('Your account has been deactivated. Please contact support for assistance.');
        }
        
        // Use the specific message from backend if available, otherwise fallback
        throw new Error(errorData?.message || errorData?.error || 'Login failed. Please try again.');
      }

      const data = await response.json();
      console.log('Full response data:', data);

      // Debug: Check the actual role and user data
      console.log('User role:', data.user?.role);
      console.log('User data:', data.user);

      // Check for student role (case insensitive)
      const userRole = data.user?.role?.toLowerCase();
      console.log('User role check:', userRole);
      
      if (userRole === 'student') {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        console.log('Student login successful, navigating to dashboard...');
        toast.success('Welcome back! Login successful!');
        
        // Try navigation with timeout
        navigate('/student-dashboard');
        
        // Fallback navigation
        setTimeout(() => {
          console.log('Current path after navigation:', window.location.pathname);
          if (window.location.pathname !== '/student-dashboard') {
            console.log('React Router navigation failed, using window.location');
            window.location.href = '/student-dashboard';
          }
        }, 1000);
      } else {
        console.warn('Access denied - user role:', data.user?.role);
        toast.error(`Access denied. Student credentials required. (Your role: ${data.user?.role || 'unknown'})`);
      }
    } catch (error) {
      console.error('Login error:', error);
      toast.error(error.message || 'Login failed. Please check your credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <Header />
      <div className="flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
          <div className="text-center">
            {/* <div className="mx-auto h-16 w-16 bg-blue-600 rounded-full flex items-center justify-center">
              <GraduationCap className="h-8 w-8 text-white" />
            </div> */}
            <h2 className="mt-6 text-3xl font-extrabold text-gray-900">Student Login</h2>
            <p className="mt-2 text-sm text-gray-600">
              Access your placement portal
            </p>
          </div>

          <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
            <div className="rounded-md shadow-sm space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter your email"
                    value={formData.email}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    className="block w-full pl-10 pr-10 py-2 border border-gray-300 rounded-md placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Enter your password"
                    value={formData.password}
                    onChange={handleChange}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5 text-gray-400" />
                    ) : (
                      <Eye className="h-5 w-5 text-gray-400" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </div>

            {/* Error-specific help message */}
            {errorType === 'not_found' && (
              <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-blue-800">
                      Account Not Found
                    </h3>
                    <div className="mt-2 text-sm text-blue-700">
                      <p>No account found with this email address. Would you like to create a new account?</p>
                    </div>
                    <div className="mt-3">
                      <Link 
                        to="/student-register" 
                        className="text-sm font-medium text-blue-600 hover:text-blue-500"
                      >
                        Create new account →
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Invalid credentials help message */}
            {errorType === 'invalid_credentials' && (
              <div className="bg-red-50 border border-red-200 rounded-md p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-red-800">
                      Incorrect Password
                    </h3>
                    <div className="mt-2 text-sm text-red-700">
                      <p>The password you entered is incorrect. Please check your password and try again.</p>
                    </div>
                    <div className="mt-3">
                      <button 
                        onClick={() => {
                          setFormData(prev => ({ ...prev, password: '' }));
                          setErrorType(null);
                        }}
                        className="text-sm font-medium text-red-600 hover:text-red-500"
                      >
                        Clear password field
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="text-center">
              <p className="text-sm text-gray-600">
                Don't have an account?{' '}
                <Link to="/student-register" className="font-medium text-blue-600 hover:text-blue-500">
                  Register here
                </Link>
              </p>
            </div>

            <div className="text-center">
              {/* <p className="text-xs text-gray-500">
                Demo Account: student@example.com / student123
              </p> */}
            </div>
          </form>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default StudentLogin;