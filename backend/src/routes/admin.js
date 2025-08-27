const express = require('express');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { body, validationResult } = require('express-validator');

const router = express.Router();
const prisma = new PrismaClient();

// Middleware to verify admin authentication
const verifyAdmin = async (req, res, next) => {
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

    // Check if user is admin (you might want to add an admin role to your User model)
    // For now, we'll use a simple check - in production, implement proper role-based access
    if (!session.user.email.includes('@admin.')) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    req.user = session.user;
    next();
  } catch (error) {
    console.error('Admin verification error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
};

// Create new election
router.post('/elections', [
  verifyAdmin,
  body('title').notEmpty().withMessage('Election title required'),
  body('description').notEmpty().withMessage('Election description required'),
  body('startDate').isISO8601().withMessage('Valid start date required'),
  body('endDate').isISO8601().withMessage('Valid end date required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { title, description, startDate, endDate } = req.body;

    const election = await prisma.election.create({
      data: {
        title,
        description,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        isActive: false
      }
    });

    res.status(201).json({
      message: 'Election created successfully',
      election
    });

  } catch (error) {
    console.error('Create election error:', error);
    res.status(500).json({ error: 'Failed to create election' });
  }
});

// Update election
router.put('/elections/:electionId', [
  verifyAdmin,
  body('title').optional().notEmpty().withMessage('Election title cannot be empty'),
  body('description').optional().notEmpty().withMessage('Election description cannot be empty')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { electionId } = req.params;
    const { title, description, startDate, endDate, isActive } = req.body;

    const election = await prisma.election.update({
      where: { id: electionId },
      data: {
        ...(title && { title }),
        ...(description && { description }),
        ...(startDate && { startDate: new Date(startDate) }),
        ...(endDate && { endDate: new Date(endDate) }),
        ...(isActive !== undefined && { isActive })
      }
    });

    res.json({
      message: 'Election updated successfully',
      election
    });

  } catch (error) {
    console.error('Update election error:', error);
    res.status(500).json({ error: 'Failed to update election' });
  }
});

// Add position to election
router.post('/elections/:electionId/positions', [
  verifyAdmin,
  body('title').notEmpty().withMessage('Position title required'),
  body('description').notEmpty().withMessage('Position description required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { electionId } = req.params;
    const { title, description } = req.body;

    const position = await prisma.position.create({
      data: {
        title,
        description,
        electionId
      }
    });

    res.status(201).json({
      message: 'Position added successfully',
      position
    });

  } catch (error) {
    console.error('Add position error:', error);
    res.status(500).json({ error: 'Failed to add position' });
  }
});

// Add candidate to position
router.post('/positions/:positionId/candidates', [
  verifyAdmin,
  body('name').notEmpty().withMessage('Candidate name required'),
  body('party').notEmpty().withMessage('Candidate party required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { positionId } = req.params;
    const { name, party, photoUrl } = req.body;

    const candidate = await prisma.candidate.create({
      data: {
        name,
        party,
        photoUrl,
        positionId
      }
    });

    res.status(201).json({
      message: 'Candidate added successfully',
      candidate
    });

  } catch (error) {
    console.error('Add candidate error:', error);
    res.status(500).json({ error: 'Failed to add candidate' });
  }
});

// Get system statistics
router.get('/stats', verifyAdmin, async (req, res) => {
  try {
    const [
      totalUsers,
      verifiedUsers,
      totalElections,
      activeElections,
      totalVotes,
      recentVotes
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isVerified: true } }),
      prisma.election.count(),
      prisma.election.count({ 
        where: { 
          isActive: true,
          startDate: { lte: new Date() },
          endDate: { gte: new Date() }
        }
      }),
      prisma.vote.count(),
      prisma.vote.count({
        where: {
          timestamp: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000)
          }
        }
      })
    ]);

    // Get votes by election
    const votesByElection = await prisma.election.findMany({
      include: {
        _count: {
          select: { votes: true }
        }
      }
    });

    // Get user registration trends (last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const registrationTrends = await prisma.user.groupBy({
      by: ['createdAt'],
      where: {
        createdAt: {
          gte: sevenDaysAgo
        }
      },
      _count: {
        id: true
      }
    });

    res.json({
      users: {
        total: totalUsers,
        verified: verifiedUsers,
        verificationRate: totalUsers > 0 ? ((verifiedUsers / totalUsers) * 100).toFixed(2) : 0
      },
      elections: {
        total: totalElections,
        active: activeElections
      },
      votes: {
        total: totalVotes,
        last24Hours: recentVotes,
        byElection: votesByElection.map(election => ({
          election: election.title,
          votes: election._count.votes
        }))
      },
      trends: {
        registrations: registrationTrends.map(day => ({
          date: day.createdAt.toISOString().split('T')[0],
          count: day._count.id
        }))
      }
    });

  } catch (error) {
    console.error('Get admin stats error:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Get all users with pagination
router.get('/users', verifyAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '' } = req.query;
    const skip = (page - 1) * limit;

    const whereClause = search ? {
      OR: [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { nin: { contains: search } },
        { voterId: { contains: search } }
      ]
    } : {};

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where: whereClause,
        select: {
          id: true,
          nin: true,
          voterId: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          state: true,
          lga: true,
          isVerified: true,
          isRegistered: true,
          createdAt: true,
          _count: {
            select: { votes: true }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit)
      }),
      prisma.user.count({ where: whereClause })
    ]);

    res.json({
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get audit logs
router.get('/audit-logs', verifyAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20, action, resource } = req.query;
    const skip = (page - 1) * limit;

    const whereClause = {
      ...(action && { action }),
      ...(resource && { resource })
    };

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where: whereClause,
        include: {
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true
            }
          }
        },
        orderBy: { timestamp: 'desc' },
        skip,
        take: parseInt(limit)
      }),
      prisma.auditLog.count({ where: whereClause })
    ]);

    res.json({
      logs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Get audit logs error:', error);
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

// Export election results
router.get('/elections/:electionId/export', verifyAdmin, async (req, res) => {
  try {
    const { electionId } = req.params;
    const { format = 'json' } = req.query;

    const election = await prisma.election.findUnique({
      where: { id: electionId },
      include: {
        positions: {
          include: {
            candidates: {
              include: {
                _count: {
                  select: { votes: true }
                }
              }
            }
          }
        }
      }
    });

    if (!election) {
      return res.status(404).json({ error: 'Election not found' });
    }

    const results = election.positions.map(position => ({
      position: position.title,
      candidates: position.candidates.map(candidate => ({
        name: candidate.name,
        party: candidate.party,
        votes: candidate._count.votes
      })).sort((a, b) => b.votes - a.votes)
    }));

    if (format === 'csv') {
      // Generate CSV content
      let csvContent = 'Position,Candidate,Party,Votes\n';
      results.forEach(position => {
        position.candidates.forEach(candidate => {
          csvContent += `"${position.position}","${candidate.name}","${candidate.party}",${candidate.votes}\n`;
        });
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=election-${electionId}-results.csv`);
      res.send(csvContent);
    } else {
      res.json({
        election: election.title,
        results
      });
    }

  } catch (error) {
    console.error('Export results error:', error);
    res.status(500).json({ error: 'Failed to export results' });
  }
});

module.exports = router;
