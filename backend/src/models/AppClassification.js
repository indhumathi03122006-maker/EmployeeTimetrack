const mongoose = require('mongoose');

const appClassificationSchema = new mongoose.Schema(
  {
    appName: {
      type: String,
      required: [true, 'Application name is required'],
      trim: true,
    },
    normalizedAppName: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    classification: {
      type: String,
      enum: ['Productive', 'Non-Productive', 'Uncategorized'],
      default: 'Uncategorized',
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

appClassificationSchema.pre('validate', function () {
  if (this.appName) {
    this.normalizedAppName = this.appName.trim().toLowerCase();
  }
});

module.exports = mongoose.model('AppClassification', appClassificationSchema);
