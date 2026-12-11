import mongoose from 'mongoose';

const submissionSchema = new mongoose.Schema(
  {
    assignmentId: { type: String, required: true },
    submissionLink: { type: String, default: '' },
    notes: { type: String, default: '' },
    status: { type: String, default: 'submitted' },
    submittedAt: { type: String, default: '' },
    grade: { type: Number },
    feedback: { type: String, default: '' },
    gradedAt: { type: String },
    gradedBy: { type: String },
  },
  { _id: false }
);

const enrollmentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    studentEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    courseId: { type: String, required: true, index: true },
    enrolledAt: { type: String, default: () => new Date().toISOString().split('T')[0] },
    completedMaterialIds: { type: [String], default: [] },
    moduleScores: { type: mongoose.Schema.Types.Mixed, default: {} },
    assignmentSubmissions: { type: [submissionSchema], default: [] },
    finalScore: { type: Number, default: null },
    finalPassed: { type: Boolean, default: false },
  },
  { versionKey: false, minimize: false }
);

enrollmentSchema.index({ studentEmail: 1, courseId: 1 }, { unique: true });

export const Enrollment = mongoose.model('Enrollment', enrollmentSchema);
