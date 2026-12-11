import mongoose from 'mongoose';

const notificationReadSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    readIds: { type: [String], default: [] },
  },
  { versionKey: false }
);

export const NotificationRead = mongoose.model('NotificationRead', notificationReadSchema);
