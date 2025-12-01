const mongoose = require('mongoose');
const { Schema } = mongoose;

const CommentSchema = new Schema({
  author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  event: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
  content: { type: String, required: true },
  deleted: { type: Boolean, default: false },
  deletedReason: String,
  deletedAt: Date
}, { timestamps: true });

module.exports = mongoose.model('Comment', CommentSchema);
