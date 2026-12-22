const mongoose = require('mongoose');

const appUsageLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    attendance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Attendance',
      required: true,
    },
    workSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkSession',
      required: true,
    },
    appName: {
      type: String,
      required: true,
      trim: true,
    },
    normalizedAppName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    startTime: {
      type: Date,
      required: true,
    },
    endTime: {
      type: Date,
      default: null,
    },
    duration: {
      type: Number,
      default: 0,
      min: 0,
    },
    classificationRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AppClassification',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

appUsageLogSchema.index({ user: 1, startTime: -1 });
appUsageLogSchema.index({ attendance: 1 });
appUsageLogSchema.index({ workSession: 1 });
appUsageLogSchema.index({ normalizedAppName: 1 });

module.exports = mongoose.model('AppUsageLog', appUsageLogSchema);
