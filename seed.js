// Clears the database and adds demo data.
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from './models/User.js';
import Turf from './models/Turf.js';
import Booking from './models/Booking.js';
import Review from './models/Review.js';

const photo = (id) => `https://images.unsplash.com/photo-${id}?w=1000&q=70`;
const daysAgo = (days) => {
  const time = Date.now() - days * 24 * 60 * 60 * 1000;
  return new Date(time).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
};

const turfs = [
  ['Floodlight Arena', 'Football', 'Mirpur 10, Dhaka', 2200, 6, 24, '1431324155629-1a6deb1dec8d'],
  ['Chalkline Football Ground', 'Football', 'Uttara Sector 7, Dhaka', 1800, 6, 23, '1459865264687-595d652de67e'],
  ['Corner Kick Turf', 'Football', 'Bashundhara R/A, Dhaka', 2500, 8, 24, '1529900748604-07564a03e7a6'],
  ['Red Ball Cricket Nets', 'Cricket', 'Khulshi, Chattogram', 1200, 7, 21, '1531415074968-036ba1b575da'],
  ['Evening Overs Oval', 'Cricket', 'Purbachal, Dhaka', 3000, 6, 22, '1540747913346-19e32dc3e97e'],
  ['Five-a-Side Yard', 'Football', 'Zindabazar, Sylhet', 1500, 6, 23, '1551958219-acbc608c6377'],
  ['First Touch Field', 'Football', 'Shaheb Bazar, Rajshahi', 1300, 6, 22, '1574629810360-7efbbe195018'],
  ['Smash Court Indoor', 'Badminton', 'Dhanmondi 27, Dhaka', 700, 9, 23, '1626224583764-f87db24ac4ea'],
];

await mongoose.connect(process.env.MONGODB_URI);
await Promise.all([User, Turf, Booking, Review].map((model) => model.deleteMany()));

const password = await bcrypt.hash('Khelbo123', 10);
const [player, owner] = await User.create([
  { name: 'Demo Player', email: 'player@khelbo.com', password, role: 'player' },
  { name: 'Demo Owner', email: 'owner@khelbo.com', password, role: 'owner' },
  { name: 'Demo Admin', email: 'admin@khelbo.com', password, role: 'admin' },
]);

const savedTurfs = await Turf.create(
  turfs.map(([name, sport, location, pricePerHour, openHour, closeHour, photoId]) => ({
    owner: owner._id,
    name,
    sport,
    location,
    pricePerHour,
    openHour,
    closeHour,
    image: photo(photoId),
    description: `${name} is a ${sport.toLowerCase()} venue in ${location}. Changing room, drinking water and parking are available.`,
  }))
);

const pastBooking = (turf, days, hour, status) => ({
  turf: turf._id,
  turfName: turf.name,
  player: player._id,
  owner: owner._id,
  date: daysAgo(days),
  hour,
  price: turf.pricePerHour,
  status,
  paymentStatus: 'paid',
  transactionId: `demo_${days}_${hour}`,
  paidAt: new Date(`${daysAgo(days + 1)}T12:00:00+06:00`),
});

await Booking.create([
  pastBooking(savedTurfs[0], 9, 19, 'completed'),
  pastBooking(savedTurfs[3], 5, 16, 'completed'),
  pastBooking(savedTurfs[1], 1, 20, 'approved'),
]);

await Review.create({
  turf: savedTurfs[0]._id,
  player: player._id,
  rating: 5,
  comment: 'Bright lights and good grass. We played a full hour with no delay.',
});

console.log('Demo data added');
await mongoose.disconnect();
