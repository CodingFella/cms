// src/api/auth.js

import { Router } from 'express';
import { getUserByEmail, verifyPassword } from '../models/users.js';
import { createSession, destroySession, SESSION_DURATION_MS } from '../models/sessions.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: SESSION_DURATION_MS,
};

/**
 * POST /auth/login
 * Authenticate with email + password.
 * Sets an HTTP-only session cookie on success.
 * Returns 401 with generic message on failure (don't reveal which field was wrong).
 */
router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const user = getUserByEmail(email);
  if (
    !user ||
    user.deactivated_at ||
    !verifyPassword(password, user.password_hash)
  ) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const session = createSession(user.id);

  res.cookie('session', session.id, SESSION_COOKIE_OPTIONS);

  res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

/**
 * POST /auth/logout
 * Destroy the current session and clear the cookie.
 */
router.post('/logout', (req, res) => {
  const sessionId = req.cookies?.session;
  if (sessionId) destroySession(sessionId);

  res.clearCookie('session', SESSION_COOKIE_OPTIONS);
  res.status(200).json({ message: 'Logged out' });
});

/**
 * GET /auth/me
 * Return the current authenticated user.
 * Requires auth.
 */
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

export default router;