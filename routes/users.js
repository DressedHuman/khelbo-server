import { Router } from 'express';
import User from '../models/User.js';
import validate from '../middleware/validate.js';
import { verifyToken, verifyAdmin } from '../middleware/auth.js';
import { userUpdateSchema } from '../utils/schemas.js';
import httpError from '../utils/httpError.js';

const router = Router();
router.use(verifyToken, verifyAdmin);

router.get('/', async (req, res) => {
  res.json(await User.find().sort('-createdAt'));
});

router.patch('/:id', validate(userUpdateSchema), async (req, res) => {
  if (req.user._id.equals(req.params.id)) {
    throw httpError(400, 'You cannot change your own account');
  }
  const user = await User.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
  if (!user) throw httpError(404, 'User not found');
  res.json(user);
});

export default router;
