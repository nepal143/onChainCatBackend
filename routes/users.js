const express = require('express');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Get user profile
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-verificationToken');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      id: user._id,
      walletAddress: user.walletAddress,
      username: user.username,
      email: user.email,
      profileImage: user.profileImage,
      totalScore: user.totalScore,
      gamesPlayed: user.gamesPlayed,
      achievements: user.achievements,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt
    });
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Update user profile
router.put('/profile', auth, async (req, res) => {
  try {
    const { username, email, profileImage } = req.body;
    const user = await User.findById(req.user.userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update allowed fields
    if (username && username !== user.username) {
      // Check if username is already taken
      const existingUser = await User.findOne({ username, _id: { $ne: user._id } });
      if (existingUser) {
        return res.status(400).json({ error: 'Username already taken' });
      }
      user.username = username;
    }

    if (email !== undefined) user.email = email;
    if (profileImage !== undefined) user.profileImage = profileImage;

    await user.save();

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        walletAddress: user.walletAddress,
        username: user.username,
        email: user.email,
        profileImage: user.profileImage,
        totalScore: user.totalScore,
        gamesPlayed: user.gamesPlayed
      }
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Get user stats/dashboard data
router.get('/stats', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get recent high scores
    const HighScore = require('../models/HighScore');
    const recentScores = await HighScore.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(10);

    // Get rank (simplified)
    const betterScores = await User.countDocuments({ totalScore: { $gt: user.totalScore } });
    const rank = betterScores + 1;

    res.json({
      totalScore: user.totalScore,
      gamesPlayed: user.gamesPlayed,
      achievements: user.achievements,
      rank: rank,
      recentScores: recentScores.map(score => ({
        score: score.score,
        createdAt: score.createdAt,
        gameData: score.gameData
      }))
    });
  } catch (error) {
    console.error('Stats fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

module.exports = router;
