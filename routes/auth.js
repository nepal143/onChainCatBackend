const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Register with wallet
router.post('/register', async (req, res) => {
  try {
    const { walletAddress, username, signature, message } = req.body;

    // Basic validation
    if (!walletAddress || !username) {
      return res.status(400).json({ error: 'Wallet address and username are required' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ walletAddress }, { username }]
    });

    if (existingUser) {
      return res.status(400).json({ error: 'User with this wallet or username already exists' });
    }

    // Create new user
    const user = new User({
      walletAddress: walletAddress.toLowerCase(),
      username
    });

    await user.save();

    // Generate JWT token
    const token = jwt.sign(
      { userId: user._id, walletAddress: user.walletAddress },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: {
        id: user._id,
        walletAddress: user.walletAddress,
        username: user.username,
        totalScore: user.totalScore,
        gamesPlayed: user.gamesPlayed
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Failed to register user' });
  }
});

// Login with wallet
router.post('/login', async (req, res) => {
  try {
    const { walletAddress, signature, message } = req.body;

    if (!walletAddress) {
      return res.status(400).json({ error: 'Wallet address is required' });
    }

    // Find user by wallet address
    const user = await User.findOne({ walletAddress: walletAddress.toLowerCase() });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update last login
    user.lastLoginAt = new Date();
    await user.save();

    // Generate JWT token
    const token = jwt.sign(
      { userId: user._id, walletAddress: user.walletAddress },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        walletAddress: user.walletAddress,
        username: user.username,
        totalScore: user.totalScore,
        gamesPlayed: user.gamesPlayed,
        achievements: user.achievements
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Failed to login' });
  }
});

// Verify token
router.get('/verify', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-verificationToken');
    res.json({
      valid: true,
      user: {
        id: user._id,
        walletAddress: user.walletAddress,
        username: user.username,
        totalScore: user.totalScore,
        gamesPlayed: user.gamesPlayed,
        achievements: user.achievements
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to verify token' });
  }
});

module.exports = router;
