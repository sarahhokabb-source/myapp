const mongoose = require('mongoose');
const { Schema } = mongoose;

const ReservationSchema = new Schema({
  court: { type: Schema.Types.ObjectId, ref: 'Court', required: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  start: { type: Date, required: true },
  end: { type: Date, required: true },
  status: { type: String, default: 'active' } // active or cancelled
}, { timestamps: true });

module.exports = mongoose.model('Reservation', ReservationSchema);
