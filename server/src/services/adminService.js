import { isDatabaseReady } from '../config/database.js';
import { Ball } from '../models/Ball.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { Match } from '../models/Match.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serializeAdminUser(doc) {
  return {
    id: String(doc._id || doc.id),
    name: doc.name,
    email: doc.email,
    role: doc.role,
    isActive: Boolean(doc.isActive),
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
    updatedAt: doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : doc.updatedAt,
  };
}

export async function getAdminOverview() {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const [userAgg, matchAgg, totalBalls, totalChatMessages, recentMatches] = await Promise.all([
    User.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: { $sum: { $cond: ['$isActive', 1, 0] } },
          fans: { $sum: { $cond: [{ $eq: ['$role', 'fan'] }, 1, 0] } },
          admins: { $sum: { $cond: [{ $eq: ['$role', 'admin'] }, 1, 0] } },
        },
      },
    ]),
    Match.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    Ball.countDocuments(),
    ChatMessage.countDocuments({ moderationStatus: 'approved' }),
    Match.find()
      .sort({ updatedAt: -1 })
      .limit(6)
      .select('title teamA teamB status format currentInnings lastSequence simulationState updatedAt isDemo')
      .lean(),
  ]);

  const userSummary = userAgg[0] || { total: 0, active: 0, fans: 0, admins: 0 };
  const matchCounts = {
    total: 0,
    live: 0,
    upcoming: 0,
    completed: 0,
  };

  for (const bucket of matchAgg) {
    if (bucket._id === 'live' || bucket._id === 'upcoming' || bucket._id === 'completed') {
      matchCounts[bucket._id] = bucket.count;
    }
    matchCounts.total += bucket.count;
  }

  return {
    users: {
      total: userSummary.total,
      active: userSummary.active,
      fans: userSummary.fans,
      admins: userSummary.admins,
    },
    matches: matchCounts,
    balls: {
      total: totalBalls,
    },
    chatMessages: {
      total: totalChatMessages,
    },
    recentActivity: recentMatches.map((m) => ({
      id: m._id,
      title: m.title,
      teamA: m.teamA?.shortName || '',
      teamB: m.teamB?.shortName || '',
      status: m.status,
      format: m.format,
      currentInnings: m.currentInnings ?? null,
      lastSequence: m.lastSequence ?? 0,
      simulationStatus: m.simulationState?.status || (m.simulationState?.isRunning ? 'running' : 'idle'),
      isDemo: Boolean(m.isDemo),
      updatedAt: m.updatedAt instanceof Date ? m.updatedAt.toISOString() : m.updatedAt,
    })),
    generatedAt: new Date().toISOString(),
  };
}

export async function listAdminUsers({ search = '', role = 'all', status = 'all', page = 1, limit = 20 }) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const filter = {};
  if (role === 'fan' || role === 'admin') {
    filter.role = role;
  }
  if (status === 'active') {
    filter.isActive = true;
  } else if (status === 'inactive') {
    filter.isActive = false;
  }
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter)
      .select('name email role isActive createdAt updatedAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return {
    users: users.map(serializeAdminUser),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function updateAdminUserStatus({ actingAdminId, targetUserId, isActive }) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  if (String(actingAdminId) === String(targetUserId) && isActive === false) {
    throw new ApiError(409, 'You cannot deactivate your own active admin account');
  }

  const targetUser = await User.findById(targetUserId).select('name email role isActive createdAt updatedAt');
  if (!targetUser) {
    throw new ApiError(404, `User not found: ${targetUserId}`);
  }

  if (targetUser.role === 'admin' && isActive === false) {
    const activeAdminCount = await User.countDocuments({ role: 'admin', isActive: true });
    if (activeAdminCount <= 1) {
      throw new ApiError(409, 'Cannot deactivate the last active admin account');
    }
  }

  targetUser.isActive = isActive;
  await targetUser.save();

  return {
    user: serializeAdminUser(targetUser),
  };
}

export async function listAdminChatMessages({ matchId = '', search = '', page = 1, limit = 25 }) {
  if (!isDatabaseReady()) {
    throw new ApiError(503, 'Database is not connected');
  }

  const filter = {
    moderationStatus: 'approved',
  };

  if (matchId) {
    filter.matchId = matchId;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ displayName: regex }, { text: regex }];
  }

  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    ChatMessage.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ChatMessage.countDocuments(filter),
  ]);

  return {
    messages: docs.map((doc) => ({
      id: String(doc._id),
      matchId: doc.matchId,
      userId: String(doc.userId),
      displayName: doc.displayName,
      text: doc.text,
      moderationStatus: doc.moderationStatus,
      moderationSource: doc.moderationMetadata?.source || 'unconfigured',
      createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
