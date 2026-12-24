const express = require('express');
const router = express.Router();
const multer = require('multer');
const { protect } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/roleMiddleware');
const {
  getAllPapersAdmin,
  createPaper,
  updatePaper,
  deletePaper,
  uploadPaperPdf,
  bulkUploadQuestions,
} = require('../controllers/adminCivilServiceController');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB max for PDFs/XLS
});

router.use(protect);
router.use(requireAdmin);

router.get('/papers', getAllPapersAdmin);
router.post('/papers', createPaper);
router.put('/papers/:id', updatePaper);
router.delete('/papers/:id', deletePaper);
router.post('/papers/:id/pdf', upload.single('file'), uploadPaperPdf);
router.post('/papers/:id/questions/bulk', upload.single('file'), bulkUploadQuestions);

module.exports = router;
