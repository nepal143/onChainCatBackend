const mongoose = require('mongoose');

const highScoreSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  walletAddress: {
    type: String,
    required: true
  },
  score: {
    type: Number,
    required: true,
    min: 0
  },
  gameSession: {
    type: String,
    required: true
  },
  gameData: {
    level: Number,
    timeCompleted: Number,
    coinsCollected: Number,
    livesUsed: Number,
    powerUpsUsed: [String]
  },
  verificationHash: {
    type: String,
    required: true
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Index for faster queries
highScoreSchema.index({ userId: 1, score: -1 });
highScoreSchema.index({ score: -1 });
highScoreSchema.index({ createdAt: -1 });

module.exports = mongoose.model('HighScore', highScoreSchema);
