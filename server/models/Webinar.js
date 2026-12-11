import mongoose from 'mongoose';

const registrationSchema = new mongoose.Schema(
  {
    email: { type: String, lowercase: true, trim: true },
    studentEmail: { type: String, lowercase: true, trim: true },
    name: { type: String, default: '' },
    studentName: { type: String, default: '' },
    type: { type: String, default: 'free' },
    fee: { type: Number, default: 0 },
    bookedAt: { type: String, default: '' },
    registeredAt: { type: String, default: '' },
    status: { type: String, default: 'confirmed' },
    receiptName: { type: String, default: '' },
    receiptSize: { type: String, default: '' },
    receiptData: { type: String, default: '' },
    paymentScreenshot: { type: String, default: '' },
    utr: { type: String, default: '' },
    approvedBy: { type: String, default: '' },
    approvedAt: { type: String, default: '' },
    rejectionReason: { type: String, default: '' },
    rejectedBy: { type: String, default: '' },
    rejectedAt: { type: String, default: '' },
  },
  { _id: false }
);

const webinarSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    speaker: { type: String, default: '' },
    mentorEmail: { type: String, lowercase: true, trim: true, index: true },
    date: { type: String, default: '' },
    duration: { type: String, default: '60 mins' },
    link: { type: String, default: '' },
    type: { type: String, enum: ['free', 'paid'], default: 'free' },
    fee: { type: Number, default: 0 },
    upiId: { type: String, default: '' },
    upiQr: { type: String, default: '' },
    seatLimit: { type: Number, default: 30 },
    registeredUsers: { type: [String], default: [] },
    registrations: { type: [registrationSchema], default: [] },
  },
  { versionKey: false }
);

export const Webinar = mongoose.model('Webinar', webinarSchema);
