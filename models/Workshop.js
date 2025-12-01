const mongoose = require('mongoose');
const { Schema } = mongoose;

const WorkshopSchema = new Schema({
  title: { type: String, required: true },
  creator: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  participants: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  capacity: { type: Number, default: 10 },
  status: { type: String, default: 'pending' } // pending, accepted, rejected
}, { timestamps: true });

module.exports = mongoose.model('Workshop', WorkshopSchema);
