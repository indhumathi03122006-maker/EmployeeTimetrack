const WorkSession = require('../models/WorkSession');
const Attendance = require('../models/Attendance');
const ActivityLog = require('../models/ActivityLog');
const createNotification = require('../utils/createNotification');

// Helper to get consistent today's date
const getTodayDate = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

// POST /api/work-session/start
const startWorkSession = async (req, res) => {
  try {
    const userId = req.user._id;
    const todayDate = getTodayDate();

    // 1. Check if employee has checked in today
    const attendance = await Attendance.findOne({ user: userId, date: todayDate });
    if (!attendance) {
      return res.status(400).json({
        success: false,
        message: 'Must check in before starting a work session'
      });
    }

    // 2. Check for an existing active session
    const existingActiveSession = await WorkSession.findOne({
      user: userId,
      status: { $in: ['active', 'idle'] }
    });
    if (existingActiveSession) {
      return res.status(400).json({
        success: false,
        message: 'An active work session already exists'
      });
    }

    const now = new Date();
    const newSession = await WorkSession.create({
      user: userId,
      attendance: attendance._id,
      startTime: now,
      status: 'active',
      lastActivityAt: now,
      activeDuration: 0,
      idleDuration: 0
    });

    // Fire notification (non-blocking — error is handled inside helper)
    createNotification(
      userId,
      'Work Session Started',
      'Your work session has started.',
      'work-session'
    );

    if (req.user.manager) {
      createNotification(
        req.user.manager,
        'Work Session Started',
        `${req.user.name} started work.`,
        'work-session'
      );
    }

    res.status(201).json({
      success: true,
      message: 'Work session started',
      session: newSession
    });
  } catch (error) {
    console.error('[DEBUG] Error starting work session:', error);
    res.status(500).json({ success: false, message: 'Server error starting work session' });
  }
};

// POST /api/work-session/activity
const updateActivity = async (req, res) => {
  try {
    const userId = req.user._id;
    const { status } = req.body;

    if (!['active', 'idle'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be "active" or "idle"'
      });
    }

    const session = await WorkSession.findOne({
      user: userId,
      status: { $in: ['active', 'idle'] }
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'No active work session found'
      });
    }

    // Do not count break time as active or idle time while an active Break is in progress
    const activeBreak = await ActivityLog.findOne({
      user: userId,
      status: 'active',
      category: 'Break'
    });
    if (activeBreak) {
      return res.json({
        success: true,
        message: 'Break in progress; work session tracking paused',
        session
      });
    }

    if (session.status === status) {
      // Periodic heartbeat received without a status change.
      // Do not reset the timer, do not double-count duration, and do not update lastActivityAt.
      return res.json({
        success: true,
        message: 'Status unchanged',
        session
      });
    }

    const now = new Date();
    
    if (session.lastActivityAt) {
      const elapsedMinutes = (now - session.lastActivityAt) / (1000 * 60);
      
      if (session.status === 'active') {
        session.activeDuration += elapsedMinutes;
      } else if (session.status === 'idle') {
        session.idleDuration += elapsedMinutes;
      }
      if (now > session.lastActivityAt && (session.status === 'active' || session.status === 'idle')) {
        session.intervals = session.intervals || [];
        session.intervals.push({
          status: session.status,
          startTime: session.lastActivityAt,
          endTime: now
        });
      }
    }

    session.status = status;
    session.lastActivityAt = now;

    await session.save();

    if (req.user.manager) {
      if (status === 'idle') {
        createNotification(
          req.user.manager,
          'Employee Idle',
          `${req.user.name} is now idle.`,
          'activity'
        );
      } else if (status === 'active') {
        createNotification(
          req.user.manager,
          'Employee Active',
          `${req.user.name} is active again.`,
          'activity'
        );
      }
    }

    res.json({
      success: true,
      message: 'Activity status updated',
      session
    });
  } catch (error) {
    console.error('[DEBUG] Error updating activity:', error);
    res.status(500).json({ success: false, message: 'Server error updating activity status' });
  }
};

// GET /api/work-session/current
const getCurrentWorkSession = async (req, res) => {
  try {
    const userId = req.user._id;

    const session = await WorkSession.findOne({
      user: userId,
      status: { $in: ['active', 'idle'] }
    });

    if (session) {
      return res.json({
        success: true,
        session
      });
    } else {
      return res.json({
        success: true,
        session: null
      });
    }
  } catch (error) {
    console.error('[DEBUG] Error fetching current work session:', error);
    res.status(500).json({ success: false, message: 'Server error fetching current session' });
  }
};

