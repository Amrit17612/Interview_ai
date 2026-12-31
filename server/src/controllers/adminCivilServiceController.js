const CivilServicePaper = require('../models/CivilServicePaper');
const xlsx = require('xlsx');

// GET /api/admin/civil-services/papers
exports.getAllPapersAdmin = async (req, res) => {
  try {
    const { exam, stage, category } = req.query;
    const filter = {};
    if (exam) filter.exam = exam;
    if (stage) filter.stage = stage;
    if (category) filter.category = category;

    const papers = await CivilServicePaper.find(filter)
      .select('-pdfData')
      .sort({ createdAt: -1 })
      .lean();

    const formatted = papers.map((p) => ({
      ...p,
      questionCount: Array.isArray(p.questions) ? p.questions.length : 0,
    }));

    res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    console.error('Error in getAllPapersAdmin:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch papers' });
  }
};

// POST /api/admin/civil-services/papers
exports.createPaper = async (req, res) => {
  try {
    const {
      exam = 'UPSC',
      stage,
      category,
      title,
      year,
      examDate,
      shift,
      subject,
      description,
      durationMinutes,
      positiveMarks,
      negativeMarks,
      questions,
      active = true,
    } = req.body;

    if (!stage || !category || !title) {
      return res.status(400).json({ success: false, message: 'Stage, category, and title are required' });
    }

    const paper = await CivilServicePaper.create({
      exam,
      stage,
      category,
      title,
      year: year ? Number(year) : undefined,
      examDate: examDate || '',
      shift: shift || '',
      subject,
      description,
      durationMinutes: durationMinutes ? Number(durationMinutes) : 120,
      positiveMarks: positiveMarks !== undefined ? Number(positiveMarks) : 2,
      negativeMarks: negativeMarks !== undefined ? Number(negativeMarks) : 0.66,
      questions: Array.isArray(questions) ? questions : [],
      active,
    });

    res.status(201).json({ success: true, data: paper });
  } catch (error) {
    console.error('Error in createPaper:', error);
    res.status(500).json({ success: false, message: 'Failed to create paper' });
  }
};

// PUT /api/admin/civil-services/papers/:id
exports.updatePaper = async (req, res) => {
  try {
    const updates = { ...req.body };
    delete updates.pdfData;

    const paper = await CivilServicePaper.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true }
    ).select('-pdfData');

    if (!paper) {
      return res.status(404).json({ success: false, message: 'Paper not found' });
    }

    res.status(200).json({ success: true, data: paper });
  } catch (error) {
    console.error('Error in updatePaper:', error);
    res.status(500).json({ success: false, message: 'Failed to update paper' });
  }
};

// DELETE /api/admin/civil-services/papers/:id
exports.deletePaper = async (req, res) => {
  try {
    const paper = await CivilServicePaper.findByIdAndDelete(req.params.id);
    if (!paper) {
      return res.status(404).json({ success: false, message: 'Paper not found' });
    }
    res.status(200).json({ success: true, message: 'Paper deleted successfully' });
  } catch (error) {
    console.error('Error in deletePaper:', error);
    res.status(500).json({ success: false, message: 'Failed to delete paper' });
  }
};

// POST /api/admin/civil-services/papers/:id/pdf
exports.uploadPaperPdf = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'PDF file is required' });
    }

    const paper = await CivilServicePaper.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          pdfData: req.file.buffer,
          pdfFileName: req.file.originalname,
          pdfMimeType: req.file.mimetype || 'application/pdf',
          hasPdf: true,
        },
      },
      { new: true }
    ).select('-pdfData');

    if (!paper) {
      return res.status(404).json({ success: false, message: 'Paper not found' });
    }

    res.status(200).json({ success: true, message: 'PDF uploaded successfully', data: paper });
  } catch (error) {
    console.error('Error in uploadPaperPdf:', error);
    res.status(500).json({ success: false, message: 'Failed to upload PDF' });
  }
};

// POST /api/admin/civil-services/papers/:id/questions/bulk
exports.bulkUploadQuestions = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Excel/CSV file is required' });
    }

    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const rows = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);

    if (!rows || rows.length === 0) {
      return res.status(400).json({ success: false, message: 'No rows found in uploaded file' });
    }

    const parsedQuestions = rows.map((row, idx) => {
      const qText = row.Question || row.question || row.questionText || '';
      const optA = String(row['Option A'] ?? row.optionA ?? row.A ?? '').trim();
      const optB = String(row['Option B'] ?? row.optionB ?? row.B ?? '').trim();
      const optC = String(row['Option C'] ?? row.optionC ?? row.C ?? '').trim();
      const optD = String(row['Option D'] ?? row.optionD ?? row.D ?? '').trim();

      const rawCorrect = String(row['Correct Answer'] ?? row.correctAnswer ?? row.Answer ?? 'A').trim().toUpperCase();
      let correctOptionIndex = 0;
      if (rawCorrect === 'B' || rawCorrect === '1' || rawCorrect === '2') correctOptionIndex = rawCorrect === '1' ? 1 : rawCorrect === '2' ? 1 : 1;
      if (rawCorrect === 'A' || rawCorrect === '0') correctOptionIndex = 0;
      else if (rawCorrect === 'B') correctOptionIndex = 1;
      else if (rawCorrect === 'C') correctOptionIndex = 2;
      else if (rawCorrect === 'D') correctOptionIndex = 3;
      else if (!isNaN(Number(rawCorrect))) {
        const num = Number(rawCorrect);
        correctOptionIndex = num >= 1 && num <= 4 ? num - 1 : Math.max(0, Math.min(3, num));
      }

      return {
        questionNumber: idx + 1,
        questionText: String(qText).trim(),
        options: [optA, optB, optC, optD].filter((o) => o !== ''),
        correctOptionIndex,
        explanation: String(row.Explanation ?? row.explanation ?? '').trim(),
        subject: String(row.Subject ?? row.subject ?? 'General Studies').trim(),
        marks: row.Marks ? Number(row.Marks) : 10,
        wordLimit: row['Word Limit'] ? Number(row['Word Limit']) : 150,
      };
    }).filter((q) => q.questionText.length > 0);

    const paper = await CivilServicePaper.findByIdAndUpdate(
      req.params.id,
      { $set: { questions: parsedQuestions } },
      { new: true }
    ).select('-pdfData');

    if (!paper) {
      return res.status(404).json({ success: false, message: 'Paper not found' });
    }

    res.status(200).json({
      success: true,
      message: `${parsedQuestions.length} questions uploaded successfully`,
      data: paper,
    });
  } catch (error) {
    console.error('Error in bulkUploadQuestions:', error);
    res.status(500).json({ success: false, message: 'Failed to parse and upload questions' });
  }
};
