const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  questionNumber: { type: Number },
  questionText: { type: String, required: true },
  options: [{ type: String }], // 4 options for MCQ
  correctOptionIndex: { type: Number, min: 0, max: 3 }, // 0=A, 1=B, 2=C, 3=D
  explanation: { type: String, default: '' },
  subject: { type: String, default: 'General' },
  marks: { type: Number, default: 10 }, // Used for Mains questions (e.g. 10 or 15)
  wordLimit: { type: Number, default: 150 }, // Used for Mains questions (e.g. 150 or 250)
}, { _id: true });

const civilServicePaperSchema = new mongoose.Schema({
  exam: {
    type: String,
    required: true,
    default: 'UPSC',
    index: true,
  },
  stage: {
    type: String,
    enum: ['PRELIMS', 'MAINS', 'INTERVIEW', 'TIER_1', 'TIER_2'],
    required: true,
    index: true,
  },
  category: {
    type: String,
    enum: ['SYLLABUS', 'PYQ', 'GUESS_PAPER', 'PREPARATION', 'SUBJECT_WISE', 'MAINS_QUESTION'],
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: true,
    trim: true,
  },
  year: {
    type: Number,
    index: true,
  },
  examDate: {
    type: String,
    default: '',
  },
  shift: {
    type: String,
    default: '',
  },
  subject: {
    type: String,
    trim: true,
    default: 'General Studies',
  },
  description: {
    type: String,
    default: '',
  },
  // Stored in DB so it works reliably on ephemeral hosting (e.g. Render)
  pdfData: {
    type: Buffer,
    select: false,
  },
  pdfUrl: {
    type: String,
    default: '',
  },
  pdfFileName: {
    type: String,
    default: '',
  },
  pdfMimeType: {
    type: String,
    default: 'application/pdf',
  },
  hasPdf: {
    type: Boolean,
    default: false,
  },
  durationMinutes: {
    type: Number,
    default: 120,
  },
  positiveMarks: {
    type: Number,
    default: 2,
  },
  negativeMarks: {
    type: Number,
    default: 0.66,
  },
  questions: [questionSchema],
  active: {
    type: Boolean,
    default: true,
    index: true,
  },
}, { timestamps: true });

module.exports = mongoose.model('CivilServicePaper', civilServicePaperSchema);
