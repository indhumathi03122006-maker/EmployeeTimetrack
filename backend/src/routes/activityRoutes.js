const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getAvailableActivities,
  getCurrentActivity,
  startActivity,
  endActivity,
} = require('../controllers/activityController');

router.use(protect);
router.use(authorize('employee'));

router.get('/available', getAvailableActivities);
router.get('/current', getCurrentActivity);
router.post('/start', startActivity);
router.post('/end', endActivity);

module.exports = router;
