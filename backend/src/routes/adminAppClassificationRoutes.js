const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  listClassifications,
  createClassification,
  updateClassification,
} = require('../controllers/adminAppClassificationController');

router.use(protect);
router.use(authorize('admin'));

router.get('/', listClassifications);
router.post('/', createClassification);
router.put('/:id', updateClassification);

module.exports = router;
