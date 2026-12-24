import { Router } from 'express';
import Booking from '../models/Booking.js';
import Review from '../models/Review.js';
import validate from '../middleware/validate.js';
import { verifyToken, verifyPlayer } from '../middleware/auth.js';
import { reviewSchema } from '../utils/schemas.js';
import httpError from '../utils/httpError.js';

const router = Router();

router.get('/:turfId', async (req, res) => {
  const reviews = await Review.find({ turf: req.params.turfId })
    .sort('-createdAt')
    .populate('player', 'name');
  res.json(reviews);
});

router.post('/:turfId', verifyToken, verifyPlayer, validate(reviewSchema), async (req, res) => {
  const visit = { turf: req.params.turfId, player: req.user._id };

  const hasPlayed = await Booking.exists({ ...visit, status: 'completed' });
  if (!hasPlayed) throw httpError(403, 'You can review a turf after playing there');
  if (await Review.exists(visit)) throw httpError(409, 'You already reviewed this turf');

  res.status(201).json(await Review.create({ ...visit, ...req.body }));
});

router.put('/:id', verifyToken, verifyPlayer, validate(reviewSchema), async (req, res) => {
  const review = await Review.findOneAndUpdate(
    { _id: req.params.id, player: req.user._id },
    req.body,
    { returnDocument: 'after' }
  );
  if (!review) throw httpError(404, 'Review not found in your list');
  res.json(review);
});

router.delete('/:id', verifyToken, verifyPlayer, async (req, res) => {
  const review = await Review.findOneAndDelete({ _id: req.params.id, player: req.user._id });
  if (!review) throw httpError(404, 'Review not found in your list');
  res.json({ message: 'Review deleted' });
});

export default router;
