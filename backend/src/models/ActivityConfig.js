const mongoose = require('mongoose');

const activityConfigSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Activity name is required'],
      trim: true,
      unique: true,
    },
    category: {
      type: String,
      enum: ['Break', 'Official Work Activity'],
      required: [true, 'Activity category is required'],
    },
    allowedDuration: {
      type: Number,
      required: [true, 'Allowed duration (in minutes) is required'],
      min: [1, 'Allowed duration must be at least 1 minute'],
    },
    durationType: {
      type: String,
      enum: ['Everyday', 'Assign'],
      default: 'Everyday',
    },
    durationValue: {
      type: Number,
      min: [1, 'Duration value must be at least 1'],
      default: null,
    },
    durationUnit: {
      type: String,
      enum: ['Minutes', 'Hours', 'Days'],
      default: 'Minutes',
    },
    assignedAt: {
      type: Date,
      default: null,
    },
    employeeAssignments: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        assignedAt: {
          type: Date,
          required: true,
        },
        expiresAt: {
          type: Date,
          required: true,
        },
      },
    ],
    scheduledStartTime: {
      type: String,
      default: null,
      match: [/^\d{2}:\d{2}$/, 'scheduledStartTime must be in HH:mm format'],
    },
    scheduledEndTime: {
      type: String,
      default: null,
      match: [/^\d{2}:\d{2}$/, 'scheduledEndTime must be in HH:mm format'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    applicableDepartments: {
      type: [String],
      default: [],
    },
    applicableEmployees: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const ActivityConfig = mongoose.model('ActivityConfig', activityConfigSchema);

module.exports = ActivityConfig;
