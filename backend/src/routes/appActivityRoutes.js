const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  trackAppActivity,
  stopAppActivity,
  getMyAppActivity,
  getMyMonthlyAppSummary,
} = require('../controllers/appActivityController');

router.use(protect);

router.post('/track', trackAppActivity);
router.post('/stop', stopAppActivity);
router.get('/my', getMyAppActivity);
router.get('/my-monthly', getMyMonthlyAppSummary);

module.exports = router;
