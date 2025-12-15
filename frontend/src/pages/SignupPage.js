import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authAPI } from '../services/api';
import { useAuthStore } from '../store/authStore';

const SignupPage = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', email: '', password: '', password_confirm: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payload = {
        username: form.username,
        email: form.email,
        password: form.password,
        password_confirm: form.password_confirm
      };
      const res = await authAPI.register(payload);
      // If registration returns tokens and user, store them
      if (res.tokens) {
        sessionStorage.setItem('access_token', res.tokens.access);
        sessionStorage.setItem('refresh_token', res.tokens.refresh);
      }
      if (res.user) {
        sessionStorage.setItem('user', JSON.stringify(res.user));
        // also set in global store for immediate UI update
        try { useAuthStore.getState().setUser(res.user); } catch (e) {}
      }
      // Redirect to dashboard or login
      navigate('/dashboard');
    } catch (err) {
      setError(err?.response?.data || err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white p-8 rounded-lg shadow">
        <h2 className="text-2xl font-bold mb-4">Create an account</h2>
        {error && <div className="mb-3 text-sm text-red-600">{typeof error === 'string' ? error : JSON.stringify(error)}</div>}
        <form onSubmit={handleSubmit}>
          <label className="block mb-2 text-sm font-medium">Username</label>
          <input name="username" value={form.username} onChange={handleChange} className="input w-full mb-3" />

          <label className="block mb-2 text-sm font-medium">Email</label>
          <input name="email" value={form.email} onChange={handleChange} className="input w-full mb-3" />

          <label className="block mb-2 text-sm font-medium">Password</label>
          <input name="password" type="password" value={form.password} onChange={handleChange} className="input w-full mb-3" />

          <label className="block mb-2 text-sm font-medium">Confirm Password</label>
          <input name="password_confirm" type="password" value={form.password_confirm} onChange={handleChange} className="input w-full mb-4" />

          <button type="submit" className="btn btn-brand w-full" disabled={loading}>{loading ? 'Creating...' : 'Create Account'}</button>
        </form>

        <div className="mt-4 text-center text-sm">
          Already have an account? <Link to="/login" className="text-primary-600 underline">Sign in</Link>
        </div>
      </div>
    </div>
  );
};

export default SignupPage;
