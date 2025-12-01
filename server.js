// server.js - full sprint2 endpoints (comments, users, workshops, events, courts, reservations)
// Save this file as myapp/server.js (replace the minimal file)

require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const nodemailer = require('nodemailer');

const app = express();
// server.js (add near other routes)
const User = require('./models/User'); // add this at the top if not present

// Route to block/unblock a user
// PUT /admin/block/:userId
// Body: { "block": true } to block, { "block": false } to unblock
app.put('/admin/block/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { block } = req.body; // boolean

    if (typeof block !== 'boolean') {
      return res.status(400).json({ success: false, message: 'block must be boolean' });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: { blocked: block } },
      { new: true, runValidators: true, projection: '-__v' }
    );

    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    return res.json({ success: true, user });
  } catch (err) {
    console.error('Error blocking/unblocking user', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

require('./models/User');
require('./models/Event');
require('./models/Workshop');
require('./models/Court');
require('./models/Reservation');

app.use(cors());
app.use(express.json());

// --- Models ---
// these must exist in ./models (you said you created them)
const User = require('./models/User');
const Event = require('./models/Event');
const Workshop = require('./models/Workshop');
const Comment = require('./models/Comment');
const Court = require('./models/Court');
const Reservation = require('./models/Reservation');

// --- MongoDB connection ---
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/myapp';
mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(()=> console.log('Mongo connected'))
  .catch(err => console.error('Mongo connection error', err));

// --- Email (optional) ---
let transporter = null;
if (process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: parseInt(process.env.EMAIL_PORT || '587', 10),
    secure: false,
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
  });
} else {
  console.log('Email not configured: skipping email sends');
}
async function sendEmail(to, subject, text, html) {
  if (!transporter) return;
  await transporter.sendMail({ from: process.env.EMAIL_FROM || process.env.EMAIL_USER, to, subject, text, html });
}

// --- Health ---
app.get('/', (req, res) => res.json({ ok: true }));

// ---------------- Quick test creation endpoints ----------------
// Create test user
app.post('/test/users', async (req, res) => {
  try {
    const { name, email, role } = req.body;
    if (!name || !email) return res.status(400).json({ error: 'name and email required' });
    const user = new User({ name, email, role });
    await user.save();
    res.json({ success: true, user });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Server error' });
  }
});

// Create test event
app.post('/test/events', async (req, res) => {
  try {
    const { title, description, date, location, attendees } = req.body;
    if (!title || !date) return res.status(400).json({ error: 'title and date required' });
    const ev = new Event({ title, description, date, location, attendees: attendees || [], comments: [] });
    await ev.save();
    res.json({ success: true, event: ev });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Server error' });
  }
});

// Create workshop
app.post('/test/workshops', async (req, res) => {
  try {
    const { title, creator, capacity } = req.body;
    if (!title || !creator) return res.status(400).json({ error: 'title and creator required' });
    const w = new Workshop({ title, creator, capacity: capacity || 10, participants: [], status: 'pending' });
    await w.save();
    res.json({ success: true, workshop: w });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Server error' });
  }
});

// Create court
app.post('/test/courts', async (req, res) => {
  try {
    const { name, sportType, location } = req.body;
    if (!name) return res.status(400).json({ error: 'name required' });
    const c = new Court({ name, sportType, location });
    await c.save();
    res.json({ success: true, court: c });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Server error' });
  }
});

// ------------------- Pink Task Routes -------------------

// Task 4: comment on event I attended
app.post('/events/:eventId/comments', async (req, res) => {
  try {
    const { eventId } = req.params;
    const { authorId, content, forceCommentIfNotAttended } = req.body;
    if (!authorId || !content) return res.status(400).json({ error: 'authorId and content required' });

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ error: 'Event not found' });

    const attended = Array.isArray(event.attendees) && event.attendees.some(a => a.toString() === authorId);
    if (!attended && !forceCommentIfNotAttended) {
      return res.status(403).json({ error: 'User did not attend this event (comment blocked)' });
    }

    const comment = new Comment({ author: authorId, event: eventId, content });
    await comment.save();

    event.comments = event.comments || [];
    event.comments.push(comment._id);
    await event.save();

    const populated = await Comment.findById(comment._id).populate('author', 'name email');
    res.json({ success: true, comment: populated });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Server error' });
  }
});

// Task 19 + admin delete comments: delete and notify author
app.delete('/comments/:commentId', async (req, res) => {
  try {
    const { commentId } = req.params;
    const { adminId, reason } = req.body;

    const comment = await Comment.findById(commentId).populate('author');
    if (!comment) return res.status(404).json({ error: 'Comment not found' });

    comment.deleted = true;
    comment.deletedAt = new Date();
    comment.deletedReason = reason || 'Removed by admin';
    await comment.save();

    if (comment.event) await Event.findByIdAndUpdate(comment.event, { $pull: { comments: comment._id } });

    const author = await User.findById(comment.author._id);
    if (author) {
      author.notifications = author.notifications || [];
      author.notifications.push({
        type: 'comment_deleted',
        message: `Your comment was removed. Reason: ${comment.deletedReason}`,
        date: new Date()
      });
      await author.save();

      if (author.email) {
        try {
          await sendEmail(author.email, 'Comment Removed', `Your comment was removed: ${comment.deletedReason}`, `<p>${comment.content}</p>`);
        } catch (e) { console.error('sendEmail failed', e); }
      }
    }

    res.json({ success: true, comment });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Server error' });
  }
});

