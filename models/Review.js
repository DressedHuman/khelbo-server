import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const reviewSchema = new mongoose.Schema(
  {
    turf: { type: ObjectId, ref: 'Turf', required: true },
    player: { type: ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true },
    comment: { type: String, required: true },
  },
  { timestamps: true }
);

reviewSchema.index({ turf: 1, player: 1 }, { unique: true });

export default mongoose.model('Review', reviewSchema);
