const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  listActivities,
  createActivity,
  updateActivity,
  deactivateActivity,
} = require('../controllers/adminActivityController');

router.use(protect);
router.use(authorize('admin'));

router.get('/', listActivities);
router.post('/', createActivity);
router.put('/:id', updateActivity);
router.delete('/:id', deactivateActivity);

module.exports = router;
