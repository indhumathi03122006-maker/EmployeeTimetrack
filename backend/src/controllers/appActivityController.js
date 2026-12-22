const AppUsageLog = require('../models/AppUsageLog');
const AppClassification = require('../models/AppClassification');
const WorkSession = require('../models/WorkSession');
const ActivityLog = require('../models/ActivityLog');

const closeOpenAppUsage = async (userId, now = new Date()) => {
  const openLogs = await AppUsageLog.find({ user: userId, endTime: null });
  for (const log of openLogs) {
    const elapsedMinutes = Math.max(0, (now - log.startTime) / (1000 * 60));
    log.endTime = now;
    log.duration = Math.round(elapsedMinutes * 100) / 100;
    await log.save();
  }
};

// POST /api/app-activity/track
const trackAppActivity = async (req, res) => {
  try {
    const userId = req.user._id;
    const { appName } = req.body;

    if (!appName || typeof appName !== 'string' || !appName.trim()) {
      return res.status(400).json({ success: false, message: 'Application name is required' });
    }

    const now = new Date();

    // 1. Validate active WorkSession (must be 'active', not 'idle' or 'ended')
    const session = await WorkSession.findOne({
      user: userId,
      status: 'active',
    });

    if (!session) {
      await closeOpenAppUsage(userId, now);
      return res.status(200).json({
        success: true,
        paused: true,
        message: 'No active work session; application tracking paused',
      });
    }

    // 2. Pause if employee is currently on a Break
    const activeBreak = await ActivityLog.findOne({
      user: userId,
      status: 'active',
      category: 'Break',
    });

    if (activeBreak) {
      await closeOpenAppUsage(userId, now);
      return res.status(200).json({
        success: true,
        paused: true,
        message: 'Break in progress; application tracking paused',
      });
    }

    const trimmedName = appName.trim();
    const normalized = trimmedName.toLowerCase();

    // 3. Check existing open segment
    const openLog = await AppUsageLog.findOne({ user: userId, endTime: null });
    if (openLog) {
      if (openLog.normalizedAppName === normalized) {
        return res.json({ success: true, data: openLog });
      }
      const elapsedMinutes = Math.max(0, (now - openLog.startTime) / (1000 * 60));
      openLog.endTime = now;
      openLog.duration = Math.round(elapsedMinutes * 100) / 100;
      await openLog.save();
    }

    // 4. Look up current Admin classification
    const classificationDoc = await AppClassification.findOne({ normalizedAppName: normalized }).lean();

    const newLog = await AppUsageLog.create({
      user: userId,
      attendance: session.attendance,
      workSession: session._id,
      appName: trimmedName,
      normalizedAppName: normalized,
      startTime: now,
      endTime: null,
      duration: 0,
      classificationRef: classificationDoc ? classificationDoc._id : null,
    });

    res.status(201).json({
      success: true,
      data: newLog,
    });
  } catch (error) {
    console.error('[AppActivity] Error tracking application:', error);
    res.status(500).json({ success: false, message: 'Server error tracking application' });
  }
};

// POST /api/app-activity/stop
const stopAppActivity = async (req, res) => {
  try {
    await closeOpenAppUsage(req.user._id, new Date());
    res.json({ success: true, message: 'Application tracking stopped' });
  } catch (error) {
    console.error('[AppActivity] Error stopping application tracking:', error);
    res.status(500).json({ success: false, message: 'Server error stopping application tracking' });
  }
};

