import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import validate from '../middleware/validate.js';
import { verifyToken } from '../middleware/auth.js';
import { registerSchema, loginSchema } from '../utils/schemas.js';
import httpError from '../utils/httpError.js';

const router = Router();
const google = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
};

function sendUser(res, user) {
  if (user.blocked) throw httpError(403, 'Your account is blocked');

  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });

  const { _id, name, email, role } = user;
  res.json({ _id, name, email, role });
}

router.post('/register', validate(registerSchema), async (req, res) => {
  if (await User.exists({ email: req.body.email })) {
    throw httpError(409, 'This email is already registered');
  }
  const password = await bcrypt.hash(req.body.password, 10);
  const user = await User.create({ ...req.body, password });
  sendUser(res, user);
});

router.post('/login', validate(loginSchema), async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  const matched = user?.password && (await bcrypt.compare(req.body.password, user.password));
  if (!matched) throw httpError(401, 'Wrong email or password');
  sendUser(res, user);
});

router.post('/google', async (req, res) => {
  const ticket = await google
    .verifyIdToken({ idToken: req.body.credential, audience: process.env.GOOGLE_CLIENT_ID })
    .catch(() => {
      throw httpError(401, 'Google login failed');
    });
  const { email, email_verified, name } = ticket.getPayload();
  if (!email_verified) throw httpError(401, 'Google email is not verified');

  const user = (await User.findOne({ email })) || (await User.create({ name, email }));
  sendUser(res, user);
});

router.post('/logout', (req, res) => {
  res.clearCookie('token', cookieOptions).json({ message: 'Logged out' });
});

router.get('/me', verifyToken, (req, res) => {
  res.json(req.user);
});

export default router;
