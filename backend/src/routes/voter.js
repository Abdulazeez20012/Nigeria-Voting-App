const express = require('express');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { body, validationResult } = require('express-validator');

const router = express.Router();
const prisma = new PrismaClient();

// Middleware to verify voter authentication
const verifyVoter = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const session = await prisma.session.findFirst({
      where: { token },
      include: { user: true }
    });

    if (!session || new Date() > session.expiresAt) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    req.user = session.user;
    next();
  } catch (error) {
    console.error('Voter verification error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
};

// Get voter profile
router.get('/profile', verifyVoter, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        nin: true,
        voterId: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        dateOfBirth: true,
        state: true,
        lga: true,
        ward: true,
        pollingUnit: true,
        isVerified: true,
        isRegistered: true,
        createdAt: true
      }
    });

    res.json({ user });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Update voter profile
router.put('/profile', [
  verifyVoter,
  body('email').optional().isEmail().withMessage('Valid email required'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { firstName, lastName, email, phone, state, lga, ward, pollingUnit } = req.body;

    // Check if email is already taken by another user
    if (email && email !== req.user.email) {
      const existingUser = await prisma.user.findFirst({
        where: {
          email,
          NOT: { id: req.user.id }
        }
      });

      if (existingUser) {
        return res.status(400).json({ error: 'Email already taken' });
      }
    }

    // Check if phone is already taken by another user
    if (phone && phone !== req.user.phone) {
      const existingUser = await prisma.user.findFirst({
        where: {
          phone,
          NOT: { id: req.user.id }
        }
      });

      if (existingUser) {
        return res.status(400).json({ error: 'Phone number already taken' });
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(firstName && { firstName }),
        ...(lastName && { lastName }),
        ...(email && { email }),
        ...(phone && { phone }),
        ...(state && { state }),
        ...(lga && { lga }),
        ...(ward && { ward }),
        ...(pollingUnit && { pollingUnit })
      },
      select: {
        id: true,
        nin: true,
        voterId: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        dateOfBirth: true,
        state: true,
        lga: true,
        ward: true,
        pollingUnit: true,
        isVerified: true,
        isRegistered: true
      }
    });

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser
    });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Change PIN
router.put('/change-pin', [
  verifyVoter,
  body('currentPin').isLength({ min: 4, max: 6 }).withMessage('Current PIN required'),
  body('newPin').isLength({ min: 4, max: 6 }).withMessage('New PIN must be 4-6 digits')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { currentPin, newPin } = req.body;

    // Verify current PIN
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const isCurrentPinValid = await bcrypt.compare(currentPin, user.pinHash);

    if (!isCurrentPinValid) {
      return res.status(400).json({ error: 'Current PIN is incorrect' });
    }

    // Hash new PIN
    const newPinHash = await bcrypt.hash(newPin, 12);

    await prisma.user.update({
      where: { id: req.user.id },
      data: { pinHash: newPinHash }
    });

    res.json({ message: 'PIN changed successfully' });

  } catch (error) {
    console.error('Change PIN error:', error);
    res.status(500).json({ error: 'Failed to change PIN' });
  }
});

// Get voting statistics
router.get('/stats', verifyVoter, async (req, res) => {
  try {
    const totalVotes = await prisma.vote.count({
      where: { userId: req.user.id }
    });

    const recentVotes = await prisma.vote.findMany({
      where: { userId: req.user.id },
      include: {
        election: { select: { title: true } },
        position: { select: { title: true } },
        candidate: { select: { name: true, party: true } }
      },
      orderBy: { timestamp: 'desc' },
      take: 5
    });

    const electionParticipation = await prisma.vote.groupBy({
      by: ['electionId'],
      where: { userId: req.user.id },
      _count: { id: true }
    });

    res.json({
      totalVotes,
      recentVotes,
      electionParticipation: electionParticipation.length
    });

  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Check voter eligibility for an election
router.get('/eligibility/:electionId', verifyVoter, async (req, res) => {
  try {
    const { electionId } = req.params;

    const election = await prisma.election.findUnique({
      where: { id: electionId },
      include: {
        positions: true
      }
    });

    if (!election) {
      return res.status(404).json({ error: 'Election not found' });
    }

    // Check if election is active
    const currentDate = new Date();
    const isElectionActive = election.isActive && 
                            currentDate >= election.startDate && 
                            currentDate <= election.endDate;

    // Check if voter has already voted in any position in this election
    const existingVotes = await prisma.vote.findMany({
      where: {
        userId: req.user.id,
        electionId
      }
    });

    const votedPositions = existingVotes.map(vote => vote.positionId);
    const availablePositions = election.positions.filter(
      position => !votedPositions.includes(position.id)
    );

    res.json({
      isEligible: isElectionActive && availablePositions.length > 0,
      isElectionActive,
      votedPositions: votedPositions.length,
      availablePositions: availablePositions.length,
      election: {
        title: election.title,
        startDate: election.startDate,
        endDate: election.endDate
      }
    });

  } catch (error) {
    console.error('Check eligibility error:', error);
    res.status(500).json({ error: 'Failed to check eligibility' });
  }
});

module.exports = router;
