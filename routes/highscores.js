const express = require('express');
const crypto = require('crypto');
const HighScore = require('../models/HighScore');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Submit high score
router.post('/submit', auth, async (req, res) => {
  try {
    const { score, gameSession, gameData, timestamp } = req.body;

    if (!score || !gameSession || typeof score !== 'number' || score < 0) {
      return res.status(400).json({ error: 'Valid score and game session are required' });
    }

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Generate verification hash
    const verificationData = `${user.walletAddress}-${gameSession}-${score}-${timestamp}`;
    const verificationHash = crypto.createHash('sha256').update(verificationData).digest('hex');

    // Create high score entry
    const highScore = new HighScore({
      userId: user._id,
      walletAddress: user.walletAddress,
      score: score,
      gameSession: gameSession,
      gameData: gameData || {},
      verificationHash: verificationHash,
      isVerified: true // Auto-verify for now, implement proper verification later
    });

    await highScore.save();

    // Update user's total score if this is their best score
    const userBestScore = await HighScore.findOne({ userId: user._id }).sort({ score: -1 });
    if (userBestScore && userBestScore.score === score) {
      user.totalScore = Math.max(user.totalScore, score);
      await user.save();
    }

    res.json({
      message: 'High score submitted successfully',
      scoreId: highScore._id,
      rank: await calculateRank(score),
      isNewBest: userBestScore && userBestScore.score === score
    });
  } catch (error) {
    console.error('High score submission error:', error);
    res.status(500).json({ error: 'Failed to submit high score' });
  }
});

// Get leaderboard
router.get('/leaderboard', async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get top scores with user info
    const topScores = await HighScore.aggregate([
      { $match: { isVerified: true } },
      { $sort: { score: -1, createdAt: 1 } },
      { $group: {
        _id: '$userId',
        bestScore: { $first: '$score' },
        walletAddress: { $first: '$walletAddress' },
        createdAt: { $first: '$createdAt' }
      }},
      { $sort: { bestScore: -1 } },
      { $skip: skip },
      { $limit: parseInt(limit) },
      { $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'user'
      }},
      { $unwind: '$user' },
      { $project: {
        score: '$bestScore',
        username: '$user.username',
        walletAddress: '$walletAddress',
        createdAt: '$createdAt'
      }}
    ]);

    // Add rank numbers
    const rankedScores = topScores.map((score, index) => ({
      ...score,
      rank: skip + index + 1
    }));

    res.json({
      leaderboard: rankedScores,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('Leaderboard fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

// Get user's high scores
router.get('/user-scores', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const userScores = await HighScore.find({ userId: req.user.userId })
      .sort({ score: -1, createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('score gameData createdAt isVerified');

    const totalScores = await HighScore.countDocuments({ userId: req.user.userId });
    const bestScore = userScores.length > 0 ? userScores[0].score : 0;

    res.json({
      scores: userScores,
      totalScores: totalScores,
      bestScore: bestScore,
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('User scores fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch user scores' });
  }
});

// Helper function to calculate rank
async function calculateRank(score) {
  try {
    const betterScores = await HighScore.aggregate([
      { $match: { isVerified: true } },
      { $group: {
        _id: '$userId',
        bestScore: { $max: '$score' }
      }},
      { $match: { bestScore: { $gt: score } } },
      { $count: 'count' }
    ]);

    return betterScores.length > 0 ? betterScores[0].count + 1 : 1;
  } catch (error) {
    console.error('Rank calculation error:', error);
    return null;
  }
}

module.exports = router;
