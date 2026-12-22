const ActivityConfig = require('../models/ActivityConfig');
const ActivityLog = require('../models/ActivityLog');
const Attendance = require('../models/Attendance');
const WorkSession = require('../models/WorkSession');
const { closeOpenAppUsage } = require('./appActivityController');

const getTodayDate = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

const isWithinSchedule = (startHHmm, endHHmm, now = new Date()) => {
  if (!startHHmm || !endHHmm) return true;
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const currentHHmm = `${hh}:${mm}`;
  return currentHHmm >= startHHmm && currentHHmm <= endHHmm;
};

const isEmployeeEligible = (config, user) => {
  const hasEmpFilter = Array.isArray(config.applicableEmployees) && config.applicableEmployees.length > 0;
  const hasDeptFilter = Array.isArray(config.applicableDepartments) && config.applicableDepartments.length > 0;

  if (!hasEmpFilter && !hasDeptFilter) return true;

  const empMatch =
    hasEmpFilter &&
    config.applicableEmployees.some((id) => id.toString() === user._id.toString());

  const deptMatch =
    hasDeptFilter &&
    user.department &&
    config.applicableDepartments.includes(user.department);

  return Boolean(empMatch || deptMatch);
};

const isAssignActivityValid = (config, userId, now = new Date()) => {
  if (!config || config.durationType !== 'Assign') return true;

  const assignments = Array.isArray(config.employeeAssignments) ? config.employeeAssignments : [];
  const empAssignment = assignments.find((a) => a.user.toString() === userId.toString());
  if (empAssignment && empAssignment.expiresAt) {
    return now <= new Date(empAssignment.expiresAt);
  }

  const baseTime = config.assignedAt || config.createdAt;
  if (!baseTime || !config.allowedDuration) return true;
  const expiresAt = new Date(new Date(baseTime).getTime() + config.allowedDuration * 60 * 1000);
  return now <= expiresAt;
};

// GET /api/activities/available
const getAvailableActivities = async (req, res) => {
  try {
    const now = new Date();
    const configs = await ActivityConfig.find({ isActive: true }).sort({ category: 1, name: 1 });
    const eligible = configs.filter(
      (cfg) => isEmployeeEligible(cfg, req.user) && isAssignActivityValid(cfg, req.user._id, now)
    );

    res.json({
      success: true,
      data: eligible,
    });
  } catch (error) {
    console.error('[DEBUG] Error fetching available activities:', error);
    res.status(500).json({ success: false, message: 'Server error fetching available activities' });
  }
};

// GET /api/activities/current
const getCurrentActivity = async (req, res) => {
  try {
    const userId = req.user._id;
    const todayDate = getTodayDate();

    const attendance = await Attendance.findOne({ user: userId, date: todayDate });
    const activeActivity = await ActivityLog.findOne({ user: userId, status: 'active' }).populate(
      'activityConfig',
      'name category allowedDuration scheduledStartTime scheduledEndTime'
    );

    let breakDuration = 0;
    let officialWorkActivityDuration = 0;

    if (attendance) {
      const todayLogs = await ActivityLog.find({
        user: userId,
        attendance: attendance._id,
        status: 'ended',
      });

      for (const log of todayLogs) {
        if (log.category === 'Break') {
          breakDuration += log.duration || 0;
        } else if (log.category === 'Official Work Activity') {
          officialWorkActivityDuration += log.duration || 0;
        }
      }
    }

    res.json({
      success: true,
      activeActivity: activeActivity || null,
      summary: {
        breakDuration: Math.round(breakDuration * 100) / 100,
        officialWorkActivityDuration: Math.round(officialWorkActivityDuration * 100) / 100,
      },
    });
  } catch (error) {
    console.error('[DEBUG] Error fetching current activity:', error);
    res.status(500).json({ success: false, message: 'Server error fetching current activity' });
  }
};

const isPersonalOrEmergencyBreak = (config) => {
  if (!config || config.category !== 'Break') return false;
  const lower = (config.name || '').toLowerCase();
  return lower.includes('personal') || lower.includes('emergency');
};

const VALID_BREAK_REASONS = [
  'Health Issue (Fever / Headache)',
  'Personal Work',
  'Emergency',
  'Other',
];

