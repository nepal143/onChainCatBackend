const express = require('express');
const crypto = require('crypto');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Verify user for game (called from Unity game via postMessage)
router.post('/verify-user', auth, async (req, res) => {
  try {
    const { gameSession, timestamp } = req.body;

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Generate verification hash
    const verificationData = `${user.walletAddress}-${gameSession}-${timestamp}`;
    const verificationHash = crypto.createHash('sha256').update(verificationData).digest('hex');

    res.json({
      verified: true,
      userId: user._id,
      username: user.username,
      walletAddress: user.walletAddress,
      verificationHash,
      gameSession
    });
  } catch (error) {
    console.error('User verification error:', error);
    res.status(500).json({ error: 'Failed to verify user' });
  }
});

// Start game session
router.post('/start-session', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Generate unique session ID
    const sessionId = crypto.randomBytes(16).toString('hex');
    const timestamp = Date.now();

    res.json({
      sessionId,
      timestamp,
      userId: user._id,
      username: user.username,
      walletAddress: user.walletAddress
    });
  } catch (error) {
    console.error('Session start error:', error);
    res.status(500).json({ error: 'Failed to start game session' });
  }
});

// End game session and validate
router.post('/end-session', auth, async (req, res) => {
  try {
    const { sessionId, finalScore, gameData } = req.body;

    if (!sessionId || typeof finalScore !== 'number') {
      return res.status(400).json({ error: 'Session ID and final score are required' });
    }

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update user stats
    user.gamesPlayed += 1;
    if (finalScore > 0) {
      user.totalScore += finalScore;
    }

    await user.save();

    res.json({
      message: 'Game session ended successfully',
      newTotalScore: user.totalScore,
      gamesPlayed: user.gamesPlayed,
      sessionScore: finalScore
    });
  } catch (error) {
    console.error('Session end error:', error);
    res.status(500).json({ error: 'Failed to end game session' });
  }
});

// Get game configuration
router.get('/config', auth, async (req, res) => {
  try {
    res.json({
      gameUrl: 'https://your-unity-game-url.itch.io', // Replace with your actual Unity game URL
      gameTitle: 'Somania Blockchain Cat Game',
      version: '1.0.0',
      features: {
        scoreTracking: true,
        achievements: true,
        leaderboard: true
      }
    });
  } catch (error) {
    console.error('Game config error:', error);
    res.status(500).json({ error: 'Failed to fetch game configuration' });
  }
});

module.exports = router;
