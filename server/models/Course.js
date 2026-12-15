import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    q: { type: String, default: '' },
    options: { type: [String], default: [] },
    answer: { type: Number, default: 0 },
  },
  { _id: false }
);

const assessmentSchema = new mongoose.Schema(
  {
    passMark: { type: Number, default: 50 },
    questions: { type: [questionSchema], default: [] },
  },
  { _id: false }
);

const materialSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    moduleNumber: { type: Number, default: 1 },
    title: { type: String, default: '' },
    type: { type: String, default: 'type_content' },
    content: { type: String, default: '' },
    typedContent: { type: String, default: '' },
    link: { type: String, default: '' },
    pdfLink: { type: String, default: '' },
    pdfData: { type: String, default: '' },
    pdfName: { type: String, default: '' },
    pdfSize: { type: String, default: '' },
    assessment: { type: assessmentSchema, default: () => ({ passMark: 50, questions: [] }) },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    createdAt: { type: String },
  },
  { _id: false }
);

const assignmentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, default: '' },
    instructions: { type: String, default: '' },
    dueDate: { type: String, default: '' },
    maxPoints: { type: Number, default: 100 },
  },
  { _id: false }
);

const discussionReplySchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    authorEmail: { type: String, required: true },
    authorName: { type: String, default: '' },
    authorRole: { type: String, default: 'student' },
    content: { type: String, default: '' },
    createdAt: { type: String, default: '' },
    updatedAt: { type: String, default: null },
  },
  { _id: false }
);

const discussionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    authorEmail: { type: String, required: true },
    authorName: { type: String, default: '' },
    authorRole: { type: String, default: 'student' },
    content: { type: String, default: '' },
    createdAt: { type: String, default: '' },
    updatedAt: { type: String, default: null },
    replies: { type: [discussionReplySchema], default: [] },
  },
  { _id: false }
);

const courseSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, default: '' },
    description: { type: String, required: true },
    mentorId: { type: String, required: true, index: true },
    mentorName: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    createdAt: { type: String, default: () => new Date().toISOString().split('T')[0] },
    materials: { type: [materialSchema], default: [] },
    assignments: { type: [assignmentSchema], default: [] },
    discussions: { type: [discussionSchema], default: [] },
    assessment: { type: assessmentSchema, default: () => ({ passMark: 50, questions: [] }) },
  },
  { versionKey: false }
);

export const Course = mongoose.model('Course', courseSchema);
