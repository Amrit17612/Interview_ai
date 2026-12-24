const CivilServicePaper = require('../models/CivilServicePaper');
const CivilServiceAttempt = require('../models/CivilServiceAttempt');
const { GoogleGenAI } = require('@google/genai');

// GET /api/civil-services/papers?exam=UPSC&stage=PRELIMS&category=PYQ
exports.getPapers = async (req, res) => {
  try {
    const { exam = 'UPSC', stage, category } = req.query;
    const filter = { exam, active: true };
    if (stage) filter.stage = stage;
    if (category) filter.category = category;

    const papers = await CivilServicePaper.find(filter)
      .select('-pdfData -questions.correctOptionIndex -questions.explanation')
      .sort({ year: -1, createdAt: -1 })
      .lean();

    const formatted = papers.map((p) => ({
      ...p,
      questionCount: Array.isArray(p.questions) ? p.questions.length : 0,
      questions: p.stage === 'MAINS' ? p.questions : undefined,
    }));

    res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    console.error('Error in getPapers:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch papers' });
  }
};

// GET /api/civil-services/papers/:id
exports.getPaperById = async (req, res) => {
  try {
    const paper = await CivilServicePaper.findOne({ _id: req.params.id, active: true })
      .select('-pdfData -questions.correctOptionIndex -questions.explanation')
      .lean();

    if (!paper) {
      return res.status(404).json({ success: false, message: 'Paper not found' });
    }

    res.status(200).json({ success: true, data: paper });
  } catch (error) {
    console.error('Error in getPaperById:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch paper' });
  }
};

