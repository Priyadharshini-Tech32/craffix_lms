import mongoose from 'mongoose';

const certificateRequestSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    studentEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    studentName: { type: String, default: '' },
    courseId: { type: String, required: true, index: true },
    courseTitle: { type: String, default: '' },
    score: { type: Number, default: 0 },
    quizScore: { type: Number },
    passMark: { type: Number, default: 50 },
    status: { type: String, enum: ['pending_mentor', 'pending_admin', 'issued'], default: 'issued' },
    requestedAt: { type: String, default: '' },
    issuedAt: { type: String, default: '' },
    mentorApprovedAt: { type: String, default: '' },
    adminApprovedAt: { type: String, default: '' },
    certId: { type: String, default: '' },
  },
  { versionKey: false }
);

export const CertificateRequest = mongoose.model('CertificateRequest', certificateRequestSchema);
