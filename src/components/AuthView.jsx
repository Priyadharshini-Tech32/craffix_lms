import React, { useState } from 'react';
import { useLms } from '../context/LmsContext';

export function AuthView() {
  const { loginUser, registerStudent } = useLms();
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleToggleMode = () => {
    setIsRegisterMode((prev) => !prev);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isRegisterMode) {
        await registerStudent(name.trim(), email.trim(), password);
      } else {
        await loginUser(email.trim(), password);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth">
      <div className="card auth-card">
        <div className="logo-plate">
          <img src="/logo.png" alt="Craffix LMS" />
        </div>
        <h1>{isRegisterMode ? 'Create Account' : 'Login'}</h1>

        <form onSubmit={handleSubmit}>
          {isRegisterMode && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 16 }}>
              <label>
                Full Name
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  required
                />
              </label>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <label>
              Email Address
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </label>
          </div>

          {error && (
            <div className="err" style={{ marginTop: 14 }}>
              {error}
            </div>
          )}

          <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', width: '100%' }}>
            <button type="submit" className="btn btn-full" disabled={submitting}>
              {submitting ? 'Please wait...' : isRegisterMode ? 'Create Account' : 'Login'}
            </button>
            <button type="button" className="link" onClick={handleToggleMode} disabled={submitting}>
              {isRegisterMode ? 'Have an account? Login' : 'New student? Create account free'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
