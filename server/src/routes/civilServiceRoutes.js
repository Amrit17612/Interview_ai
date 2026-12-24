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
  startCivilInterview,
  nextCivilInterview,
} = require('../controllers/civilServiceController');

router.use(protect);

router.get('/papers', getPapers);
router.get('/papers/:id', getPaperById);
router.get('/papers/:id/pdf', getPaperPdf);
router.post('/papers/:id/submit', submitPrelimsAttempt);
router.post('/mains/evaluate', evaluateMainsAnswer);
router.get('/attempts', getMyAttempts);
router.post('/interview/start', startCivilInterview);
router.post('/interview/next', nextCivilInterview);

module.exports = router;
