const ActivityConfig = require('../models/ActivityConfig');

const UNIT_TO_MINUTES = {
  Minutes: 1,
  Hours: 60,
  Days: 24 * 60,
};

const normalizeDuration = (durationType, durationValue, durationUnit, allowedDurationFallback) => {
  const type = durationType === 'Assign' ? 'Assign' : 'Everyday';
  if (type === 'Everyday') {
    const val = Number(durationValue ?? allowedDurationFallback);
    return {
      durationType: 'Everyday',
      durationValue: val,
      durationUnit: 'Minutes',
      allowedDuration: val,
    };
  }
  const unit = UNIT_TO_MINUTES[durationUnit] ? durationUnit : 'Minutes';
  const val = Number(durationValue ?? allowedDurationFallback);
  return {
    durationType: 'Assign',
    durationValue: val,
    durationUnit: unit,
    allowedDuration: val * UNIT_TO_MINUTES[unit],
  };
};

// GET /api/admin/activities
const listActivities = async (req, res) => {
  try {
    const activities = await ActivityConfig.find()
      .populate('applicableEmployees', 'name email department')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: activities,
    });
  } catch (error) {
    console.error('[DEBUG] Error listing activity configs:', error);
    res.status(500).json({ success: false, message: 'Server error listing activity configurations' });
  }
};

// POST /api/admin/activities
const createActivity = async (req, res) => {
  try {
    const {
      name,
      category,
      allowedDuration,
      durationType,
      durationValue,
      durationUnit,
      scheduledStartTime,
      scheduledEndTime,
      isActive,
      applicableDepartments,
      applicableEmployees,
    } = req.body;

    const normalized = normalizeDuration(durationType, durationValue, durationUnit, allowedDuration);

    if (!name || !category || !Number.isFinite(normalized.allowedDuration) || normalized.allowedDuration <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Name, category, and a valid duration greater than 0 are required',
      });
    }

    if ((scheduledStartTime && !scheduledEndTime) || (!scheduledStartTime && scheduledEndTime)) {
      return res.status(400).json({
        success: false,
        message: 'Both scheduledStartTime and scheduledEndTime must be provided together',
      });
    }

    if (scheduledStartTime && scheduledEndTime && scheduledStartTime >= scheduledEndTime) {
      return res.status(400).json({
        success: false,
        message: 'scheduledStartTime must be before scheduledEndTime',
      });
    }

    const existing = await ActivityConfig.findOne({ name: name.trim() });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'An activity with this name already exists',
      });
    }

    const now = new Date();
    const empIds = Array.isArray(applicableEmployees) ? applicableEmployees : [];
    const validityMs = normalized.allowedDuration * 60 * 1000;
    const employeeAssignments =
      normalized.durationType === 'Assign'
        ? empIds.map((empId) => ({
            user: empId,
            assignedAt: now,
            expiresAt: new Date(now.getTime() + validityMs),
          }))
        : [];

    const activity = await ActivityConfig.create({
      name: name.trim(),
      category,
      allowedDuration: normalized.allowedDuration,
      durationType: normalized.durationType,
      durationValue: normalized.durationValue,
      durationUnit: normalized.durationUnit,
      assignedAt: normalized.durationType === 'Assign' ? now : null,
      employeeAssignments,
      scheduledStartTime: scheduledStartTime || null,
      scheduledEndTime: scheduledEndTime || null,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      applicableDepartments: Array.isArray(applicableDepartments) ? applicableDepartments : [],
      applicableEmployees: empIds,
      createdBy: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: 'Activity configuration created',
      data: activity,
    });
  } catch (error) {
    console.error('[DEBUG] Error creating activity config:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    res.status(500).json({ success: false, message: 'Server error creating activity configuration' });
  }
};

