const User = require('../models/User');
const Attendance = require('../models/Attendance');
const WorkSession = require('../models/WorkSession');
const ActivityLog = require('../models/ActivityLog');
const AppUsageLog = require('../models/AppUsageLog');
const AppClassification = require('../models/AppClassification');
const fillAbsentRecords = require('../utils/fillAbsent');

// Helper to get consistent today's date (server time, midnight)
const getTodayDate = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

// @desc    Get manager dashboard summary
// @route   GET /api/manager/dashboard
// @access  Private/Manager
const getDashboardSummary = async (req, res) => {
  try {
    const managerId = req.user._id;

    // 1. Get total team members
    const teamMembers = await User.find({ manager: managerId });
    const teamMemberIds = teamMembers.map((member) => member._id);
    const totalTeamMembers = teamMembers.length;

    // 2. Get today's attendance
    const today = getTodayDate();
    const todayAttendance = await Attendance.find({
      user: { $in: teamMemberIds },
      date: today,
    });

    const presentCount = todayAttendance.length;
    const absentCount = totalTeamMembers - presentCount;

    // 3. Get current activity
    const activeSessions = await WorkSession.find({
      user: { $in: teamMemberIds },
      status: 'active',
    });

    const idleSessions = await WorkSession.find({
      user: { $in: teamMemberIds },
      status: 'idle',
    });

    const currentlyWorking = activeSessions.length;
    const currentlyIdle = idleSessions.length;

    res.status(200).json({
      success: true,
      data: {
        totalTeamMembers,
        present: presentCount,
        absent: absentCount,
        currentlyWorking,
        currentlyIdle,
      },
    });
  } catch (error) {
    console.error('Error in getDashboardSummary:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

// @desc    Get team members
// @route   GET /api/manager/employees
// @access  Private/Manager
const getTeamMembers = async (req, res) => {
  try {
    const managerId = req.user._id;
    const teamMembers = await User.find({ manager: managerId }).select('-password');

    res.status(200).json({
      success: true,
      data: teamMembers,
    });
  } catch (error) {
    console.error('Error in getTeamMembers:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

// @desc    Get team attendance
// @route   GET /api/manager/attendance
// @access  Private/Manager
const getTeamAttendance = async (req, res) => {
  try {
    const managerId = req.user._id;
    const { startDate, endDate } = req.query;

    const teamMembers = await User.find({ manager: managerId });
    const teamMemberIds = teamMembers.map((member) => member._id);

    let query = { user: { $in: teamMemberIds } };
    
    if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    } else if (startDate) {
      query.date = { $gte: new Date(startDate) };
    }

    const attendanceRecords = await Attendance.find(query)
      .populate('user', 'name email department')
      .sort({ date: -1 });

    const filledRecords = fillAbsentRecords(teamMembers, attendanceRecords, 'attendance', startDate, endDate);

    res.status(200).json({
      success: true,
      data: filledRecords,
    });
  } catch (error) {
    console.error('Error in getTeamAttendance:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

// @desc    Get team work sessions
// @route   GET /api/manager/work-time
// @access  Private/Manager
const getTeamWorkSessions = async (req, res) => {
  try {
    const managerId = req.user._id;
    const { startDate, endDate } = req.query;

    const teamMembers = await User.find({ manager: managerId });
    const teamMemberIds = teamMembers.map((member) => member._id);

    let query = { user: { $in: teamMemberIds } };

    if (startDate && endDate) {
      query.startTime = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    } else if (startDate) {
      query.startTime = { $gte: new Date(startDate) };
    }

    const workSessions = await WorkSession.find(query)
      .populate('user', 'name email department')
      .sort({ startTime: -1 });

    const filledSessions = fillAbsentRecords(teamMembers, workSessions, 'workSession', startDate, endDate);

    res.status(200).json({
      success: true,
      data: filledSessions,
    });
  } catch (error) {
    console.error('Error in getTeamWorkSessions:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

// @desc    Get team current activity
// @route   GET /api/manager/current-activity
// @access  Private/Manager
const getTeamCurrentActivity = async (req, res) => {
  try {
    const managerId = req.user._id;

    const teamMembers = await User.find({ manager: managerId }).select('name email department');
    const teamMemberIds = teamMembers.map((member) => member._id);

    // Find the most recent active or idle session for each team member
    const currentSessions = await WorkSession.find({
      user: { $in: teamMemberIds },
      status: { $in: ['active', 'idle'] }
    }).populate('user', 'name email department');

    res.status(200).json({
      success: true,
      data: currentSessions,
    });
  } catch (error) {
    console.error('Error in getTeamCurrentActivity:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};

// @desc    Get team reports
// @route   GET /api/manager/reports
// @access  Private/Manager
const getTeamReports = async (req, res) => {
  try {
    const managerId = req.user._id;
    const { startDate, endDate, employeeId } = req.query;

    const teamMembers = await User.find({ manager: managerId });
    const teamMemberIds = teamMembers.map((member) => member._id);

    let targetUserIds = teamMemberIds;
    
    // If specific employee requested, ensure they are in the manager's team
    if (employeeId) {
      if (!teamMemberIds.some(id => id.toString() === employeeId)) {
        return res.status(403).json({ success: false, message: 'Unauthorized to view this employee' });
      }
      targetUserIds = [employeeId];
    }

    let query = { user: { $in: targetUserIds } };

    if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    } else if (startDate) {
      query.date = { $gte: new Date(startDate) };
    }

    const attendanceRecords = await Attendance.find(query).populate('user', 'name email department').sort({ date: -1 });
    
    // Get corresponding work sessions
    const workSessionQuery = { user: { $in: targetUserIds } };
    if (startDate && endDate) {
       workSessionQuery.startTime = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    } else if (startDate) {
       workSessionQuery.startTime = { $gte: new Date(startDate) };
    }
    const workSessions = await WorkSession.find(workSessionQuery);

    // Build report data combining attendance and work sessions
    const reportData = attendanceRecords.map(record => {
        // Find all work sessions for this user on this specific day
        const dailySessions = workSessions.filter(ws => 
            ws.user.toString() === record.user._id.toString() &&
            ws.attendance.toString() === record._id.toString()
        );

        const now = new Date();
        let totalActive = 0;
        let totalIdle = 0;

        dailySessions.forEach(session => {
            let additionalActive = 0;
            let additionalIdle = 0;
            if ((session.status === 'active' || session.status === 'idle') && session.lastActivityAt) {
                const elapsedMinutes = (now - session.lastActivityAt) / (1000 * 60);
                if (session.status === 'active') additionalActive = elapsedMinutes;
                else if (session.status === 'idle') additionalIdle = elapsedMinutes;
            }

            totalActive += (session.activeDuration || 0) + additionalActive;
            totalIdle += (session.idleDuration || 0) + additionalIdle;
        });

        return {
            _id: record._id,
            user: record.user,
            date: record.date,
            checkIn: record.checkIn,
            checkOut: record.checkOut,
            status: record.status,
            workDuration: record.workDuration,
            activeTime: totalActive,
            idleTime: totalIdle
        };
    });

    const targetMembers = teamMembers.filter(m => targetUserIds.includes(m._id.toString()) || targetUserIds.some(id => id.toString() === m._id.toString()));
    const filledReportData = fillAbsentRecords(targetMembers, reportData, 'report', startDate, endDate);

    res.status(200).json({
      success: true,
      data: filledReportData,
    });
  } catch (error) {
    console.error('Error in getTeamReports:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
};


// @desc    Get live team activity (Attendance, WorkSession, and ActivityLog status)
// @route   GET /api/manager/live-activity
// @access  Private/Manager
const getLiveTeamActivities = async (req, res) => {
  try {
    const managerId = req.user._id;
    const teamMembers = await User.find({ manager: managerId })
      .select('_id name department')
      .lean();

    const teamMemberIds = teamMembers.map((m) => m._id);
    const today = getTodayDate();
    const now = new Date();

    const [todayAttendances, todaySessions, todayActivityLogs] = await Promise.all([
      Attendance.find({ user: { $in: teamMemberIds }, date: today }).lean(),
      WorkSession.find({
        user: { $in: teamMemberIds },
        startTime: { $gte: today },
      })
        .sort({ startTime: -1 })
        .lean(),
      ActivityLog.find({
        user: { $in: teamMemberIds },
        startTime: { $gte: today },
      })
        .populate('activityConfig', 'name category')
        .lean(),
    ]);

    const attByUser = new Map(todayAttendances.map((a) => [a.user.toString(), a]));

    const sessionByUser = new Map();
    for (const s of todaySessions) {
      const uid = s.user.toString();
      if (!sessionByUser.has(uid)) {
        sessionByUser.set(uid, s);
      }
    }

    const logsByUser = new Map();
    for (const log of todayActivityLogs) {
      const uid = log.user.toString();
      if (!logsByUser.has(uid)) logsByUser.set(uid, []);
      logsByUser.get(uid).push(log);
    }

    const data = teamMembers.map((member) => {
      const uid = member._id.toString();
      const att = attByUser.get(uid);
      const sess = sessionByUser.get(uid);
      const logs = logsByUser.get(uid) || [];

      const activeLog = logs.find((l) => l.status === 'active') || null;
      const currentActivityDuration = activeLog
        ? Math.max(0, Math.round(((now - new Date(activeLog.startTime)) / (1000 * 60)) * 100) / 100)
        : 0;

      let totalBreakDuration = 0;
      let totalOfficialWorkActivityDuration = 0;

      for (const l of logs) {
        const dur =
          l.status === 'active'
            ? Math.max(0, (now - new Date(l.startTime)) / (1000 * 60))
            : l.duration || 0;
        if (l.category === 'Break') {
          totalBreakDuration += dur;
        } else if (l.category === 'Official Work Activity') {
          totalOfficialWorkActivityDuration += dur;
        }
      }

      return {
        employeeId: member._id,
        name: member.name,
        department: member.department || '—',
        attendanceStatus: att ? att.status : 'absent',
        workSessionStatus: sess ? sess.status : 'not-started',
        currentActivityName: activeLog?.activityConfig?.name || null,
        activityCategory: activeLog?.category || null,
        activityReason: activeLog?.reason || null,
        activityStartTime: activeLog?.startTime || null,
        currentActivityDuration,
        totalBreakDuration: Math.round(totalBreakDuration * 100) / 100,
        totalOfficialWorkActivityDuration: Math.round(totalOfficialWorkActivityDuration * 100) / 100,
        lastActivityUpdate: sess?.lastActivityAt || activeLog?.startTime || att?.checkIn || null,
      };
    });

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error('Error in getLiveTeamActivities:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// GET /api/manager/app-activity?date=YYYY-MM-DD&employeeId=...
const getTeamAppActivity = async (req, res) => {
  try {
    const managerId = req.user._id;
    const { date, employeeId } = req.query;

    const assignedEmployees = await User.find({ manager: managerId, role: 'employee' })
      .select('_id name department')
      .lean();

    if (assignedEmployees.length === 0) {
      return res.json({
        success: true,
        activities: [],
        summary: { totalProductive: 0, totalNonProductive: 0, totalUncategorized: 0 },
      });
    }

    const empMap = new Map();
    for (const emp of assignedEmployees) {
      empMap.set(emp._id.toString(), emp);
    }

    let targetIds = assignedEmployees.map((e) => e._id);
    if (employeeId) {
      if (!empMap.has(String(employeeId))) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to view application activity for this employee',
        });
      }
      targetIds = [employeeId];
    }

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
        user: { $in: targetIds },
        startTime: { $gte: startOfDay, $lte: endOfDay },
      }).lean(),
      AppClassification.find().lean(),
    ]);

    const classMap = new Map();
    for (const c of classifications) {
      classMap.set(c.normalizedAppName, c.classification);
    }

    const now = new Date();
    const grouped = new Map();

    for (const log of logs) {
      const uid = log.user.toString();
      const key = `${uid}::${log.normalizedAppName}`;
      let dur = log.duration || 0;
      if (!log.endTime) {
        dur += Math.max(0, (now - new Date(log.startTime)) / (1000 * 60));
      }
      if (!grouped.has(key)) {
        grouped.set(key, {
          user: empMap.get(uid) || { _id: uid, name: 'Unknown', department: 'General' },
          appName: log.appName,
          normalizedAppName: log.normalizedAppName,
          durationMinutes: 0,
          classification: classMap.get(log.normalizedAppName) || 'Uncategorized',
        });
      }
      grouped.get(key).durationMinutes += dur;
    }

    let totalProductive = 0;
    let totalNonProductive = 0;
    let totalUncategorized = 0;

    const activities = Array.from(grouped.values())
      .map((item) => {
        const rounded = Math.round(item.durationMinutes * 100) / 100;
        if (item.classification === 'Productive') totalProductive += rounded;
        else if (item.classification === 'Non-Productive') totalNonProductive += rounded;
        else totalUncategorized += rounded;
        return { ...item, durationMinutes: rounded };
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
    console.error('[DEBUG] Error fetching team app activity:', error);
    res.status(500).json({ success: false, message: 'Server error fetching team application activity' });
  }
};

// GET /api/manager/team-analytics?year=YYYY&month=MM&employeeId=...
const getTeamAnalytics = async (req, res) => {
  try {
    const managerId = req.user._id;
    const now = new Date();
    const year = req.query.year ? Number(req.query.year) : now.getFullYear();
    const month = req.query.month ? Number(req.query.month) : now.getMonth() + 1;
    const { employeeId } = req.query;

    if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) {
      return res.status(400).json({ success: false, message: 'Invalid year or month parameter' });
    }

    const assignedEmployees = await User.find({ manager: managerId, role: 'employee' })
      .select('_id name department')
      .lean();

    if (assignedEmployees.length === 0) {
      return res.json({
        success: true,
        data: {
          year,
          month,
          workSummary: { activeMinutes: 0, idleMinutes: 0, breakMinutes: 0, totalWorkingMinutes: 0, totalAllMinutes: 0, activePercent: 0, idlePercent: 0, breakPercent: 0, excludedLegacyCount: 0 },
          appSummary: { productiveMinutes: 0, nonProductiveMinutes: 0, uncategorizedMinutes: 0, totalMinutes: 0, productivePercent: 0, nonProductivePercent: 0, uncategorizedPercent: 0 },
          employees: [],
        },
      });
    }

    const empMap = new Map();
    for (const emp of assignedEmployees) {
      empMap.set(emp._id.toString(), {
        _id: emp._id,
        name: emp.name,
        department: emp.department || 'General',
        activeMinutes: 0,
        idleMinutes: 0,
        breakMinutes: 0,
        totalWorkingMinutes: 0,
        productiveMinutes: 0,
        nonProductiveMinutes: 0,
        uncategorizedMinutes: 0,
      });
    }

    let targetIds = assignedEmployees.map((e) => e._id);
    if (employeeId) {
      if (!empMap.has(String(employeeId))) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to view analytics for this employee',
        });
      }
      targetIds = [employeeId];
    }

    const startOfMonth = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59, 999);
    const clampedNow = now < endOfMonth ? now : endOfMonth;

    const [sessions, breakLogs, appLogs, classifications] = await Promise.all([
      WorkSession.find({
        user: { $in: targetIds },
        startTime: { $lte: endOfMonth },
        $or: [{ endTime: null }, { endTime: { $gte: startOfMonth } }],
      }).lean(),
      ActivityLog.find({
        user: { $in: targetIds },
        category: 'Break',
        startTime: { $lte: endOfMonth },
        $or: [{ endTime: null }, { endTime: { $gte: startOfMonth } }],
      }).lean(),
      AppUsageLog.find({
        user: { $in: targetIds },
        startTime: { $lte: endOfMonth },
        $or: [{ endTime: null }, { endTime: { $gte: startOfMonth } }],
      }).lean(),
      AppClassification.find().lean(),
    ]);

    const classMap = new Map();
    for (const c of classifications) {
      classMap.set(c.normalizedAppName, c.classification);
    }

    let excludedLegacyCount = 0;

    for (const ws of sessions) {
      const uid = ws.user.toString();
      const row = empMap.get(uid);
      if (!row) continue;

      const sessionStart = new Date(ws.startTime);
      const sessionEnd = ws.endTime ? new Date(ws.endTime) : now;
      const overlapStart = sessionStart > startOfMonth ? sessionStart : startOfMonth;
      const overlapEnd = sessionEnd < clampedNow ? sessionEnd : clampedNow;
      if (overlapEnd <= overlapStart) continue;

      const hasIntervals = Array.isArray(ws.intervals) && ws.intervals.length > 0;
      const rawTotal = (ws.activeDuration || 0) + (ws.idleDuration || 0);
      if (!hasIntervals && rawTotal > 1440) {
        excludedLegacyCount += 1;
        continue;
      }

      if (hasIntervals) {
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
            if (iv.status === 'active') row.activeMinutes += mins;
            else if (iv.status === 'idle') row.idleMinutes += mins;
          }
        }
        const legacyActive = Math.max(0, (ws.activeDuration || 0) - totalIntervalActive);
        const legacyIdle = Math.max(0, (ws.idleDuration || 0) - totalIntervalIdle);
        if (legacyActive > 0 || legacyIdle > 0) {
          const totalMs = Math.max(1, sessionEnd - sessionStart);
          const overlapRatio = sessionStart >= startOfMonth && sessionEnd <= clampedNow
            ? 1
            : Math.min(1, Math.max(0, (overlapEnd - overlapStart) / totalMs));
          row.activeMinutes += legacyActive * overlapRatio;
          row.idleMinutes += legacyIdle * overlapRatio;
        }
        if ((ws.status === 'active' || ws.status === 'idle') && ws.lastActivityAt) {
          const lastAt = new Date(ws.lastActivityAt);
          const liveStart = lastAt > overlapStart ? lastAt : overlapStart;
          if (overlapEnd > liveStart) {
            const extra = (overlapEnd - liveStart) / (1000 * 60);
            if (ws.status === 'active') row.activeMinutes += extra;
            else if (ws.status === 'idle') row.idleMinutes += extra;
          }
        }
      } else {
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
          row.activeMinutes += wsActive;
          row.idleMinutes += wsIdle;
        } else {
          const totalMs = Math.max(1, sessionEnd - sessionStart);
          const overlapRatio = Math.min(1, Math.max(0, (overlapEnd - overlapStart) / totalMs));
          row.activeMinutes += wsActive * overlapRatio;
          row.idleMinutes += wsIdle * overlapRatio;
        }
      }
    }

    for (const log of breakLogs) {
      const uid = log.user.toString();
      const row = empMap.get(uid);
      if (!row) continue;

      const bStart = new Date(log.startTime);
      const bEnd = log.endTime ? new Date(log.endTime) : now;
      const overlapStart = bStart > startOfMonth ? bStart : startOfMonth;
      const overlapEnd = bEnd < clampedNow ? bEnd : clampedNow;
      if (overlapEnd <= overlapStart) continue;

      if (log.endTime && bStart >= startOfMonth && bEnd <= clampedNow) {
        row.breakMinutes += log.duration || 0;
      } else {
        row.breakMinutes += (overlapEnd - overlapStart) / (1000 * 60);
      }
    }

    for (const log of appLogs) {
      const uid = log.user.toString();
      const row = empMap.get(uid);
      if (!row) continue;

      let dur = log.duration || 0;
      if (!log.endTime) {
        dur += Math.max(0, (clampedNow - new Date(log.startTime)) / (1000 * 60));
      }
      const cls = classMap.get(log.normalizedAppName) || 'Uncategorized';
      if (cls === 'Productive') row.productiveMinutes += dur;
      else if (cls === 'Non-Productive') row.nonProductiveMinutes += dur;
      else row.uncategorizedMinutes += dur;
    }

    let activeMinutes = 0;
    let idleMinutes = 0;
    let breakMinutes = 0;
    let productiveMinutes = 0;
    let nonProductiveMinutes = 0;
    let uncategorizedMinutes = 0;

    const targetIdSet = new Set(targetIds.map((id) => id.toString()));
    const employees = [];
    for (const [uid, row] of empMap.entries()) {
      if (!targetIdSet.has(uid)) continue;
      row.activeMinutes = Math.round(row.activeMinutes * 100) / 100;
      row.idleMinutes = Math.round(row.idleMinutes * 100) / 100;
      row.breakMinutes = Math.round(row.breakMinutes * 100) / 100;
      row.totalWorkingMinutes = Math.round((row.activeMinutes + row.idleMinutes) * 100) / 100;
      row.productiveMinutes = Math.round(row.productiveMinutes * 100) / 100;
      row.nonProductiveMinutes = Math.round(row.nonProductiveMinutes * 100) / 100;
      row.uncategorizedMinutes = Math.round(row.uncategorizedMinutes * 100) / 100;

      activeMinutes += row.activeMinutes;
      idleMinutes += row.idleMinutes;
      breakMinutes += row.breakMinutes;
      productiveMinutes += row.productiveMinutes;
      nonProductiveMinutes += row.nonProductiveMinutes;
      uncategorizedMinutes += row.uncategorizedMinutes;
      employees.push(row);
    }

    const totalWorkingMinutes = Math.round((activeMinutes + idleMinutes) * 100) / 100;
    const totalAllMinutes = Math.round((totalWorkingMinutes + breakMinutes) * 100) / 100;
    const totalAppMinutes = Math.round((productiveMinutes + nonProductiveMinutes + uncategorizedMinutes) * 100) / 100;

    const pct = (val, total) => (total > 0 ? Math.round((val / total) * 1000) / 10 : 0);

    res.json({
      success: true,
      data: {
        year,
        month,
        workSummary: {
          activeMinutes: Math.round(activeMinutes * 100) / 100,
          idleMinutes: Math.round(idleMinutes * 100) / 100,
          breakMinutes: Math.round(breakMinutes * 100) / 100,
          totalWorkingMinutes,
          totalAllMinutes,
          activePercent: pct(activeMinutes, totalAllMinutes),
          idlePercent: pct(idleMinutes, totalAllMinutes),
          breakPercent: pct(breakMinutes, totalAllMinutes),
          excludedLegacyCount,
        },
        appSummary: {
          productiveMinutes: Math.round(productiveMinutes * 100) / 100,
          nonProductiveMinutes: Math.round(nonProductiveMinutes * 100) / 100,
          uncategorizedMinutes: Math.round(uncategorizedMinutes * 100) / 100,
          totalMinutes: totalAppMinutes,
          productivePercent: pct(productiveMinutes, totalAppMinutes),
          nonProductivePercent: pct(nonProductiveMinutes, totalAppMinutes),
          uncategorizedPercent: pct(uncategorizedMinutes, totalAppMinutes),
        },
        employees,
      },
    });
  } catch (error) {
    console.error('[DEBUG] Error fetching team analytics:', error);
    res.status(500).json({ success: false, message: 'Server error fetching team analytics' });
  }
};

module.exports = {
  getDashboardSummary,
  getTeamMembers,
  getTeamAttendance,
  getTeamWorkSessions,
  getTeamCurrentActivity,
  getTeamReports,
  getLiveTeamActivities,
  getTeamAppActivity,
  getTeamAnalytics
};
