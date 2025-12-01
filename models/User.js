// models/User.js
const mongoose = require('mongoose');
const { Schema } = mongoose;

const UserSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  role: { type: String, default: 'Student' },
  // Add this line:
  blocked: { type: Boolean, default: false },

  // ... other fields you already have
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);