// Task 18: block/unblock user
app.put('/users/:userId/block', async (req, res) => {
  try {
    const { userId } = req.params;
    const { blocked, reason } = req.body;
    if (typeof blocked !== 'boolean') return res.status(400).json({ error: 'blocked boolean required' });

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    user.blocked = blocked;
    user.notifications = user.notifications || [];
    user.notifications.push({
      type: 'account',
      message: blocked ? `Your account has been blocked. ${reason || ''}` : 'Your account has been unblocked.',
      date: new Date()
    });
    await user.save();

    if (user.email) {
      try {
        await sendEmail(user.email, blocked ? 'Account Blocked' : 'Account Unblocked', blocked ? `Your account has been blocked. ${reason || ''}` : 'Your account has been unblocked.');
      } catch (e) { console.error('sendEmail failed', e); }
    }

    res.json({ success: true, user });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Server error' });
  }
});

// Task 38: view workshop participants + remaining
app.get('/workshops/:workshopId/participants', async (req, res) => {
  try {
    const { workshopId } = req.params;
    const workshop = await Workshop.findById(workshopId).populate('participants', 'name email').populate('creator', 'name email');
    if (!workshop) return res.status(404).json({ error: 'Workshop not found' });

    const participants = workshop.participants || [];
    const capacity = workshop.capacity || 0;
    const remaining = Math.max(0, capacity - participants.length);

    res.json({ success: true, participants, remaining, capacity });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Server error' });
  }
});

// Task 43: notify creator when workshop accepted/rejected
app.patch('/workshops/:workshopId/status', async (req, res) => {
  try {
    const { workshopId } = req.params;
    const { status, adminMessage } = req.body;
    if (!['accepted','rejected','pending'].includes(status)) return res.status(400).json({ error: 'Invalid status' });

    const workshop = await Workshop.findById(workshopId).populate('creator');
    if (!workshop) return res.status(404).json({ error: 'Workshop not found' });

    workshop.status = status;
    await workshop.save();

    const creator = await User.findById(workshop.creator._id);
    if (creator) {
      creator.notifications = creator.notifications || [];
      creator.notifications.push({
        type: 'workshop_status',
        message: `Your workshop "${workshop.title}" was ${status}. ${adminMessage || ''}`,
        date: new Date()
      });
      await creator.save();

      if (creator.email) {
        try {
          await sendEmail(creator.email, `Workshop ${status}`, `Your workshop "${workshop.title}" was ${status}. ${adminMessage || ''}`);
        } catch (e) { console.error('sendEmail failed', e); }
      }
    }

    res.json({ success: true, workshop });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Server error' });
  }
});

// Task 44: archive past events
app.post('/events/archive', async (req, res) => {
  try {
    const now = new Date();
    const result = await Event.updateMany({ date: { $lt: now }, archived: { $ne: true } }, { $set: { archived: true } });
    res.json({ success: true, matched: result.matchedCount || result.n || 0, modified: result.modifiedCount || result.nModified || 0 });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Server error' });
  }
});

// Task 79: reserve court (check overlap)
app.post('/courts/:courtId/reservations', async (req, res) => {
  try {
    const { courtId } = req.params;
    const { userId, date, startTime, endTime } = req.body;
    if (!userId || !date || !startTime || !endTime) return res.status(400).json({ error: 'userId, date, startTime, endTime required' });

    const court = await Court.findById(courtId);
    if (!court) return res.status(404).json({ error: 'Court not found' });

    const start = new Date(`${date}T${startTime}:00`);
    const end = new Date(`${date}T${endTime}:00`);
    if (start >= end) return res.status(400).json({ error: 'startTime must be before endTime' });

    const overlap = await Reservation.findOne({
      court: courtId,
      status: { $ne: 'cancelled' },
      $or: [
        { start: { $lt: end, $gte: start } },
        { end: { $gt: start, $lte: end } },
        { start: { $lte: start }, end: { $gte: end } }
      ]
    });

    if (overlap) return res.status(409).json({ error: 'Time slot not available', overlap });

    const reservation = new Reservation({ court: courtId, user: userId, start, end, status: 'active' });
    await reservation.save();

    res.json({ success: true, reservation });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Server error' });
  }
});

// Useful GETs
app.get('/users', async (req, res) => {
  const users = await User.find().limit(200);
  res.json(users);
});
app.get('/events', async (req, res) => {
  const events = await Event.find().limit(200).populate('attendees', 'name email');
  res.json(events);
});
app.get('/workshops', async (req, res) => {
  const workshops = await Workshop.find().limit(200);
  res.json(workshops);
});
app.get('/courts', async (req, res) => {
  const courts = await Court.find().limit(200);
  res.json(courts);
});
app.get('/reservations', async (req, res) => {
  const reservations = await Reservation.find().limit(200).populate('user', 'name email').populate('court', 'name');
  res.json(reservations);
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