// POST /api/activities/start
const startActivity = async (req, res) => {
  try {
    const userId = req.user._id;
    const { activityConfigId, reason } = req.body;

    if (!activityConfigId) {
      return res.status(400).json({ success: false, message: 'activityConfigId is required' });
    }

    const config = await ActivityConfig.findById(activityConfigId);
    if (!config || !config.isActive) {
      return res.status(404).json({ success: false, message: 'Activity configuration not found or inactive' });
    }

    if (!isEmployeeEligible(config, req.user)) {
      return res.status(403).json({ success: false, message: 'You are not eligible for this activity' });
    }

    let finalReason = null;
    if (isPersonalOrEmergencyBreak(config)) {
      const trimmedReason = typeof reason === 'string' ? reason.trim() : '';
      if (!trimmedReason) {
        return res.status(400).json({
          success: false,
          message: 'Please select or enter a reason for Personal / Emergency Break',
        });
      }
      if (trimmedReason === 'Other') {
        return res.status(400).json({
          success: false,
          message: 'Please enter a custom reason when "Other" is selected',
        });
      }
      finalReason = trimmedReason;
    }

    const now = new Date();
    if (!isAssignActivityValid(config, userId, now)) {
      return res.status(400).json({
        success: false,
        message: 'This assigned activity has expired',
      });
    }
    if (!isWithinSchedule(config.scheduledStartTime, config.scheduledEndTime, now)) {
      return res.status(400).json({
        success: false,
        message: `This activity is only available between ${config.scheduledStartTime} and ${config.scheduledEndTime}`,
      });
    }

    const todayDate = getTodayDate();
    const attendance = await Attendance.findOne({ user: userId, date: todayDate });
    if (!attendance || !attendance.checkIn) {
      return res.status(400).json({ success: false, message: 'Must check in before starting an activity' });
    }
    if (attendance.checkOut) {
      return res.status(400).json({ success: false, message: 'Cannot start an activity after check-out' });
    }

    const workSession = await WorkSession.findOne({
      user: userId,
      status: { $in: ['active', 'idle'] },
    });
    if (!workSession) {
      return res.status(400).json({
        success: false,
        message: 'An active work session is required before starting an activity',
      });
    }

    const existingActive = await ActivityLog.findOne({ user: userId, status: 'active' });
    if (existingActive) {
      return res.status(400).json({
        success: false,
        message: 'You already have an active activity in progress',
      });
    }

    // If starting a Break, accumulate active/idle duration up to break start and pause tracking
    if (config.category === 'Break' && workSession.lastActivityAt) {
      await closeOpenAppUsage(userId, now);
      const elapsedMinutes = Math.max(0, (now - workSession.lastActivityAt) / (1000 * 60));
      if (workSession.status === 'active') {
        workSession.activeDuration += elapsedMinutes;
      } else if (workSession.status === 'idle') {
        workSession.idleDuration += elapsedMinutes;
      }
      if (now > workSession.lastActivityAt && (workSession.status === 'active' || workSession.status === 'idle')) {
        workSession.intervals = workSession.intervals || [];
        workSession.intervals.push({
          status: workSession.status,
          startTime: workSession.lastActivityAt,
          endTime: now
        });
      }
      workSession.lastActivityAt = null;
      await workSession.save();
    }

    const log = await ActivityLog.create({
      user: userId,
      attendance: attendance._id,
      workSession: workSession._id,
      activityConfig: config._id,
      category: config.category,
      startTime: now,
      status: 'active',
      reason: finalReason,
    });

    const populated = await log.populate(
      'activityConfig',
      'name category allowedDuration scheduledStartTime scheduledEndTime'
    );

    res.status(201).json({
      success: true,
      message: `${config.name} started`,
      data: populated,
    });
  } catch (error) {
    console.error('[DEBUG] Error starting activity:', error);
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'You already have an active activity in progress',
      });
    }
    res.status(500).json({ success: false, message: 'Server error starting activity' });
  }
};

// POST /api/activities/end
const endActivity = async (req, res) => {
  try {
    const userId = req.user._id;
    const activeLog = await ActivityLog.findOne({ user: userId, status: 'active' }).populate(
      'activityConfig',
      'name category allowedDuration durationType'
    );

    if (!activeLog) {
      return res.status(404).json({ success: false, message: 'No active activity found' });
    }

    const now = new Date();
    const durationMinutes = Math.max(0, (now - activeLog.startTime) / (1000 * 60));

    activeLog.endTime = now;
    activeLog.duration = Math.round(durationMinutes * 100) / 100;
    activeLog.status = 'ended';
    await activeLog.save();

    // If ending a Break, resume WorkSession active/idle tracking from endTime
    if (activeLog.category === 'Break' && activeLog.workSession) {
      const workSession = await WorkSession.findOne({
        _id: activeLog.workSession,
        user: userId,
        status: { $in: ['active', 'idle'] },
      });
      if (workSession) {
        workSession.lastActivityAt = now;
        await workSession.save();
      }
    }

    let exceededAllowedDuration = false;
    if (activeLog.activityConfig?.durationType !== 'Assign') {
      const allowed = activeLog.activityConfig?.allowedDuration;
      if (allowed != null && activeLog.attendance) {
        const todayLogs = await ActivityLog.find({
          user: userId,
          attendance: activeLog.attendance,
          activityConfig: activeLog.activityConfig._id,
          status: 'ended',
        });
        const dailyTotal = todayLogs.reduce((sum, l) => sum + (l.duration || 0), 0);
        exceededAllowedDuration = dailyTotal > allowed;
      }
    }

    res.json({
      success: true,
      message: 'Activity ended',
      data: activeLog,
      exceededAllowedDuration,
    });
  } catch (error) {
    console.error('[DEBUG] Error ending activity:', error);
    res.status(500).json({ success: false, message: 'Server error ending activity' });
  }
};

module.exports = {
  getAvailableActivities,
  getCurrentActivity,
  startActivity,
  endActivity,
};