// POST /api/work-session/end
const endWorkSession = async (req, res) => {
  try {
    const userId = req.user._id;

    const session = await WorkSession.findOne({
      user: userId,
      status: { $in: ['active', 'idle'] }
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'No active work session found to end'
      });
    }

    const now = new Date();

    if (session.lastActivityAt) {
      const elapsedMinutes = (now - session.lastActivityAt) / (1000 * 60);
      
      if (session.status === 'active') {
        session.activeDuration += elapsedMinutes;
      } else if (session.status === 'idle') {
        session.idleDuration += elapsedMinutes;
      }
      if (now > session.lastActivityAt && (session.status === 'active' || session.status === 'idle')) {
        session.intervals = session.intervals || [];
        session.intervals.push({
          status: session.status,
          startTime: session.lastActivityAt,
          endTime: now
        });
      }
    }

    session.endTime = now;
    session.status = 'ended';
    session.lastActivityAt = now;

    await session.save();

    // Fire employee notification
    createNotification(
      userId,
      'Work Session Ended',
      'Your work session has ended.',
      'work-session'
    );

    if (req.user.manager) {
      createNotification(
        req.user.manager,
        'Work Session Ended',
        `${req.user.name} ended their work session.`,
        'work-session'
      );
    }

    res.json({
      success: true,
      message: 'Work session ended',
      session
    });
  } catch (error) {
    console.error('[DEBUG] Error ending work session:', error);
    res.status(500).json({ success: false, message: 'Server error ending work session' });
  }
};

