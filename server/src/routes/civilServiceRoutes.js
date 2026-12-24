const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getPapers,
  getPaperById,
  getPaperPdf,
  submitPrelimsAttempt,
  evaluateMainsAnswer,
  getMyAttempts,
} = require('../controllers/civilServiceController');

router.use(protect);

router.get('/papers', getPapers);
router.get('/papers/:id', getPaperById);
router.get('/papers/:id/pdf', getPaperPdf);
router.post('/papers/:id/submit', submitPrelimsAttempt);
router.post('/mains/evaluate', evaluateMainsAnswer);
router.get('/attempts', getMyAttempts);

module.exports = router;
