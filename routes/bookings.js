import { Router } from 'express';
import Turf from '../models/Turf.js';
import Booking from '../models/Booking.js';
import validate from '../middleware/validate.js';
import { verifyToken, verifyPlayer, verifyOwner, verifyAdmin } from '../middleware/auth.js';
import { bookingSchema } from '../utils/schemas.js';
import {
  startCheckout,
  syncPayment,
  releaseExpiredBookings,
  cancelPayment,
} from '../utils/payment.js';
import httpError from '../utils/httpError.js';

const router = Router();

// SSLCommerz sends the player back here with a POST request.
router.post('/:id/payment-return', (req, res) => {
  res.redirect(303, `${process.env.CLIENT_URL}/payment/result?bookingId=${req.params.id}`);
});

router.use(verifyToken);

// Slots are always in Bangladesh time.
const slotTime = (date, hour) => new Date(`${date}T${String(hour).padStart(2, '0')}:00:00+06:00`);

async function findOwnBooking(req) {
  const { _id, role } = req.user;
  if (role === 'admin') throw httpError(403, 'Admins cannot change bookings');

  // role is "player" or "owner", the same names used in the Booking model
  const booking = await Booking.findOne({ _id: req.params.id, [role]: _id });
  if (!booking) throw httpError(404, 'Booking not found');
  return booking;
}

router.get('/', async (req, res) => {
  const { _id, role } = req.user;
  const filter = role === 'admin' ? {} : { [role]: _id };

  await releaseExpiredBookings(filter);
  res.json(await Booking.find(filter).sort('-createdAt').populate('player', 'name email'));
});

router.get('/payments', verifyAdmin, async (req, res) => {
  const payments = await Booking.find({ paymentStatus: { $ne: 'unpaid' } })
    .sort('-paidAt')
    .populate('player', 'name email');
  res.json(payments);
});

router.post('/', verifyPlayer, validate(bookingSchema), async (req, res) => {
  const { turfId, date, hour } = req.body;

  const turf = await Turf.findById(turfId);
  if (!turf) throw httpError(404, 'Turf not found');
  if (hour < turf.openHour || hour >= turf.closeHour) throw httpError(400, 'The turf is closed then');
  if (slotTime(date, hour) <= new Date()) throw httpError(400, 'This time has already passed');

  await releaseExpiredBookings({ turf: turf._id, date, hour });

  const booking = await Booking.create({
    turf: turf._id,
    turfName: turf.name,
    player: req.user._id,
    owner: turf.owner,
    date,
    hour,
    price: turf.pricePerHour,
  }).catch((err) => {
    throw err.code === 11000 ? httpError(409, 'This slot is already booked') : err;
  });

  try {
    await startCheckout(booking, req.user);
  } catch (err) {
    await booking.deleteOne();
    throw err;
  }
  res.status(201).json(booking);
});

router.patch('/:id/verify-payment', verifyPlayer, async (req, res) => {
  const booking = await syncPayment(await findOwnBooking(req));
  if (booking.paymentStatus === 'refunded') {
    throw httpError(409, 'The slot was released before you paid. Your money is refunded.');
  }
  if (booking.paymentStatus !== 'paid') throw httpError(402, 'Payment is not complete');
  res.json(booking);
});

router.patch('/:id/approve', verifyOwner, async (req, res) => {
  const booking = await Booking.findOneAndUpdate(
    { _id: req.params.id, owner: req.user._id, status: 'paid' },
    { status: 'approved' },
    { returnDocument: 'after' }
  );
  if (!booking) throw httpError(400, 'Only a paid booking can be approved');
  res.json(booking);
});

router.patch('/:id/complete', verifyOwner, async (req, res) => {
  const booking = await findOwnBooking(req);
  if (booking.status !== 'approved') throw httpError(400, 'Only an approved booking can be completed');
  if (slotTime(booking.date, booking.hour) > new Date()) {
    throw httpError(400, 'The match has not started yet');
  }
  booking.status = 'completed';
  res.json(await booking.save());
});

router.patch('/:id/cancel', async (req, res) => {
  const booking = await syncPayment(await findOwnBooking(req));
  const allowed = { player: ['pending', 'paid'], owner: ['paid', 'approved'] };

  if (!allowed[req.user.role].includes(booking.status)) {
    throw httpError(400, `You cannot cancel this booking (${booking.status})`);
  }
  if (slotTime(booking.date, booking.hour) <= new Date()) {
    throw httpError(400, 'This time has already passed');
  }
  await cancelPayment(booking);
  booking.status = 'cancelled';
  res.json(await booking.save());
});

export default router;
