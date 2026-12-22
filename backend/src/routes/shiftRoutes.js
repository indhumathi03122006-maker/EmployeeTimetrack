const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getShifts,
  createShift,
  updateShift,
  deleteShift,
  getAssignedEmployees,
  assignEmployees,
} = require('../controllers/shiftController');

router.use(protect);
router.use(authorize('admin'));

router.get('/', getShifts);
router.post('/', createShift);
router.put('/:id', updateShift);
router.delete('/:id', deleteShift);
router.get('/:id/employees', getAssignedEmployees);
router.put('/:id/assign', assignEmployees);

module.exports = router;
