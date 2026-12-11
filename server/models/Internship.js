import mongoose from 'mongoose';

const applicantSchema = new mongoose.Schema(
  {
    name: { type: String, default: '' },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '' },
    college: { type: String, default: '' },
    degree: { type: String, default: '' },
    linkedin: { type: String, default: '' },
    hackerrank: { type: String, default: '' },
    leetcode: { type: String, default: '' },
    portfolio: { type: String, default: '' },
    coverNote: { type: String, default: '' },
    resumeName: { type: String, default: '' },
    resumeSize: { type: String, default: '' },
    resumeData: { type: String, default: '' },
    status: { type: String, default: 'Under Review' },
    appliedAt: { type: String, default: '' },
    rejectionReason: { type: String, default: '' },
    rejectedAt: { type: String, default: '' },
    interviewDate: { type: String, default: '' },
    interviewTime: { type: String, default: '' },
    interviewLink: { type: String, default: '' },
    interviewNotes: { type: String, default: '' },
    interviewScheduledAt: { type: String, default: '' },
  },
  { _id: false }
);

const internshipSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    vacancies: { type: Number, default: 1 },
    mode: { type: String, default: 'Remote' },
    location: { type: String, default: 'Remote' },
    stipendType: { type: String, default: 'Stipend' },
    stipendAmount: { type: String, default: '' },
    type: { type: String, default: '' },
    deadline: { type: String, default: '' },
    requirements: { type: String, default: '' },
    description: { type: String, default: '' },
    applicants: { type: [applicantSchema], default: [] },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  { versionKey: false }
);

export const Internship = mongoose.model('Internship', internshipSchema);
