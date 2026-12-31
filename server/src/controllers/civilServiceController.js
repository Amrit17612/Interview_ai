const CivilServicePaper = require('../models/CivilServicePaper');
const CivilServiceAttempt = require('../models/CivilServiceAttempt');
const { GoogleGenAI } = require('@google/genai');

// GET /api/civil-services/papers?exam=UPSC&stage=PRELIMS&category=PYQ&subject=Polity
exports.getPapers = async (req, res) => {
  try {
    const { exam = 'UPSC', stage, category, subject } = req.query;
    const filter = { exam, active: true };
    if (stage) filter.stage = stage;
    if (category) filter.category = category;
    if (subject && subject !== 'ALL') filter.subject = subject;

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
      .select('+pdfData pdfUrl pdfFileName pdfMimeType hasPdf');

    if (!paper || (!paper.hasPdf && !paper.pdfUrl)) {
      return res.status(404).json({ success: false, message: 'PDF not found for this paper' });
    }

    const isDownload = req.query.download === 'true';
    const fileName = paper.pdfFileName || 'document.pdf';

    if (paper.pdfData) {
      res.setHeader('Content-Type', paper.pdfMimeType || 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${isDownload ? 'attachment' : 'inline'}; filename="${fileName}"`
      );
      return res.send(paper.pdfData);
    }

    if (paper.pdfUrl) {
      const upstream = await fetch(paper.pdfUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!upstream.ok) {
        return res.status(502).json({ success: false, message: 'Failed to fetch PDF from source URL' });
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${isDownload ? 'attachment' : 'inline'}; filename="${fileName}"`
      );
      return res.send(buf);
    }

    return res.status(404).json({ success: false, message: 'PDF not found' });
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

// POST /api/civil-services/interview/start
exports.startCivilInterview = async (req, res) => {
  try {
    const { exam = 'UPSC', focusArea = 'Full Board Mock', optionalSubject = '', dafSummary = '' } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ success: false, message: 'AI service is not configured' });
    }

    const ai = new GoogleGenAI({ apiKey });
    const prompt = `You are the Chairman of a ${exam} Interview Board.
Candidate Profile:
- Exam: ${exam}
- Focus Area: ${focusArea}
- Optional Subject / Post Preference: ${optionalSubject || 'General'}
- DAF / Background Summary: ${dafSummary || 'Not provided'}

Ask the FIRST opening interview question appropriate for a ${exam} Personality Test / Interview. Keep it crisp, realistic, and conversational. Return ONLY the question text.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    const question = (response.text || '').trim() || `Welcome to the ${exam} Interview Board. Please introduce yourself briefly and tell us what motivated you to appear for ${exam}.`;
    res.status(200).json({ success: true, data: { question } });
  } catch (error) {
    console.error('Error in startCivilInterview:', error);
    res.status(500).json({ success: false, message: 'Failed to start interview' });
  }
};

// POST /api/civil-services/interview/next
exports.nextCivilInterview = async (req, res) => {
  try {
    const {
      exam = 'UPSC',
      focusArea = 'Full Board Mock',
      optionalSubject = '',
      dafSummary = '',
      history = [],
      totalQuestions = 5,
    } = req.body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ success: false, message: 'AI service is not configured' });
    }

    const ai = new GoogleGenAI({ apiKey });
    const transcript = history
      .map((h, i) => `Q${i + 1}: ${h.question}\nCandidate: ${h.answer}`)
      .join('\n\n');

    if (history.length >= totalQuestions) {
      const maxMarks = exam === 'UPSC' ? 275 : 100;
      const evalPrompt = `You are the ${exam} Interview Board. Evaluate the candidate's complete interview performance.

Candidate Profile:
- Exam: ${exam}
- Focus Area: ${focusArea}
- Optional Subject / Post: ${optionalSubject || 'General'}
- DAF Summary: ${dafSummary || 'Not provided'}

Interview Transcript:
${transcript}

Return ONLY valid JSON (no markdown fences) in this exact format:
{
  "score": <number between 0 and ${maxMarks}>,
  "maxMarks": ${maxMarks},
  "clarityScore": <number 1 to 10>,
  "balanceScore": <number 1 to 10>,
  "aptitudeScore": <number 1 to 10>,
  "strengths": ["<strength 1>", "<strength 2>"],
  "improvements": ["<improvement 1>", "<improvement 2>"],
  "overallRemarks": "<concise board assessment>"
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: evalPrompt,
      });

      const raw = (response.text || '').replace(/```json|```/g, '').trim();
      let evaluation;
      try {
        evaluation = JSON.parse(raw);
      } catch {
        evaluation = {
          score: Math.round(maxMarks * 0.65),
          maxMarks,
          clarityScore: 7,
          balanceScore: 7,
          aptitudeScore: 7,
          strengths: ['Composed demeanor', 'Clear expression'],
          improvements: ['Provide more concrete examples', 'Structure answers concisely'],
          overallRemarks: 'Good overall performance.',
        };
      }

      return res.status(200).json({ success: true, data: { completed: true, evaluation } });
    }

    const nextPrompt = `You are the ${exam} Interview Board.
Candidate Profile: Exam=${exam}, Focus=${focusArea}, Optional/Post=${optionalSubject || 'General'}, DAF=${dafSummary || 'N/A'}.

Conversation so far:
${transcript}

Ask the NEXT follow-up or new board question (Question ${history.length + 1} of ${totalQuestions}). Keep it realistic, probing, and concise. Return ONLY the question text.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: nextPrompt,
    });

    const question = (response.text || '').trim() || 'How would you handle an ethical dilemma where rules conflict with public welfare?';
    res.status(200).json({ success: true, data: { completed: false, question } });
  } catch (error) {
    console.error('Error in nextCivilInterview:', error);
    res.status(500).json({ success: false, message: 'Failed to continue interview' });
  }
};
