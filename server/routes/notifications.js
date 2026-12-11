import { Router } from 'express';
import { User } from '../models/User.js';
import { NotificationRead } from '../models/NotificationRead.js';
import { getScopedStateForUser, getNotificationsListForUser } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/read', requireAuth, async (req, res, next) => {
  try {
    const { notifId } = req.body || {};
    const user = await User.findOne({ email: req.auth.email }).lean();
    if (!user) return res.status(401).json({ error: 'User not found' });

    if (notifId) {
      await NotificationRead.findOneAndUpdate(
        { email: user.email },
        { $addToSet: { readIds: notifId } },
        { upsert: true }
      );
    }
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/read-all', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.auth.email }).lean();
    if (!user) return res.status(401).json({ error: 'User not found' });

    const allNotifs = await getNotificationsListForUser(user);
    await NotificationRead.findOneAndUpdate(
      { email: user.email },
      { $set: { readIds: allNotifs.map((n) => n.id) } },
      { upsert: true }
    );
    res.json({ state: await getScopedStateForUser(user) });
  } catch (err) {
    next(err);
  }
});

export default router;
