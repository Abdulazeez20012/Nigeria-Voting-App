const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { body, validationResult } = require('express-validator');

const router = express.Router();
const prisma = new PrismaClient();

// Get all elections (public endpoint)
router.get('/', async (req, res) => {
  try {
    const { status = 'all' } = req.query;
    const currentDate = new Date();

    let whereClause = {};

    switch (status) {
      case 'active':
        whereClause = {
          isActive: true,
          startDate: { lte: currentDate },
          endDate: { gte: currentDate }
        };
        break;
      case 'upcoming':
        whereClause = {
          isActive: true,
          startDate: { gt: currentDate }
        };
        break;
      case 'completed':
        whereClause = {
          endDate: { lt: currentDate }
        };
        break;
      case 'inactive':
        whereClause = { isActive: false };
        break;
    }

    const elections = await prisma.election.findMany({
      where: whereClause,
      include: {
        positions: {
          include: {
            candidates: {
              select: {
                id: true,
                name: true,
                party: true,
                photoUrl: true
              }
            }
          }
        }
      },
      orderBy: { startDate: 'desc' }
    });

    res.json({ elections });
  } catch (error) {
    console.error('Get elections error:', error);
    res.status(500).json({ error: 'Failed to fetch elections' });
  }
});

// Get specific election details
router.get('/:electionId', async (req, res) => {
  try {
    const { electionId } = req.params;

    const election = await prisma.election.findUnique({
      where: { id: electionId },
      include: {
        positions: {
          include: {
            candidates: {
              select: {
                id: true,
                name: true,
                party: true,
                photoUrl: true,
                createdAt: true
              }
            }
          }
        }
      }
    });

    if (!election) {
      return res.status(404).json({ error: 'Election not found' });
    }

    res.json({ election });
  } catch (error) {
    console.error('Get election error:', error);
    res.status(500).json({ error: 'Failed to fetch election' });
  }
});

// Get election results (public, but only after election ends)
router.get('/:electionId/results', async (req, res) => {
  try {
    const { electionId } = req.params;

    const election = await prisma.election.findUnique({
      where: { id: electionId }
    });

    if (!election) {
      return res.status(404).json({ error: 'Election not found' });
    }

    // Check if election has ended
    const currentDate = new Date();
    if (currentDate < election.endDate) {
      return res.status(403).json({ error: 'Election results are not available yet' });
    }

    // Get results with vote counts
    const results = await prisma.position.findMany({
      where: { electionId },
      include: {
        candidates: {
          include: {
            _count: {
              select: { votes: true }
            }
          }
        }
      }
    });

    // Format results
    const formattedResults = results.map(position => ({
      position: position.title,
      totalVotes: position.candidates.reduce((sum, candidate) => sum + candidate._count.votes, 0),
      candidates: position.candidates.map(candidate => ({
        id: candidate.id,
        name: candidate.name,
        party: candidate.party,
        votes: candidate._count.votes,
        percentage: position.candidates.reduce((sum, c) => sum + c._count.votes, 0) > 0 
          ? ((candidate._count.votes / position.candidates.reduce((sum, c) => sum + c._count.votes, 0)) * 100).toFixed(2)
          : 0
      })).sort((a, b) => b.votes - a.votes)
    }));

    res.json({
      election: {
        title: election.title,
        startDate: election.startDate,
        endDate: election.endDate,
        totalVotes: formattedResults.reduce((sum, position) => sum + position.totalVotes, 0)
      },
      results: formattedResults
    });

  } catch (error) {
    console.error('Get results error:', error);
    res.status(500).json({ error: 'Failed to fetch results' });
  }
});

// Get election statistics
router.get('/:electionId/stats', async (req, res) => {
  try {
    const { electionId } = req.params;

    const election = await prisma.election.findUnique({
      where: { id: electionId }
    });

    if (!election) {
      return res.status(404).json({ error: 'Election not found' });
    }

    // Get total registered voters
    const totalVoters = await prisma.user.count({
      where: { isVerified: true, isRegistered: true }
    });

    // Get total votes cast in this election
    const totalVotes = await prisma.vote.count({
      where: { electionId }
    });

    // Get votes by position
    const votesByPosition = await prisma.position.findMany({
      where: { electionId },
      include: {
        _count: {
          select: { votes: true }
        },
        candidates: {
          include: {
            _count: {
              select: { votes: true }
            }
          }
        }
      }
    });

    // Calculate voter turnout
    const voterTurnout = totalVoters > 0 ? ((totalVotes / totalVoters) * 100).toFixed(2) : 0;

    res.json({
      election: {
        title: election.title,
        startDate: election.startDate,
        endDate: election.endDate,
        isActive: election.isActive
      },
      statistics: {
        totalVoters,
        totalVotes,
        voterTurnout: `${voterTurnout}%`,
        positions: votesByPosition.map(position => ({
          position: position.title,
          totalVotes: position._count.votes,
          candidates: position.candidates.map(candidate => ({
            name: candidate.name,
            party: candidate.party,
            votes: candidate._count.votes
          }))
        }))
      }
    });

  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Get real-time election updates (WebSocket would be better for real-time)
router.get('/:electionId/live', async (req, res) => {
  try {
    const { electionId } = req.params;

    const election = await prisma.election.findUnique({
      where: { id: electionId }
    });

    if (!election) {
      return res.status(404).json({ error: 'Election not found' });
    }

    // Get recent votes (last 5 minutes)
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    
    const recentVotes = await prisma.vote.count({
      where: {
        electionId,
        timestamp: {
          gte: fiveMinutesAgo
        }
      }
    });

    // Get total votes
    const totalVotes = await prisma.vote.count({
      where: { electionId }
    });

    // Get votes by hour for the last 24 hours
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    const votesByHour = await prisma.vote.groupBy({
      by: ['timestamp'],
      where: {
        electionId,
        timestamp: {
          gte: twentyFourHoursAgo
        }
      },
      _count: {
        id: true
      }
    });

    res.json({
      election: election.title,
      recentActivity: {
        votesLast5Minutes: recentVotes,
        totalVotes,
        votesByHour: votesByHour.map(hour => ({
          hour: hour.timestamp.getHours(),
          votes: hour._count.id
        }))
      }
    });

  } catch (error) {
    console.error('Get live data error:', error);
    res.status(500).json({ error: 'Failed to fetch live data' });
  }
});

module.exports = router;
