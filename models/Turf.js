import mongoose from 'mongoose';

const turfSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    sport: { type: String, required: true },
    location: { type: String, required: true },
    image: { type: String, required: true },
    description: { type: String, required: true },
    pricePerHour: { type: Number, required: true },
    openHour: { type: Number, required: true },
    closeHour: { type: Number, required: true },
  },
  { timestamps: true }
);

export default mongoose.model('Turf', turfSchema);
