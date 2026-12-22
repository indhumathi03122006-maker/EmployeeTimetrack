const Shift = require('../models/Shift');
const User = require('../models/User');

// GET /api/shifts
const getShifts = async (req, res) => {
  try {
    const shifts = await Shift.find().sort({ createdAt: -1 });
    res.json({ success: true, data: shifts });
  } catch (error) {
    console.error('[DEBUG] Error fetching shifts:', error);
    res.status(500).json({ success: false, message: 'Server error fetching shifts' });
  }
};

// POST /api/shifts
const createShift = async (req, res) => {
  try {
    const { name, startTime, endTime, workingDays, status, extraBreaks } = req.body;
    if (!name || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: 'Name, startTime, and endTime are required',
      });
    }

    const shift = await Shift.create({
      name: name.trim(),
      startTime,
      endTime,
      workingDays: Array.isArray(workingDays) ? workingDays : undefined,
      status: status || 'Active',
      extraBreaks: Array.isArray(extraBreaks) ? extraBreaks : [],
    });

    res.status(201).json({ success: true, data: shift });
  } catch (error) {
    console.error('[DEBUG] Error creating shift:', error);
    res.status(500).json({ success: false, message: 'Server error creating shift' });
  }
};

// PUT /api/shifts/:id
const updateShift = async (req, res) => {
  try {
    const shift = await Shift.findById(req.params.id);
    if (!shift) {
      return res.status(404).json({ success: false, message: 'Shift not found' });
    }

    const { name, startTime, endTime, workingDays, status, extraBreaks } = req.body;
    if (name !== undefined) shift.name = name.trim();
    if (startTime !== undefined) shift.startTime = startTime;
    if (endTime !== undefined) shift.endTime = endTime;
    if (workingDays !== undefined) shift.workingDays = workingDays;
    if (status !== undefined) shift.status = status;
    if (extraBreaks !== undefined) shift.extraBreaks = extraBreaks;

    await shift.save();
    res.json({ success: true, data: shift });
  } catch (error) {
    console.error('[DEBUG] Error updating shift:', error);
    res.status(500).json({ success: false, message: 'Server error updating shift' });
  }
};

// DELETE /api/shifts/:id
const deleteShift = async (req, res) => {
  try {
    const shift = await Shift.findById(req.params.id);
    if (!shift) {
      return res.status(404).json({ success: false, message: 'Shift not found' });
    }

    await User.updateMany({ shift: shift._id }, { $set: { shift: null } });
    await Shift.deleteOne({ _id: shift._id });

    res.json({ success: true, message: 'Shift deleted' });
  } catch (error) {
    console.error('[DEBUG] Error deleting shift:', error);
    res.status(500).json({ success: false, message: 'Server error deleting shift' });
  }
};

// GET /api/shifts/:id/employees
const getAssignedEmployees = async (req, res) => {
  try {
    const employees = await User.find({ shift: req.params.id, role: 'employee' })
      .select('_id name email department');
    res.json({ success: true, employees });
  } catch (error) {
    console.error('[DEBUG] Error fetching assigned employees:', error);
    res.status(500).json({ success: false, message: 'Server error fetching assigned employees' });
  }
};

// PUT /api/shifts/:id/assign
const assignEmployees = async (req, res) => {
  try {
    const shift = await Shift.findById(req.params.id);
    if (!shift) {
      return res.status(404).json({ success: false, message: 'Shift not found' });
    }

    const employeeIds = Array.isArray(req.body.employeeIds) ? req.body.employeeIds : [];

    // Clear shift from employees previously on this shift who are no longer selected
    await User.updateMany(
      { shift: shift._id, _id: { $nin: employeeIds } },
      { $set: { shift: null } }
    );

    // Assign this shift to all selected employees
    if (employeeIds.length > 0) {
      await User.updateMany(
        { _id: { $in: employeeIds }, role: 'employee' },
        { $set: { shift: shift._id } }
      );
    }

    res.json({ success: true, message: 'Employees assigned successfully' });
  } catch (error) {
    console.error('[DEBUG] Error assigning employees to shift:', error);
    res.status(500).json({ success: false, message: 'Server error assigning employees' });
  }
};

module.exports = {
  getShifts,
  createShift,
  updateShift,
  deleteShift,
  getAssignedEmployees,
  assignEmployees,
};
