// src/pages/LoginPage.jsx

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import Button from '@/components/Button';
import { inputClass } from '@/components/fields/styles';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-15">
      <div className="w-full max-w-120">
        <h1 className="mb-10 text-center text-[26px] font-semibold leading-8">Biscuit</h1>

        {error && (
          <p role="alert" className="mb-5 rounded-control bg-danger/10 px-3.75 py-2.5 text-danger-ink">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.25">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className={inputClass()}
            />
          </div>

          <div className="flex flex-col gap-1.25">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className={inputClass()}
            />
          </div>

          <Button type="submit" className="h-10 self-start px-5">
            Sign in
          </Button>
        </form>
      </div>
    </main>
  );
}
