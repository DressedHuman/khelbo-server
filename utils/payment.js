import Booking from '../models/Booking.js';
import httpError from './httpError.js';

const gateway = process.env.SSLC_URL;
const store = {
  store_id: process.env.SSLC_STORE_ID,
  store_passwd: process.env.SSLC_STORE_PASSWORD,
};
const HOLD_TIME = 30 * 60 * 1000;

export async function startCheckout(booking, player) {
  const returnUrl = `${process.env.CLIENT_URL}/api/bookings/${booking._id}/payment-return`;

  const res = await fetch(`${gateway}/gwprocess/v4/api.php`, {
    method: 'POST',
    body: new URLSearchParams({
      ...store,
      tran_id: booking._id,
      total_amount: booking.price,
      currency: 'BDT',
      success_url: returnUrl,
      fail_url: returnUrl,
      cancel_url: returnUrl,
      product_name: `${booking.turfName} - ${booking.date}, ${booking.hour}:00`,
      product_category: 'Booking',
      product_profile: 'non-physical-goods',
      shipping_method: 'NO',
      cus_name: player.name,
      cus_email: player.email,
      // SSLCommerz needs these, but we do not collect them
      cus_phone: '01700000000',
      cus_add1: 'Dhaka',
      cus_city: 'Dhaka',
      cus_country: 'Bangladesh',
    }),
  });
  const session = await res.json();
  if (session.status !== 'SUCCESS') throw new Error(session.failedreason);

  booking.checkoutUrl = session.GatewayPageURL;
  booking.expiresAt = Date.now() + HOLD_TIME;
  await booking.save();
}

async function callPaymentApi(params) {
  const query = new URLSearchParams({ ...store, ...params, format: 'json' });
  const res = await fetch(`${gateway}/validator/api/merchantTransIDvalidationAPI.php?${query}`);
  return res.json();
}

async function refund(booking) {
  const result = await callPaymentApi({
    bank_tran_id: booking.transactionId,
    refund_trans_id: booking._id,
    refund_amount: booking.price,
    refund_remarks: 'Booking cancelled',
  });
  if (!['success', 'processing'].includes(result.status)) {
    console.error('Refund failed:', result.errorReason);
    throw httpError(502, 'Refund failed, please try again');
  }
  booking.paymentStatus = 'refunded';
}

// Ask SSLCommerz if the booking is paid. Never trust the browser for this.
export async function syncPayment(booking) {
  if (booking.paymentStatus !== 'unpaid') return booking;

  const { element = [] } = await callPaymentApi({ tran_id: booking._id });
  const payment = element.find(
    ({ status, amount }) =>
      ['VALID', 'VALIDATED'].includes(status) && Number(amount) === booking.price
  );
  if (!payment) return booking;

  const paidInfo = {
    paymentStatus: 'paid',
    transactionId: payment.bank_tran_id,
    paidAt: new Date(),
  };
  await Booking.updateOne({ _id: booking._id, status: 'pending' }, { ...paidInfo, status: 'paid' });

  const updated = await Booking.findById(booking._id);
  if (updated.paymentStatus === 'unpaid') {
    // The booking was cancelled before the money came in.
    updated.set(paidInfo);
    await refund(updated);
    await updated.save();
  }
  return updated;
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
  if (booking.paymentStatus === 'paid') await refund(booking);
}
