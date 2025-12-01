const mongoose = require('mongoose');
const { Schema } = mongoose;

const CourtSchema = new Schema({
  name: { type: String, required: true },
  sportType: String,
  location: String
}, { timestamps: true });

module.exports = mongoose.model('Court', CourtSchema);
