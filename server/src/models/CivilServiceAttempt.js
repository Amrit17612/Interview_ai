const mongoose = require('mongoose');

const civilServiceAttemptSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  paper: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'CivilServicePaper',
    required: true,
    index: true,
  },
  exam: {
    type: String,
    default: 'UPSC',
  },
  stage: {
    type: String,
    enum: ['PRELIMS', 'MAINS', 'TIER_1', 'TIER_2'],
    required: true,
  },
  // Prelims fields
  answers: [{
    questionIndex: Number,
    selectedOptionIndex: { type: Number, default: null },
    markedForReview: { type: Boolean, default: false },
  }],
  totalQuestions: { type: Number, default: 0 },
  correctCount: { type: Number, default: 0 },
  wrongCount: { type: Number, default: 0 },
  unattemptedCount: { type: Number, default: 0 },
  score: { type: Number, default: 0 },
  maxScore: { type: Number, default: 0 },
  accuracy: { type: Number, default: 0 },
  timeTakenSeconds: { type: Number, default: 0 },

  // Mains fields
  questionIndex: { type: Number },
  questionText: { type: String },
  answerText: { type: String },
  wordCount: { type: Number, default: 0 },
  aiEvaluation: {
    score: Number,
    maxMarks: Number,
    structureFeedback: String,
    contentFeedback: String,
    improvementTips: [String],
    overallRemarks: String,
  },
}, { timestamps: true });

module.exports = mongoose.model('CivilServiceAttempt', civilServiceAttemptSchema);
