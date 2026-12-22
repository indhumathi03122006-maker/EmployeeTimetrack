const AppClassification = require('../models/AppClassification');
const AppUsageLog = require('../models/AppUsageLog');

const VALID_CLASSIFICATIONS = ['Productive', 'Non-Productive', 'Uncategorized'];

// GET /api/admin/app-classifications
const listClassifications = async (req, res) => {
  try {
    const [classifications, detectedApps] = await Promise.all([
      AppClassification.find().sort({ appName: 1 }).lean(),
      AppUsageLog.aggregate([
        {
          $group: {
            _id: '$normalizedAppName',
            appName: { $first: '$appName' },
            totalDuration: { $sum: '$duration' },
          },
        },
        { $sort: { appName: 1 } },
      ]),
    ]);

    const classMap = new Map();
    for (const item of classifications) {
      classMap.set(item.normalizedAppName, item);
    }

    const merged = classifications.map((item) => ({
      _id: item._id,
      appName: item.appName,
      normalizedAppName: item.normalizedAppName,
      classification: item.classification,
      isSaved: true,
    }));

    for (const det of detectedApps) {
      if (det._id && !classMap.has(det._id)) {
        merged.push({
          _id: null,
          appName: det.appName,
          normalizedAppName: det._id,
          classification: 'Uncategorized',
          isSaved: false,
        });
      }
    }

    merged.sort((a, b) => a.appName.localeCompare(b.appName));

    res.json({
      success: true,
      data: merged,
    });
  } catch (error) {
    console.error('[AppClassification] Error listing classifications:', error);
    res.status(500).json({ success: false, message: 'Server error listing application classifications' });
  }
};

// POST /api/admin/app-classifications
const createClassification = async (req, res) => {
  try {
    const { appName, classification } = req.body;

    if (!appName || typeof appName !== 'string' || !appName.trim()) {
      return res.status(400).json({ success: false, message: 'Application name is required' });
    }

    const resolvedClassification = classification || 'Uncategorized';
    if (!VALID_CLASSIFICATIONS.includes(resolvedClassification)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid classification. Must be Productive, Non-Productive, or Uncategorized',
      });
    }

    const trimmedName = appName.trim();
    const normalized = trimmedName.toLowerCase();

    const existing = await AppClassification.findOne({ normalizedAppName: normalized });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Classification for "${trimmedName}" already exists`,
      });
    }

    const created = await AppClassification.create({
      appName: trimmedName,
      normalizedAppName: normalized,
      classification: resolvedClassification,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    res.status(201).json({
      success: true,
      data: created,
    });
  } catch (error) {
    console.error('[AppClassification] Error creating classification:', error);
    res.status(500).json({ success: false, message: 'Server error creating application classification' });
  }
};

// PUT /api/admin/app-classifications/:id
const updateClassification = async (req, res) => {
  try {
    const { id } = req.params;
    const { appName, classification } = req.body;

    if (classification && !VALID_CLASSIFICATIONS.includes(classification)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid classification. Must be Productive, Non-Productive, or Uncategorized',
      });
    }

    const existing = await AppClassification.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Application classification not found' });
    }

    if (appName && typeof appName === 'string' && appName.trim()) {
      const trimmedName = appName.trim();
      const normalized = trimmedName.toLowerCase();
      if (normalized !== existing.normalizedAppName) {
        const duplicate = await AppClassification.findOne({ normalizedAppName: normalized });
        if (duplicate) {
          return res.status(409).json({
            success: false,
            message: `Classification for "${trimmedName}" already exists`,
          });
        }
        existing.appName = trimmedName;
        existing.normalizedAppName = normalized;
      }
    }

    if (classification) {
      existing.classification = classification;
    }
    existing.updatedBy = req.user._id;

    await existing.save();

    res.json({
      success: true,
      data: existing,
    });
  } catch (error) {
    console.error('[AppClassification] Error updating classification:', error);
    res.status(500).json({ success: false, message: 'Server error updating application classification' });
  }
};

module.exports = {
  listClassifications,
  createClassification,
  updateClassification,
};
