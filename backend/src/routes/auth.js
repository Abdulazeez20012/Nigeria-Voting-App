const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const { PrismaClient } = require('@prisma/client');
const { body, validationResult } = require('express-validator');

const router = express.Router();
const prisma = new PrismaClient();

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET || 'fallback-secret-key',
    { expiresIn: '24h' }
  );
};

// Register voter with NIN validation
router.post('/register', [
  body('nin').isLength({ min: 11, max: 11 }).withMessage('NIN must be 11 digits'),
  body('voterId').isLength({ min: 12, max: 12 }).withMessage('Voter ID must be 12 digits'),
  body('email').isEmail().withMessage('Valid email required'),
  body('phone').isMobilePhone().withMessage('Valid phone number required'),
  body('pin').isLength({ min: 4, max: 6 }).withMessage('PIN must be 4-6 digits')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { nin, voterId, firstName, lastName, email, phone, dateOfBirth, state, lga, ward, pollingUnit, pin } = req.body;

    // Check if user already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { nin },
          { voterId },
          { email },
          { phone }
        ]
      }
    });

    if (existingUser) {
      return res.status(400).json({ error: 'User already exists with provided details' });
    }

    // Hash PIN
    const pinHash = await bcrypt.hash(pin, 12);

    // Generate 2FA secret
    const twoFactorSecret = speakeasy.generateSecret({
      name: `Nigeria Voting - ${email}`
    });

    const user = await prisma.user.create({
      data: {
        nin,
        voterId,
        firstName,
        lastName,
        email,
        phone,
        dateOfBirth: new Date(dateOfBirth),
        state,
        lga,
        ward,
        pollingUnit,
        pinHash,
        twoFactorSecret: twoFactorSecret.base32,
        isVerified: false,
        isRegistered: true
      }
    });

    // Generate QR code for 2FA
    const qrCodeUrl = await QRCode.toDataURL(twoFactorSecret.otpauth_url);

    res.status(201).json({
      message: 'Registration successful. Please verify your account.',
      userId: user.id,
      qrCode: qrCodeUrl,
      secret: twoFactorSecret.base32
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login with PIN and 2FA
router.post('/login', [
  body('identifier').notEmpty().withMessage('NIN, Voter ID, or email required'),
  body('pin').isLength({ min: 4, max: 6 }).withMessage('PIN required'),
  body('totp').isLength({ min: 6, max: 6 }).withMessage('2FA code required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { identifier, pin, totp } = req.body;

    // Find user by NIN, Voter ID, or email
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { nin: identifier },
          { voterId: identifier },
          { email: identifier }
        ]
      }
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Verify PIN
    const isPinValid = await bcrypt.compare(pin, user.pinHash);
    if (!isPinValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Verify 2FA code
    const isTotpValid = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: 'base32',
      token: totp,
      window: 1
    });

    if (!isTotpValid) {
      return res.status(401).json({ error: 'Invalid 2FA code' });
    }

    // Generate token
    const token = generateToken(user.id);

    // Create session
    await prisma.session.create({
      data: {
        userId: user.id,
        token,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
      }
    });

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        isVerified: user.isVerified 
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Verify 2FA setup
router.post('/verify-2fa', [
  body('userId').notEmpty().withMessage('User ID required'),
  body('totp').isLength({ min: 6, max: 6 }).withMessage('2FA code required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { userId, totp } = req.body;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isTotpValid = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: 'base32',
      token: totp,
      window: 1
    });

    if (!isTotpValid) {
      return res.status(400).json({ error: 'Invalid 2FA code' });
    }

    // Mark user as verified
    await prisma.user.update({
      where: { id: userId },
      data: { isVerified: true }
    });

    res.json({ message: '2FA verification successful. Account is now verified.' });

  } catch (error) {
    console.error('2FA verification error:', error);
    res.status(500).json({ error: '2FA verification failed' });
  }
});

// Logout
router.post('/logout', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (token) {
      await prisma.session.deleteMany({
        where: { token }
      });
    }

    res.json({ message: 'Logout successful' });

  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
});

module.exports = router;