// GET /api/work-session/my-monthly?year=YYYY&month=MM
const getMyMonthlyWorkSummary = async (req, res) => {
  try {
    const userId = req.user._id;
    const now = new Date();
    const year = req.query.year ? Number(req.query.year) : now.getFullYear();
    const month = req.query.month ? Number(req.query.month) : now.getMonth() + 1;

    if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) {
      return res.status(400).json({ success: false, message: 'Invalid year or month parameter' });
    }

    const startOfMonth = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59, 999);
    const clampedNow = now < endOfMonth ? now : endOfMonth;

    const [sessions, breakLogs] = await Promise.all([
      WorkSession.find({
        user: userId,
        startTime: { $lte: endOfMonth },
        $or: [{ endTime: null }, { endTime: { $gte: startOfMonth } }],
      }).lean(),
      ActivityLog.find({
        user: userId,
        category: 'Break',
        startTime: { $lte: endOfMonth },
        $or: [{ endTime: null }, { endTime: { $gte: startOfMonth } }],
      }).lean(),
    ]);

    let activeMinutes = 0;
    let idleMinutes = 0;
    let excludedLegacyCount = 0;
    let excludedLegacyMinutes = 0;

    for (const ws of sessions) {
      const sessionStart = new Date(ws.startTime);
      const sessionEnd = ws.endTime ? new Date(ws.endTime) : now;
      const overlapStart = sessionStart > startOfMonth ? sessionStart : startOfMonth;
      const overlapEnd = sessionEnd < clampedNow ? sessionEnd : clampedNow;
      if (overlapEnd <= overlapStart) continue;

      const hasIntervals = Array.isArray(ws.intervals) && ws.intervals.length > 0;
      const rawTotal = (ws.activeDuration || 0) + (ws.idleDuration || 0);
      if (!hasIntervals && rawTotal > 1440) {
        excludedLegacyCount += 1;
        excludedLegacyMinutes += rawTotal;
        continue;
      }

      if (Array.isArray(ws.intervals) && ws.intervals.length > 0) {
        let totalIntervalActive = 0;
        let totalIntervalIdle = 0;
        for (const iv of ws.intervals) {
          const ivStart = new Date(iv.startTime);
          const ivEnd = new Date(iv.endTime);
          const fullMins = Math.max(0, (ivEnd - ivStart) / (1000 * 60));
          if (iv.status === 'active') totalIntervalActive += fullMins;
          else if (iv.status === 'idle') totalIntervalIdle += fullMins;

          const ivOverlapStart = ivStart > startOfMonth ? ivStart : startOfMonth;
          const ivOverlapEnd = ivEnd < clampedNow ? ivEnd : clampedNow;
          if (ivOverlapEnd > ivOverlapStart) {
            const mins = (ivOverlapEnd - ivOverlapStart) / (1000 * 60);
            if (iv.status === 'active') activeMinutes += mins;
            else if (iv.status === 'idle') idleMinutes += mins;
          }
        }
        // Preserve any legacy pre-interval durations without double-counting
        const legacyActive = Math.max(0, (ws.activeDuration || 0) - totalIntervalActive);
        const legacyIdle = Math.max(0, (ws.idleDuration || 0) - totalIntervalIdle);
        if (legacyActive > 0 || legacyIdle > 0) {
          const totalMs = Math.max(1, sessionEnd - sessionStart);
          const overlapRatio = sessionStart >= startOfMonth && sessionEnd <= clampedNow
            ? 1
            : Math.min(1, Math.max(0, (overlapEnd - overlapStart) / totalMs));
          activeMinutes += legacyActive * overlapRatio;
          idleMinutes += legacyIdle * overlapRatio;
        }
        if ((ws.status === 'active' || ws.status === 'idle') && ws.lastActivityAt) {
          const lastAt = new Date(ws.lastActivityAt);
          const liveStart = lastAt > overlapStart ? lastAt : overlapStart;
          if (overlapEnd > liveStart) {
            const extra = (overlapEnd - liveStart) / (1000 * 60);
            if (ws.status === 'active') activeMinutes += extra;
            else if (ws.status === 'idle') idleMinutes += extra;
          }
        }
        continue;
      }

      let wsActive = ws.activeDuration || 0;
      let wsIdle = ws.idleDuration || 0;

      if ((ws.status === 'active' || ws.status === 'idle') && ws.lastActivityAt) {
        const lastAt = new Date(ws.lastActivityAt);
        const liveStart = lastAt > overlapStart ? lastAt : overlapStart;
        if (overlapEnd > liveStart) {
          const extra = (overlapEnd - liveStart) / (1000 * 60);
          if (ws.status === 'active') wsActive += extra;
          else if (ws.status === 'idle') wsIdle += extra;
        }
      }

      if (sessionStart >= startOfMonth && sessionEnd <= clampedNow) {
        activeMinutes += wsActive;
        idleMinutes += wsIdle;
      } else {
        const totalMs = Math.max(1, sessionEnd - sessionStart);
        const overlapRatio = Math.min(1, Math.max(0, (overlapEnd - overlapStart) / totalMs));
        activeMinutes += wsActive * overlapRatio;
        idleMinutes += wsIdle * overlapRatio;
      }
    }

    let breakMinutes = 0;
    for (const log of breakLogs) {
      const bStart = new Date(log.startTime);
      const bEnd = log.endTime ? new Date(log.endTime) : now;
      const overlapStart = bStart > startOfMonth ? bStart : startOfMonth;
      const overlapEnd = bEnd < clampedNow ? bEnd : clampedNow;
      if (overlapEnd <= overlapStart) continue;

      if (log.endTime && bStart >= startOfMonth && bEnd <= clampedNow) {
        breakMinutes += log.duration || 0;
      } else {
        breakMinutes += (overlapEnd - overlapStart) / (1000 * 60);
      }
    }

    activeMinutes = Math.round(activeMinutes * 100) / 100;
    idleMinutes = Math.round(idleMinutes * 100) / 100;
    breakMinutes = Math.round(breakMinutes * 100) / 100;
    excludedLegacyMinutes = Math.round(excludedLegacyMinutes * 100) / 100;
    const totalWorkingMinutes = Math.round((activeMinutes + idleMinutes) * 100) / 100;
    const totalAllMinutes = Math.round((totalWorkingMinutes + breakMinutes) * 100) / 100;

    const pct = (val) => (totalAllMinutes > 0 ? Math.round((val / totalAllMinutes) * 1000) / 10 : 0);

    res.json({
      success: true,
      data: {
        year,
        month,
        totalWorkingMinutes,
        activeMinutes,
        idleMinutes,
        breakMinutes,
        totalAllMinutes,
        activePercent: pct(activeMinutes),
        idlePercent: pct(idleMinutes),
        breakPercent: pct(breakMinutes),
        excludedLegacyCount,
        excludedLegacyMinutes,
      },
    });
  } catch (error) {
    console.error('[DEBUG] Error fetching monthly work summary:', error);
    res.status(500).json({ success: false, message: 'Server error fetching monthly work summary' });
  }
};

module.exports = {
  startWorkSession,
  updateActivity,
  getCurrentWorkSession,
  endWorkSession,
  getMyMonthlyWorkSummary
};
