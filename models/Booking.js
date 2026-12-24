import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const bookingSchema = new mongoose.Schema(
  {
    turf: { type: ObjectId, ref: 'Turf', required: true },
    turfName: { type: String, required: true },
    player: { type: ObjectId, ref: 'User', required: true },
    owner: { type: ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    hour: { type: Number, required: true },
    price: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'paid', 'approved', 'completed', 'cancelled'],
      default: 'pending',
    },
    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded'], default: 'unpaid' },
    checkoutId: String,
    checkoutUrl: String,
    transactionId: String,
    paidAt: Date,
    expiresAt: Date,
  },
  { timestamps: true }
);

// No double booking: one live booking per turf, date and hour.
bookingSchema.index(
  { turf: 1, date: 1, hour: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'paid', 'approved', 'completed'] } },
  }
);

export default mongoose.model('Booking', bookingSchema);