// GET /api/civil-services/papers/:id/pdf
exports.getPaperPdf = async (req, res) => {
  try {
    const paper = await CivilServicePaper.findOne({ _id: req.params.id, active: true })
      .select('+pdfData pdfFileName pdfMimeType hasPdf');

    if (!paper || !paper.hasPdf || !paper.pdfData) {
      return res.status(404).json({ success: false, message: 'PDF not found for this paper' });
    }

    const isDownload = req.query.download === 'true';
    const fileName = paper.pdfFileName || 'document.pdf';

    res.setHeader('Content-Type', paper.pdfMimeType || 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="${fileName}"`
    );
    res.send(paper.pdfData);
  } catch (error) {
    console.error('Error in getPaperPdf:', error);
    res.status(500).json({ success: false, message: 'Failed to load PDF' });
  }
};

// POST /api/civil-services/papers/:id/submit
exports.submitPrelimsAttempt = async (req, res) => {
  try {
    const { answers = [], timeTakenSeconds = 0 } = req.body;
    const paper = await CivilServicePaper.findOne({ _id: req.params.id, active: true }).lean();

    if (!paper) {
      return res.status(404).json({ success: false, message: 'Paper not found' });
    }

    const totalQuestions = paper.questions.length;
    const pos = Number(paper.positiveMarks ?? 2);
    const neg = Number(paper.negativeMarks ?? 0.66);

    const answerMap = new Map();
    for (const ans of answers) {
      answerMap.set(ans.questionIndex, ans);
    }

    let correctCount = 0;
    let wrongCount = 0;
    let unattemptedCount = 0;

    const review = paper.questions.map((q, idx) => {
      const userAns = answerMap.get(idx);
      const selected = userAns && userAns.selectedOptionIndex !== undefined && userAns.selectedOptionIndex !== null
        ? Number(userAns.selectedOptionIndex)
        : null;

      let status = 'UNATTEMPTED';
      if (selected === null) {
        unattemptedCount++;
      } else if (selected === q.correctOptionIndex) {
        correctCount++;
        status = 'CORRECT';
      } else {
        wrongCount++;
        status = 'WRONG';
      }

      return {
        questionIndex: idx,
        questionNumber: q.questionNumber || idx + 1,
        questionText: q.questionText,
        options: q.options,
        selectedOptionIndex: selected,
        correctOptionIndex: q.correctOptionIndex,
        explanation: q.explanation || '',
        subject: q.subject || 'General',
        markedForReview: Boolean(userAns?.markedForReview),
        status,
      };
    });

    const rawScore = correctCount * pos - wrongCount * neg;
    const score = Math.round(rawScore * 100) / 100;
    const maxScore = Math.round(totalQuestions * pos * 100) / 100;
    const attempted = correctCount + wrongCount;
    const accuracy = attempted > 0 ? Math.round((correctCount / attempted) * 100) : 0;

    const attempt = await CivilServiceAttempt.create({
      user: req.user._id,
      paper: paper._id,
      exam: paper.exam,
      stage: 'PRELIMS',
      answers,
      totalQuestions,
      correctCount,
      wrongCount,
      unattemptedCount,
      score,
      maxScore,
      accuracy,
      timeTakenSeconds,
    });

    res.status(200).json({
      success: true,
      data: {
        attemptId: attempt._id,
        paperTitle: paper.title,
        totalQuestions,
        correctCount,
        wrongCount,
        unattemptedCount,
        score,
        maxScore,
        positiveMarks: pos,
        negativeMarks: neg,
        accuracy,
        timeTakenSeconds,
        review,
      },
    });
  } catch (error) {
    console.error('Error in submitPrelimsAttempt:', error);
    res.status(500).json({ success: false, message: 'Failed to submit test' });
  }
};

// POST /api/civil-services/mains/evaluate
exports.evaluateMainsAnswer = async (req, res) => {
  try {
    const { paperId, questionIndex = 0, questionText, answerText, maxMarks = 10, wordLimit = 150 } = req.body;

    if (!questionText || !answerText || !answerText.trim()) {
      return res.status(400).json({ success: false, message: 'Question and answer text are required' });
    }

    const words = answerText.trim().split(/\s+/).filter(Boolean);
    const wordCount = words.length;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ success: false, message: 'AI evaluation service is not configured' });
    }

    const ai = new GoogleGenAI({ apiKey });
    const prompt = `You are a senior UPSC Civil Services Mains Examiner. Evaluate the following candidate's answer strictly according to UPSC Mains standards.

Question (${maxMarks} Marks, Word Limit: ${wordLimit} words):
"${questionText}"

Candidate's Answer (${wordCount} words):
"${answerText}"

Return ONLY valid JSON (no markdown fences) in this exact format:
{
  "score": <number between 0 and ${maxMarks}, can be 0.5 increments>,
  "maxMarks": ${maxMarks},
  "structureFeedback": "<feedback on Introduction, Body, Conclusion, and presentation>",
  "contentFeedback": "<feedback on accuracy, depth, facts, constitutional articles/examples, and word limit adherence>",
  "improvementTips": ["<tip 1>", "<tip 2>", "<tip 3>"],
  "overallRemarks": "<concise overall summary>"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    const rawText = (response.text || '').replace(/```json|```/g, '').trim();
    let aiEvaluation;
    try {
      aiEvaluation = JSON.parse(rawText);
    } catch {
      aiEvaluation = {
        score: Math.round((maxMarks * 0.5) * 10) / 10,
        maxMarks,
        structureFeedback: 'Could not parse structured feedback.',
        contentFeedback: rawText || 'Evaluation completed.',
        improvementTips: ['Ensure clear Introduction, Body, and Conclusion.', 'Include relevant examples and data.'],
        overallRemarks: 'Answer evaluated.',
      };
    }

    let attempt = null;
    if (paperId) {
      attempt = await CivilServiceAttempt.create({
        user: req.user._id,
        paper: paperId,
        exam: 'UPSC',
        stage: 'MAINS',
        questionIndex,
        questionText,
        answerText,
        wordCount,
        aiEvaluation,
      });
    }

    res.status(200).json({
      success: true,
      data: {
        attemptId: attempt?._id,
        wordCount,
        aiEvaluation,
      },
    });
  } catch (error) {
    console.error('Error in evaluateMainsAnswer:', error);
    res.status(500).json({ success: false, message: 'Failed to evaluate Mains answer' });
  }
};

// GET /api/civil-services/attempts
exports.getMyAttempts = async (req, res) => {
  try {
    const attempts = await CivilServiceAttempt.find({ user: req.user._id })
      .populate('paper', 'title stage category year subject')
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    res.status(200).json({ success: true, data: attempts });
  } catch (error) {
    console.error('Error in getMyAttempts:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch attempts' });
  }
};
