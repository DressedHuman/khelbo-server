import { Router } from 'express';
import User from '../models/User.js';
import Turf from '../models/Turf.js';
import Booking from '../models/Booking.js';
import { verifyToken } from '../middleware/auth.js';

const router = Router();

router.get('/', verifyToken, async (req, res) => {
  const { _id, role } = req.user;
  const filter = role === 'admin' ? {} : { [role]: _id };

  const bookings = await Booking.find(filter);
  const paid = bookings.filter((booking) => booking.paymentStatus === 'paid');
  const money = paid.reduce((sum, booking) => sum + booking.price, 0);

  const statuses = ['pending', 'paid', 'approved', 'completed', 'cancelled'];
  const byStatus = statuses.map((status) => ({
    status,
    count: bookings.filter((booking) => booking.status === status).length,
  }));

  const cards = [
    { label: 'Bookings', value: bookings.length },
    { label: role === 'player' ? 'Spent (৳)' : 'Revenue (৳)', value: money },
  ];
  if (role === 'owner') {
    cards.push({ label: 'My turfs', value: await Turf.countDocuments({ owner: _id }) });
  }
  if (role === 'admin') {
    cards.push({ label: 'Turfs', value: await Turf.countDocuments() });
    cards.push({ label: 'Users', value: await User.countDocuments() });
  }

  res.json({ cards, byStatus });
});

export default router;
