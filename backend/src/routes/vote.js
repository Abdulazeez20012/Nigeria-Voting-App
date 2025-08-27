const express = require('express');
const crypto = require('crypto');
const { PrismaClient } = require('@prisma/client');
const { body, validationResult } = require('express-validator');
const Web3 = require('web3');

const router = express.Router();
const prisma = new PrismaClient();

// Blockchain setup  i am simplifying this for demo (az)
const web3 = new Web3(process.env.BLOCKCHAIN_RPC || 'http://localhost:8545');

// Middleware to verify voter authentication and eligibility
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

    if (!session.user.isVerified) {
      return res.status(403).json({ error: 'Account not verified' });
    }

    req.user = session.user;
    next();
  } catch (error) {
    console.error('Voter verification error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
};

// Get active elections
router.get('/elections', verifyVoter, async (req, res) => {
  try {
    const currentDate = new Date();
    
    const elections = await prisma.election.findMany({
      where: {
        startDate: { lte: currentDate },
        endDate: { gte: currentDate },
        isActive: true
      },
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
      }
    });

    res.json({ elections });
  } catch (error) {
    console.error('Get elections error:', error);
    res.status(500).json({ error: 'Failed to fetch elections' });
  }
});

// Cast a vote
router.post('/cast', [
  verifyVoter,
  body('electionId').notEmpty().withMessage('Election ID required'),
  body('positionId').notEmpty().withMessage('Position ID required'),
  body('candidateId').notEmpty().withMessage('Candidate ID required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { electionId, positionId, candidateId } = req.body;
    const userId = req.user.id;

    // Check if election is active
    const election = await prisma.election.findFirst({
      where: {
        id: electionId,
        isActive: true,
        startDate: { lte: new Date() },
        endDate: { gte: new Date() }
      }
    });

    if (!election) {
      return res.status(400).json({ error: 'Election is not active' });
    }

    // Check if voter has already voted in this election for this position
    const existingVote = await prisma.vote.findFirst({
      where: {
        userId,
        electionId,
        positionId
      }
    });

    if (existingVote) {
      return res.status(400).json({ error: 'You have already voted for this position' });
    }

    // Verify candidate exists in this position
    const candidate = await prisma.candidate.findFirst({
      where: {
        id: candidateId,
        positionId
      }
    });

    if (!candidate) {
      return res.status(400).json({ error: 'Invalid candidate for this position' });
    }

    // Create vote hash for blockchain
    const voteData = {
      userId,
      electionId,
      positionId,
      candidateId,
      timestamp: new Date().toISOString()
    };

    const voteHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(voteData))
      .digest('hex');

    // Store vote in database
    const vote = await prisma.vote.create({
      data: {
        userId,
        electionId,
        positionId,
        candidateId,
        voteHash
      }
    });

    // Simulate blockchain transaction (in production, this would interact with real blockchain)
    const blockchainTx = `0x${crypto.randomBytes(32).toString('hex')}`;
    
    await prisma.blockchain.create({
      data: {
        voteHash,
        transaction: blockchainTx,
        blockNumber: Math.floor(Math.random() * 1000000) + 1
      }
    });

    // Update vote with blockchain info
    await prisma.vote.update({
      where: { id: vote.id },
      data: {
        blockchainTx,
        isVerified: true
      }
    });

    // Generate vote receipt
    const receipt = {
      voteId: vote.id,
      election: election.title,
      position: candidate.position.title,
      candidate: candidate.name,
      party: candidate.party,
      timestamp: vote.timestamp,
      voteHash,
      blockchainTx,
      verificationUrl: `${process.env.FRONTEND_URL}/verify/${voteHash}`
    };

    res.status(201).json({
      message: 'Vote cast successfully',
      receipt
    });

  } catch (error) {
    console.error('Vote casting error:', error);
    res.status(500).json({ error: 'Failed to cast vote' });
  }
});

// Get vote history for user
router.get('/history', verifyVoter, async (req, res) => {
  try {
    const votes = await prisma.vote.findMany({
      where: { userId: req.user.id },
      include: {
        election: {
          select: { title: true }
        },
        position: {
          select: { title: true }
        },
        candidate: {
          select: { name: true, party: true }
        }
      },
      orderBy: { timestamp: 'desc' }
    });

    res.json({ votes });
  } catch (error) {
    console.error('Get vote history error:', error);
    res.status(500).json({ error: 'Failed to fetch vote history' });
  }
});

// Verify vote on blockchain
router.get('/verify/:voteHash', async (req, res) => {
  try {
    const { voteHash } = req.params;

    const blockchainRecord = await prisma.blockchain.findUnique({
      where: { voteHash },
      include: {
        vote: {
          include: {
            election: { select: { title: true } },
            position: { select: { title: true } },
            candidate: { select: { name: true, party: true } }
          }
        }
      }
    });

    if (!blockchainRecord) {
      return res.status(404).json({ error: 'Vote not found on blockchain' });
    }

    res.json({
      verified: true,
      voteHash: blockchainRecord.voteHash,
      transaction: blockchainRecord.transaction,
      blockNumber: blockchainRecord.blockNumber,
      timestamp: blockchainRecord.timestamp,
      election: blockchainRecord.vote.election.title,
      position: blockchainRecord.vote.position.title,
      candidate: blockchainRecord.vote.candidate.name,
      party: blockchainRecord.vote.candidate.party
    });

  } catch (error) {
    console.error('Vote verification error:', error);
    res.status(500).json({ error: 'Failed to verify vote' });
  }
});

module.exports = router;
