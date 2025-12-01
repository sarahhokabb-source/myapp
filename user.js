const mongoose = require('mongoose');
const { Schema } = mongoose;

const NotificationSchema = new Schema({
  type: String,
  message: String,
  date: { type: Date, default: Date.now },
  read: { type: Boolean, default: false }
}, { _id: false });

const UserSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  role: { type: String, default: 'Student' }, // Student, Professor, Admin, etc.
  blocked: { type: Boolean, default: false },
  notifications: { type: [NotificationSchema], default: [] }
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);
