import Stripe from 'stripe';
import Booking from '../models/Booking.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const minutesFromNow = (minutes) => Date.now() + minutes * 60 * 1000;

export async function startCheckout(booking) {
  const clientUrl = process.env.CLIENT_URL;
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'bdt',
          unit_amount: Math.round(booking.price * 100),
          product_data: { name: `${booking.turfName} - ${booking.date}, ${booking.hour}:00` },
        },
      },
    ],
    success_url: `${clientUrl}/payment/success?bookingId=${booking._id}`,
    cancel_url: `${clientUrl}/dashboard/bookings`,
    expires_at: Math.floor(minutesFromNow(31) / 1000), // Stripe needs at least 30 minutes
  });

  booking.checkoutId = session.id;
  booking.checkoutUrl = session.url;
  booking.expiresAt = minutesFromNow(32); // a little after the Stripe page closes
  await booking.save();
}

// Ask Stripe if the booking is paid. Never trust the browser for this.
export async function syncPayment(booking) {
  if (booking.status !== 'pending') return booking;

  const session = await stripe.checkout.sessions.retrieve(booking.checkoutId);
  if (session.payment_status !== 'paid') return booking;

  await Booking.updateOne(
    { _id: booking._id, status: 'pending' },
    {
      status: 'paid',
      paymentStatus: 'paid',
      transactionId: session.payment_intent,
      paidAt: new Date(),
    }
  );
  return Booking.findById(booking._id);
}

export async function releaseExpiredBookings(filter) {
  const expired = await Booking.find({
    ...filter,
    status: 'pending',
    expiresAt: { $lt: new Date() },
  });

  for (const booking of expired) {
    const synced = await syncPayment(booking);
    if (synced.status === 'pending') {
      await Booking.updateOne({ _id: booking._id, status: 'pending' }, { status: 'cancelled' });
    }
  }
}

export async function cancelPayment(booking) {
  if (booking.paymentStatus === 'paid') {
    await stripe.refunds.create(
      { payment_intent: booking.transactionId },
      { idempotencyKey: `refund-${booking._id}` }
    );
    booking.paymentStatus = 'refunded';
  } else {
    await stripe.checkout.sessions.expire(booking.checkoutId);
  }
}
