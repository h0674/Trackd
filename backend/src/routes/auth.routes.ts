import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { env } from '../config/env.js';

const router = Router();

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(24)
    .regex(/^[a-z0-9_-]+$/, 'Username may only contain letters, numbers, - and _'),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(100),
  displayName: z.string().trim().min(1).max(48),
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1), // email or username
  password: z.string().min(1),
});

const updateMeSchema = z.object({
  displayName: z.string().trim().min(1).max(48).optional(),
  bio: z.string().trim().max(300).optional(),
  avatarColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
});

function setAuthCookie(res: any, token: string) {
  const isProd = env.nodeEnv === 'production';
  res.cookie('trackd_token', token, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

router.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data' });
    return;
  }

  const { username, email, password, displayName } = parsed.data;
  const existing = await User.findOne({ $or: [{ username }, { email }] });
  if (existing) {
    res.status(409).json({
      error:
        existing.username === username
          ? 'Username is already taken'
          : 'Email is already registered',
    });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const colors = ['#E5A93C', '#34C77B', '#5AC8FA', '#EC6A9F', '#9D8DF1', '#E86F52'];
  const avatarColor = colors[username.length % colors.length];

  const user = await User.create({
    username,
    email,
    passwordHash,
    displayName,
    role: 'user',
    avatarColor,
  });

  const token = signToken(user);
  setAuthCookie(res, token);
  res.status(201).json({ token, user: user.toJSON() });
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Username/email and password are required' });
    return;
  }

  const ident = parsed.data.identifier.toLowerCase();
  const user = await User.findOne({
    $or: [{ username: ident }, { email: ident }],
  });

  if (!user) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = signToken(user);
  setAuthCookie(res, token);
  res.json({ token, user: user.toJSON() });
});

router.post('/logout', (_req, res) => {
  const isProd = env.nodeEnv === 'production';
  res.clearCookie('trackd_token', {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
  });
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res) => {
  const populated = await User.findById(req.currentUser!._id).populate(
    'topFourAlbums',
    'slug title artist releaseYear coverArt coverImageUrl stats'
  );
  res.json({ user: populated?.toJSON() });
});

router.patch('/me', requireAuth, async (req, res) => {
  const parsed = updateMeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update' });
    return;
  }

  const user = req.currentUser!;
  if (parsed.data.displayName !== undefined) user.displayName = parsed.data.displayName;
  if (parsed.data.bio !== undefined) user.bio = parsed.data.bio;
  if (parsed.data.avatarColor !== undefined) user.avatarColor = parsed.data.avatarColor;
  await user.save();

  res.json({ user: user.toJSON() });
});

export default router;
