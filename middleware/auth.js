import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export async function verifyToken(req, res, next) {
  let userId;
  try {
    userId = jwt.verify(req.cookies.token, process.env.JWT_SECRET).id;
  } catch {
    return res.status(401).json({ message: 'Please log in' });
  }

  // Read the user fresh so a block or role change works immediately.
  const user = await User.findById(userId);
  if (!user) return res.status(401).json({ message: 'Please log in' });
  if (user.blocked) return res.status(403).json({ message: 'Your account is blocked' });

  req.user = user;
  next();
}

const verifyRole = (role) => (req, res, next) => {
  if (req.user.role !== role) {
    return res.status(403).json({ message: `Only ${role}s can do this` });
  }
  next();
};

export const verifyPlayer = verifyRole('player');
export const verifyOwner = verifyRole('owner');
export const verifyAdmin = verifyRole('admin');
