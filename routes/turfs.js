import { Router } from 'express';
import Turf from '../models/Turf.js';
import Booking from '../models/Booking.js';
import Review from '../models/Review.js';
import validate from '../middleware/validate.js';
import { verifyToken, verifyOwner } from '../middleware/auth.js';
import { turfSchema } from '../utils/schemas.js';
import { releaseExpiredBookings } from '../utils/payment.js';
import httpError from '../utils/httpError.js';

const router = Router();

const sortOptions = {
  newest: { createdAt: -1, _id: -1 },
  priceLow: { pricePerHour: 1, _id: 1 },
  priceHigh: { pricePerHour: -1, _id: 1 },
};

router.get('/', async (req, res) => {
  const { search = '', sport, sort } = req.query;
  const limit = 6;
  const page = Math.max(1, parseInt(req.query.page) || 1);

  const filter = {};
  if (sport) filter.sport = String(sport);
  if (search) {
    const safeText = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(safeText, 'i');
    filter.$or = [{ name: pattern }, { location: pattern }];
  }

  const [turfs, total] = await Promise.all([
    Turf.find(filter)
      .sort(sortOptions[sort] || sortOptions.newest)
      .skip((page - 1) * limit)
      .limit(limit),
    Turf.countDocuments(filter),
  ]);
  res.json({ turfs, total, totalPages: Math.ceil(total / limit) });
});

router.get('/mine', verifyToken, verifyOwner, async (req, res) => {
  res.json(await Turf.find({ owner: req.user._id }).sort('-createdAt'));
});

router.get('/:id', async (req, res) => {
  const turf = await Turf.findById(req.params.id).populate('owner', 'name');
  if (!turf) throw httpError(404, 'Turf not found');
  res.json(turf);
});

router.get('/:id/booked-hours', async (req, res) => {
  const slot = { turf: req.params.id, date: String(req.query.date) };
  await releaseExpiredBookings(slot);
  const bookings = await Booking.find({ ...slot, status: { $ne: 'cancelled' } });
  res.json(bookings.map((booking) => booking.hour));
});

router.post('/', verifyToken, verifyOwner, validate(turfSchema), async (req, res) => {
  const turf = await Turf.create({ ...req.body, owner: req.user._id });
  res.status(201).json(turf);
});

router.put('/:id', verifyToken, verifyOwner, validate(turfSchema), async (req, res) => {
  const turf = await Turf.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, req.body, {
    returnDocument: 'after',
  });
  if (!turf) throw httpError(404, 'Turf not found in your list');
  res.json(turf);
});

router.delete('/:id', verifyToken, verifyOwner, async (req, res) => {
  const turf = await Turf.findOne({ _id: req.params.id, owner: req.user._id });
  if (!turf) throw httpError(404, 'Turf not found in your list');

  const hasOpenBooking = await Booking.exists({
    turf: turf._id,
    status: { $in: ['pending', 'paid', 'approved'] },
  });
  if (hasOpenBooking) throw httpError(400, 'This turf still has open bookings');

  await Review.deleteMany({ turf: turf._id });
  await turf.deleteOne();
  res.json({ message: 'Turf deleted' });
});

export default router;
