const express = require('express');
const { isEphemeralSigningKey, getPublicJwks } = require('../utils/a2aSigning');
const { buildPlatformAgentCard } = require('../services/a2aCardService');

const router = express.Router();

const resolveDiscoveryCacheControl = () =>
  isEphemeralSigningKey() ? 'no-store' : 'public, max-age=60, must-revalidate';

const handlePlatformAgentCard = async (req, res, next) => {
  try {
    const signedCard = await buildPlatformAgentCard(req);
    res.setHeader('Cache-Control', resolveDiscoveryCacheControl());
    return res.status(200).json(signedCard);
  } catch (err) {
    return next(err);
  }
};

router.get('/agent-card.json', handlePlatformAgentCard);
router.get('/agent.json', handlePlatformAgentCard);

router.get('/jwks.json', (_req, res) => {
  res.setHeader('Cache-Control', resolveDiscoveryCacheControl());
  return res.status(200).json(getPublicJwks());
});

module.exports = router;