// GET /api/app-activity/my?date=YYYY-MM-DD
const getMyAppActivity = async (req, res) => {
  try {
    const userId = req.user._id;
    const { date } = req.query;

    let startOfDay;
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const [y, m, d] = date.split('-').map(Number);
      startOfDay = new Date(y, m - 1, d, 0, 0, 0, 0);
    } else {
      startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
    }
    const endOfDay = new Date(startOfDay);
    endOfDay.setHours(23, 59, 59, 999);

    const [logs, classifications] = await Promise.all([
      AppUsageLog.find({
        user: userId,
        startTime: { $gte: startOfDay, $lte: endOfDay },
      }).lean(),
      AppClassification.find().lean(),
    ]);

    const classMap = new Map();
    for (const c of classifications) {
      classMap.set(c.normalizedAppName, c.classification);
    }

    const now = new Date();
    const appTotals = new Map();

    for (const log of logs) {
      const key = log.normalizedAppName;
      let dur = log.duration || 0;
      if (!log.endTime) {
        dur += Math.max(0, (now - new Date(log.startTime)) / (1000 * 60));
      }
      if (!appTotals.has(key)) {
        appTotals.set(key, {
          appName: log.appName,
          normalizedAppName: key,
          durationMinutes: 0,
          classification: classMap.get(key) || 'Uncategorized',
        });
      }
      appTotals.get(key).durationMinutes += dur;
    }

    let totalProductive = 0;
    let totalNonProductive = 0;
    let totalUncategorized = 0;

    const activities = Array.from(appTotals.values())
      .map((item) => {
        const rounded = Math.round(item.durationMinutes * 100) / 100;
        if (item.classification === 'Productive') totalProductive += rounded;
        else if (item.classification === 'Non-Productive') totalNonProductive += rounded;
        else totalUncategorized += rounded;

        return {
          ...item,
          durationMinutes: rounded,
        };
      })
      .sort((a, b) => b.durationMinutes - a.durationMinutes);

    res.json({
      success: true,
      activities,
      summary: {
        totalProductive: Math.round(totalProductive * 100) / 100,
        totalNonProductive: Math.round(totalNonProductive * 100) / 100,
        totalUncategorized: Math.round(totalUncategorized * 100) / 100,
      },
    });
  } catch (error) {
    console.error('[AppActivity] Error fetching employee application activity:', error);
    res.status(500).json({ success: false, message: 'Server error fetching application activity' });
  }
};

// GET /api/app-activity/my-monthly?year=YYYY&month=MM
const getMyMonthlyAppSummary = async (req, res) => {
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

    const [logs, classifications] = await Promise.all([
      AppUsageLog.find({
        user: userId,
        startTime: { $gte: startOfMonth, $lte: endOfMonth },
      }).lean(),
      AppClassification.find().lean(),
    ]);

    const classMap = new Map();
    for (const c of classifications) {
      classMap.set(c.normalizedAppName, c.classification);
    }

    let productiveMinutes = 0;
    let nonProductiveMinutes = 0;
    let uncategorizedMinutes = 0;

    for (const log of logs) {
      let dur = log.duration || 0;
      if (!log.endTime) {
        const clampedNow = now < endOfMonth ? now : endOfMonth;
        dur += Math.max(0, (clampedNow - new Date(log.startTime)) / (1000 * 60));
      }
      const cls = classMap.get(log.normalizedAppName) || 'Uncategorized';
      if (cls === 'Productive') productiveMinutes += dur;
      else if (cls === 'Non-Productive') nonProductiveMinutes += dur;
      else uncategorizedMinutes += dur;
    }

    productiveMinutes = Math.round(productiveMinutes * 100) / 100;
    nonProductiveMinutes = Math.round(nonProductiveMinutes * 100) / 100;
    uncategorizedMinutes = Math.round(uncategorizedMinutes * 100) / 100;
    const totalMinutes = Math.round((productiveMinutes + nonProductiveMinutes + uncategorizedMinutes) * 100) / 100;

    const pct = (val) => (totalMinutes > 0 ? Math.round((val / totalMinutes) * 1000) / 10 : 0);

    res.json({
      success: true,
      data: {
        year,
        month,
        productiveMinutes,
        nonProductiveMinutes,
        uncategorizedMinutes,
        totalMinutes,
        productivePercent: pct(productiveMinutes),
        nonProductivePercent: pct(nonProductiveMinutes),
        uncategorizedPercent: pct(uncategorizedMinutes),
      },
    });
  } catch (error) {
    console.error('[AppActivity] Error fetching monthly application summary:', error);
    res.status(500).json({ success: false, message: 'Server error fetching monthly application summary' });
  }
};

module.exports = {
  closeOpenAppUsage,
  trackAppActivity,
  stopAppActivity,
  getMyAppActivity,
  getMyMonthlyAppSummary,
};