// PUT /api/admin/activities/:id
const updateActivity = async (req, res) => {
  try {
    const activity = await ActivityConfig.findById(req.params.id);
    if (!activity) {
      return res.status(404).json({ success: false, message: 'Activity configuration not found' });
    }

    const {
      name,
      category,
      allowedDuration,
      scheduledStartTime,
      scheduledEndTime,
      isActive,
      applicableDepartments,
      applicableEmployees,
    } = req.body;

    const nextStart = scheduledStartTime !== undefined ? scheduledStartTime : activity.scheduledStartTime;
    const nextEnd = scheduledEndTime !== undefined ? scheduledEndTime : activity.scheduledEndTime;

    if ((nextStart && !nextEnd) || (!nextStart && nextEnd)) {
      return res.status(400).json({
        success: false,
        message: 'Both scheduledStartTime and scheduledEndTime must be provided together',
      });
    }

    if (nextStart && nextEnd && nextStart >= nextEnd) {
      return res.status(400).json({
        success: false,
        message: 'scheduledStartTime must be before scheduledEndTime',
      });
    }

    const nextType = durationType !== undefined ? durationType : activity.durationType;
    const nextValue = durationValue !== undefined ? durationValue : (activity.durationValue ?? activity.allowedDuration);
    const nextUnit = durationUnit !== undefined ? durationUnit : activity.durationUnit;
    const normalized = normalizeDuration(nextType, nextValue, nextUnit, allowedDuration ?? activity.allowedDuration);

    if (name !== undefined) activity.name = name.trim();
    if (category !== undefined) activity.category = category;
    activity.durationType = normalized.durationType;
    activity.durationValue = normalized.durationValue;
    activity.durationUnit = normalized.durationUnit;
    activity.allowedDuration = normalized.allowedDuration;
    if (scheduledStartTime !== undefined) activity.scheduledStartTime = scheduledStartTime || null;
    if (scheduledEndTime !== undefined) activity.scheduledEndTime = scheduledEndTime || null;
    if (isActive !== undefined) activity.isActive = Boolean(isActive);
    if (applicableDepartments !== undefined) activity.applicableDepartments = applicableDepartments;
    if (applicableEmployees !== undefined) activity.applicableEmployees = applicableEmployees;

    if (normalized.durationType === 'Assign') {
      const now = new Date();
      const validityMs = normalized.allowedDuration * 60 * 1000;
      if (!activity.assignedAt) activity.assignedAt = now;

      const existingMap = new Map(
        (activity.employeeAssignments || []).map((a) => [a.user.toString(), a])
      );
      const nextEmpIds = (activity.applicableEmployees || []).map((id) => id.toString());
      activity.employeeAssignments = nextEmpIds.map((empId) => {
        const prev = existingMap.get(empId);
        const baseAssignedAt = prev?.assignedAt ? new Date(prev.assignedAt) : now;
        return {
          user: empId,
          assignedAt: baseAssignedAt,
          expiresAt: new Date(baseAssignedAt.getTime() + validityMs),
        };
      });
    }

    await activity.save();

    res.json({
      success: true,
      message: 'Activity configuration updated',
      data: activity,
    });
  } catch (error) {
    console.error('[DEBUG] Error updating activity config:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    res.status(500).json({ success: false, message: 'Server error updating activity configuration' });
  }
};

// DELETE /api/admin/activities/:id (Safe soft-deactivation)
const deactivateActivity = async (req, res) => {
  try {
    const activity = await ActivityConfig.findById(req.params.id);
    if (!activity) {
      return res.status(404).json({ success: false, message: 'Activity configuration not found' });
    }

    activity.isActive = false;
    await activity.save();

    res.json({
      success: true,
      message: 'Activity configuration deactivated',
      data: activity,
    });
  } catch (error) {
    console.error('[DEBUG] Error deactivating activity config:', error);
    res.status(500).json({ success: false, message: 'Server error deactivating activity configuration' });
  }
};

module.exports = {
  listActivities,
  createActivity,
  updateActivity,
  deactivateActivity,
};
