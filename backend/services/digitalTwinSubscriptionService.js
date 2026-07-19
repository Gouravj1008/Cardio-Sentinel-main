const crypto = require('crypto');
const User = require('../models/User');

const PLANS = Object.freeze({
  free: {
    id: 'free',
    name: 'Explorer',
    monthlyPriceUsd: 0,
    monthlyTokens: 5,
    features: ['Digital twin status', 'Measured-data coverage', 'Limited forecast analyses']
  },
  clinical: {
    id: 'clinical',
    name: 'Clinical',
    monthlyPriceUsd: 49,
    monthlyTokens: 100,
    features: ['Forecast analysis', 'Medication simulations', 'Scenario comparison', 'JSON reports']
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    monthlyPriceUsd: 199,
    monthlyTokens: 1000,
    features: ['High-volume analyses', 'Team workflows', 'Priority support', 'Audit-ready token receipts']
  }
});

const TOKEN_COSTS = Object.freeze({
  forecast: 1,
  medicationSimulation: 2,
  scenarioComparison: 3,
  report: 1
});

function nextResetDate(from = new Date()) {
  return new Date(from.getFullYear(), from.getMonth() + 1, 1);
}

async function ensureSubscription(userId) {
  const user = await User.findById(userId);
  if (!user) throw new Error('Subscription account not found');

  const planId = PLANS[user.subscription?.plan] ? user.subscription.plan : 'free';
  const plan = PLANS[planId];
  const now = new Date();
  const tokenState = user.subscription?.analysisTokens;
  const resetAt = user.subscription?.analysisTokens?.resetAt;
  const requiresReset =
    !tokenState ||
    !Number.isFinite(Number(tokenState.remaining)) ||
    !resetAt ||
    new Date(resetAt) <= now;

  if (!user.subscription) user.subscription = {};
  user.subscription.plan = planId;
  user.subscription.status = user.subscription.status || 'active';

  if (requiresReset) {
    user.subscription.currentPeriodStart = now;
    user.subscription.currentPeriodEnd = nextResetDate(now);
    user.subscription.analysisTokens = {
      allowance: plan.monthlyTokens,
      remaining: plan.monthlyTokens,
      resetAt: nextResetDate(now)
    };
    await user.save();
  }

  return { user, plan };
}

function buildTokenReceipt(planId, operation, cost, remaining) {
  const period = new Date().toISOString().slice(0, 7).replace('-', '');
  return {
    tokenId: `DT-${planId.toUpperCase()}-${period}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    operation,
    tokensUsed: cost,
    tokensRemaining: remaining,
    issuedAt: new Date()
  };
}

async function consumeAnalysisTokens(userId, operation) {
  const cost = TOKEN_COSTS[operation];
  if (!cost) throw new Error(`Unknown digital twin operation: ${operation}`);

  const { user, plan } = await ensureSubscription(userId);
  if (user.subscription.status !== 'active') {
    const error = new Error('Digital twin subscription is not active');
    error.statusCode = 402;
    throw error;
  }

  const remaining = Number(user.subscription.analysisTokens?.remaining || 0);
  if (remaining < cost) {
    const error = new Error(`Insufficient analysis tokens. ${operation} requires ${cost} token(s).`);
    error.statusCode = 402;
    error.subscription = {
      plan: plan.id,
      tokensRequired: cost,
      tokensRemaining: remaining,
      resetAt: user.subscription.analysisTokens?.resetAt
    };
    throw error;
  }

  user.subscription.analysisTokens.remaining = remaining - cost;
  await user.save();
  return buildTokenReceipt(plan.id, operation, cost, remaining - cost);
}

async function getSubscriptionStatus(userId) {
  const { user, plan } = await ensureSubscription(userId);
  return {
    plan,
    status: user.subscription.status,
    tokens: {
      allowance: user.subscription.analysisTokens.allowance,
      remaining: user.subscription.analysisTokens.remaining,
      resetAt: user.subscription.analysisTokens.resetAt
    },
    tokenCosts: TOKEN_COSTS
  };
}

module.exports = {
  PLANS,
  TOKEN_COSTS,
  consumeAnalysisTokens,
  getSubscriptionStatus
};
