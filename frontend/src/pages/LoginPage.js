import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authAPI } from '../services/api';
import { useAuthStore } from '../store/authStore';

const LoginPage = () => {
  const navigate = useNavigate();
  const setUser = useAuthStore((s) => s.setUser);
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authAPI.login({ username: form.username, password: form.password });
      if (res.tokens) {
        try {
          sessionStorage.setItem('access_token', res.tokens.access);
          sessionStorage.setItem('refresh_token', res.tokens.refresh);
        } catch (e) {}
      }
      if (res.user) setUser(res.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err?.response?.data || err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white p-8 rounded-lg shadow">
        <h2 className="text-2xl font-bold mb-4">Sign in to your account</h2>
        {error && <div className="mb-3 text-sm text-red-600">{typeof error === 'string' ? error : JSON.stringify(error)}</div>}
        <form onSubmit={handleSubmit}>
          <label className="block mb-2 text-sm font-medium">Username or Email</label>
          <input name="username" value={form.username} onChange={handleChange} className="input w-full mb-3" />

          <label className="block mb-2 text-sm font-medium">Password</label>
          <input name="password" type="password" value={form.password} onChange={handleChange} className="input w-full mb-4" />

          <button type="submit" className="btn btn-brand w-full" disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
        </form>

        <div className="mt-4 text-center text-sm">
          Don't have an account? <Link to="/signup" className="text-primary-600 underline">Create one</Link>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
