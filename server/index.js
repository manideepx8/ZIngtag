import 'dotenv/config';
import dns from 'node:dns';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

if (dns.getServers().every((s) => s === '127.0.0.1' || s === '::1')) {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
}
import {
  Account,
  ActivityLog,
  ExecutiveCase,
  FoundItem,
  LostItem,
  Notification,
} from './models.js';
import {
  EXECUTIVE_STATUSES,
  INITIAL_ACCOUNTS,
  INITIAL_EXECUTIVE_CASES,
  INITIAL_EXECUTIVE_NOTIFICATIONS,
  INITIAL_FOUND_ITEMS,
  INITIAL_LOST_ITEMS,
  INITIAL_NOTIFICATIONS,
} from '../src/data/seedData.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

const STRIP_META = '-_id -__v -createdAt -updatedAt';

const formatNowTime = () =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const generateHandoffCode = () =>
  `RCV-${Math.floor(1000 + Math.random() * 9000)}`;

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toSafeUser = (acc) => ({
  username: acc.username,
  displayName: acc.displayName,
  phone: acc.phone || '',
  role: acc.role || 'user',
});

const stripMongoFields = (doc) => {
  if (!doc) return doc;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete plain._id;
  delete plain.__v;
  delete plain.createdAt;
  delete plain.updatedAt;
  return plain;
};

let dbConnectPromise = null;

async function ensureDbConnected() {
  if (mongoose.connection.readyState === 1) return true;
  if (!MONGODB_URI) return false;
  if (!dbConnectPromise) {
    dbConnectPromise = mongoose
      .connect(MONGODB_URI, {
        dbName: 'lost_and_found_detective',
        serverSelectionTimeoutMS: 4000,
      })
      .then(async () => {
        await seedDatabaseIfEmpty();
        return true;
      })
      .catch((err) => {
        dbConnectPromise = null;
        console.error('MongoDB connection/seed error:', err.message);
        return false;
      });
  }
  return dbConnectPromise;
}

const requireDb = async (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    await ensureDbConnected();
  }
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      ok: false,
      error: 'Database connection is not ready yet.',
    });
  }
  return next();
};

const INITIAL_PERSON_A_NOTIF = {
  id: 'notif-init-person-a',
  audience: 'user',
  ownerUsername: 'person_a',
  lostItemId: 'lost-1',
  foundItemId: 'found-1',
  title: 'Found Item Matched!',
  message:
    'Your found Black Over-Ear Sony Headphones matched a missing report (96%). Pending Executive verification.',
  timestamp: 'Just now',
  unread: true,
  type: 'match',
};

const INITIAL_ACTIVITY_LOGS = [
  {
    id: 'act-init-b-match',
    ownerUsername: 'person_b',
    type: 'match',
    title: 'Potential Match Found!',
    message:
      '96% match detected for Sony WH-1000XM5 Headphones (Black) near Campus Library, 2nd floor.',
    timestamp: 'Just now',
    itemId: 'lost-1',
    unread: true,
  },
  {
    id: 'act-init-b-report',
    ownerUsername: 'person_b',
    type: 'report',
    title: 'Lost Report Submitted',
    message:
      'Reported Sony WH-1000XM5 Headphones (Black) missing near Campus Library, 2nd floor.',
    timestamp: 'Today, 10:15 AM',
    itemId: 'lost-1',
    unread: false,
  },
  {
    id: 'act-init-a-match',
    ownerUsername: 'person_a',
    type: 'match',
    title: 'Found Item Matched!',
    message:
      'Your found report (Black Over-Ear Sony Headphones) matched a missing item report (96%). Pending Executive verification.',
    timestamp: 'Just now',
    itemId: 'found-1',
    unread: true,
  },
  {
    id: 'act-init-a-report',
    ownerUsername: 'person_a',
    type: 'report',
    title: 'Found Report Submitted',
    message:
      'Logged Black Over-Ear Sony Headphones found at Campus Library, 2nd floor.',
    timestamp: 'Today, 11:30 AM',
    itemId: 'found-1',
    unread: false,
  },
];

async function seedDatabaseIfEmpty() {
  const accountCount = await Account.countDocuments();
  if (accountCount > 0) {
    return;
  }

  console.log('Seeding MongoDB database with initial Lost & Found Detective data...');

  await Account.insertMany(INITIAL_ACCOUNTS);
  await LostItem.insertMany(INITIAL_LOST_ITEMS);
  await FoundItem.insertMany(INITIAL_FOUND_ITEMS);
  await ExecutiveCase.insertMany(INITIAL_EXECUTIVE_CASES);

  const userNotifs = [
    ...INITIAL_NOTIFICATIONS.map((n) => ({ ...n, audience: 'user' })),
    INITIAL_PERSON_A_NOTIF,
  ];
  const execNotifs = INITIAL_EXECUTIVE_NOTIFICATIONS.map((n) => ({
    ...n,
    audience: 'executive',
    type: 'executive',
  }));
  await Notification.insertMany([...userNotifs, ...execNotifs]);
  await ActivityLog.insertMany(INITIAL_ACTIVITY_LOGS);

  console.log('Database seed complete.');
}

async function insertUniqueNotifications(items) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const inserted = [];
  for (const item of items) {
    if (!item || !item.id) continue;
    const doc = await Notification.findOneAndUpdate(
      { id: item.id },
      { $setOnInsert: item },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    inserted.push(stripMongoFields(doc));
  }
  return inserted;
}

async function insertUniqueActivityLogs(items) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const inserted = [];
  for (const item of items) {
    if (!item || !item.id) continue;
    const doc = await ActivityLog.findOneAndUpdate(
      { id: item.id },
      { $setOnInsert: item },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    inserted.push(stripMongoFields(doc));
  }
  return inserted;
}

// Health check
app.get('/api/health', async (req, res) => {
  await Promise.race([
    ensureDbConnected(),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
  res.json({
    ok: true,
    dbConnected: mongoose.connection.readyState === 1,
  });
});

// Bootstrap all initial client state from MongoDB
app.get('/api/bootstrap', requireDb, async (req, res) => {
  try {
    const [lostItems, foundItems, allNotifications, executiveCases, activityLogs] =
      await Promise.all([
        LostItem.find().select(STRIP_META).sort({ createdAt: -1 }).lean(),
        FoundItem.find().select(STRIP_META).sort({ createdAt: -1 }).lean(),
        Notification.find().select(STRIP_META).sort({ createdAt: -1 }).lean(),
        ExecutiveCase.find().select(STRIP_META).sort({ createdAt: -1 }).lean(),
        ActivityLog.find().select(STRIP_META).sort({ createdAt: -1 }).lean(),
      ]);

    const notifications = allNotifications.filter(
      (n) => n.audience !== 'executive'
    );
    const executiveNotifications = allNotifications.filter(
      (n) => n.audience === 'executive'
    );

    res.json({
      ok: true,
      lostItems,
      foundItems,
      notifications,
      executiveCases,
      executiveNotifications,
      activityLogs,
    });
  } catch (err) {
    console.error('GET /api/bootstrap failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to load data.' });
  }
});

// Auth: login
app.post('/api/auth/login', requireDb, async (req, res) => {
  try {
    const cleanUsername = (req.body?.username || '').trim();
    const password = req.body?.password || '';

    if (!cleanUsername || !password) {
      return res
        .status(401)
        .json({ ok: false, error: 'Invalid username or password.' });
    }

    const account = await Account.findOne({
      username: new RegExp(`^${escapeRegex(cleanUsername)}$`, 'i'),
    }).lean();

    if (!account || account.password !== password) {
      return res
        .status(401)
        .json({ ok: false, error: 'Invalid username or password.' });
    }

    return res.json({ ok: true, user: toSafeUser(account) });
  } catch (err) {
    console.error('POST /api/auth/login failed:', err);
    return res.status(500).json({ ok: false, error: 'Login failed.' });
  }
});

// Auth: register
app.post('/api/auth/register', requireDb, async (req, res) => {
  try {
    const cleanUsername = (req.body?.username || '').trim();
    const password = req.body?.password || '';
    const displayName = (req.body?.displayName || '').trim() || cleanUsername;
    const phone = (req.body?.phone || '').trim();

    if (!cleanUsername || /\s/.test(cleanUsername) || cleanUsername.length < 2) {
      return res.status(400).json({
        ok: false,
        error: 'Username must be at least 2 characters with no spaces.',
      });
    }

    if (!password || password.length < 4) {
      return res.status(400).json({
        ok: false,
        error: 'Password must be at least 4 characters.',
      });
    }

    const existing = await Account.findOne({
      username: new RegExp(`^${escapeRegex(cleanUsername)}$`, 'i'),
    }).lean();

    if (existing) {
      return res.status(409).json({
        ok: false,
        error: `Username "@${cleanUsername}" is already taken. Sign in instead.`,
      });
    }

    const created = await Account.create({
      username: cleanUsername,
      password,
      displayName,
      phone,
      role: 'user',
    });

    return res.status(201).json({ ok: true, user: toSafeUser(created) });
  } catch (err) {
    console.error('POST /api/auth/register failed:', err);
    return res.status(500).json({ ok: false, error: 'Registration failed.' });
  }
});

// Create lost item + activity log (+ optional notification)
app.post('/api/items/lost', requireDb, async (req, res) => {
  try {
    const itemData = req.body?.item || req.body;
    if (!itemData?.id || !itemData?.title) {
      return res
        .status(400)
        .json({ ok: false, error: 'Lost item id and title are required.' });
    }

    const savedItem = await LostItem.findOneAndUpdate(
      { id: itemData.id },
      { $setOnInsert: itemData },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const logData = req.body?.activityLog || {
      id: `act-report-lost-${itemData.id}`,
      ownerUsername: itemData.ownerUsername || 'anonymous',
      type: 'report',
      title: 'Lost Report Submitted',
      message: `Reported "${itemData.title}" missing near ${itemData.location || 'campus'}.`,
      timestamp: 'Just now',
      itemId: itemData.id,
      unread: false,
    };
    const [savedLog] = await insertUniqueActivityLogs([logData]);

    let savedNotif = null;
    if (req.body?.notification) {
      const [notif] = await insertUniqueNotifications([
        { ...req.body.notification, audience: 'user' },
      ]);
      savedNotif = notif;
    }

    return res.status(201).json({
      ok: true,
      item: stripMongoFields(savedItem),
      activityLog: savedLog,
      notification: savedNotif,
    });
  } catch (err) {
    console.error('POST /api/items/lost failed:', err);
    return res.status(500).json({ ok: false, error: 'Failed to save lost item.' });
  }
});

// Create found item + activity log (+ optional notification)
app.post('/api/items/found', requireDb, async (req, res) => {
  try {
    const itemData = req.body?.item || req.body;
    if (!itemData?.id || !itemData?.title) {
      return res
        .status(400)
        .json({ ok: false, error: 'Found item id and title are required.' });
    }

    const savedItem = await FoundItem.findOneAndUpdate(
      { id: itemData.id },
      { $setOnInsert: itemData },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const logData = req.body?.activityLog || {
      id: `act-report-found-${itemData.id}`,
      ownerUsername: itemData.ownerUsername || 'anonymous',
      type: 'report',
      title: 'Found Report Submitted',
      message: `Logged "${itemData.title}" found at ${itemData.location || 'campus'}.`,
      timestamp: 'Just now',
      itemId: itemData.id,
      unread: false,
    };
    const [savedLog] = await insertUniqueActivityLogs([logData]);

    let savedNotif = null;
    if (req.body?.notification) {
      const [notif] = await insertUniqueNotifications([
        { ...req.body.notification, audience: 'user' },
      ]);
      savedNotif = notif;
    }

    return res.status(201).json({
      ok: true,
      item: stripMongoFields(savedItem),
      activityLog: savedLog,
      notification: savedNotif,
    });
  } catch (err) {
    console.error('POST /api/items/found failed:', err);
    return res.status(500).json({ ok: false, error: 'Failed to save found item.' });
  }
});

// Sync AI/local matches across LostItem, FoundItem, ExecutiveCase, Notification, ActivityLog
app.post('/api/matches/sync', requireDb, async (req, res) => {
  try {
    const {
      matches = [],
      lostUpdates = [],
      foundUpdates = [],
      executiveCases = [],
      notifications = [],
      executiveNotifications = [],
      activityLogs = [],
    } = req.body || {};

    // Update matched LostItems from explicit lostUpdates or matches array
    for (const upd of lostUpdates) {
      if (!upd?.id) continue;
      await LostItem.updateOne(
        { id: upd.id, status: { $ne: 'recovered' } },
        {
          $set: {
            status: upd.status || 'potential_match',
            matchedFoundId: upd.matchedFoundId,
            matchConfidence: upd.matchConfidence,
            matchSummary: upd.matchSummary,
            executiveStatus:
              upd.executiveStatus || EXECUTIVE_STATUSES.PENDING_VERIFICATION,
          },
        }
      );
    }

    for (const m of matches) {
      if (!m?.lostId || !m?.foundId) continue;
      await LostItem.updateOne(
        { id: m.lostId, status: { $ne: 'recovered' } },
        {
          $set: {
            status: 'potential_match',
            matchedFoundId: m.foundId,
            matchConfidence: m.confidence,
            matchSummary: m.reason,
            executiveStatus: EXECUTIVE_STATUSES.PENDING_VERIFICATION,
          },
        }
      );
      await FoundItem.updateOne(
        { id: m.foundId, executiveStatus: EXECUTIVE_STATUSES.NONE },
        { $set: { executiveStatus: EXECUTIVE_STATUSES.PENDING_VERIFICATION } }
      );
    }

    for (const upd of foundUpdates) {
      if (!upd?.id) continue;
      await FoundItem.updateOne(
        { id: upd.id, executiveStatus: EXECUTIVE_STATUSES.NONE },
        {
          $set: {
            executiveStatus:
              upd.executiveStatus || EXECUTIVE_STATUSES.PENDING_VERIFICATION,
          },
        }
      );
    }

    for (const execCase of executiveCases) {
      if (!execCase?.id) continue;
      await ExecutiveCase.findOneAndUpdate(
        { id: execCase.id },
        { $setOnInsert: execCase },
        { upsert: true, setDefaultsOnInsert: true }
      );
    }

    await insertUniqueNotifications([
      ...notifications.map((n) => ({ ...n, audience: 'user' })),
      ...executiveNotifications.map((n) => ({
        ...n,
        audience: 'executive',
        type: n.type || 'executive',
      })),
    ]);

    await insertUniqueActivityLogs(activityLogs);

    return res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/matches/sync failed:', err);
    return res.status(500).json({ ok: false, error: 'Failed to sync matches.' });
  }
});

// Verify ownership on a lost item
app.post('/api/items/lost/:id/verify-ownership', requireDb, async (req, res) => {
  try {
    const { id } = req.params;
    const lostItem = await LostItem.findOne({ id });
    if (!lostItem) {
      return res.status(404).json({ ok: false, error: 'Lost item not found.' });
    }

    const handoffCode =
      req.body?.handoffCode || lostItem.handoffCode || generateHandoffCode();
    const verifiedAt = req.body?.verifiedAt || formatNowTime();
    const nextExecStatus =
      lostItem.executiveStatus === EXECUTIVE_STATUSES.HANDED_OVER
        ? EXECUTIVE_STATUSES.HANDED_OVER
        : EXECUTIVE_STATUSES.VERIFIED;

    lostItem.status = 'recovered';
    lostItem.handoffCode = handoffCode;
    lostItem.executiveStatus = nextExecStatus;
    await lostItem.save();

    const foundId = req.body?.foundItemId || lostItem.matchedFoundId;
    let foundItem = null;
    if (foundId) {
      foundItem = await FoundItem.findOne({ id: foundId });
      if (foundItem) {
        foundItem.executiveStatus =
          foundItem.executiveStatus === EXECUTIVE_STATUSES.HANDED_OVER
            ? EXECUTIVE_STATUSES.HANDED_OVER
            : EXECUTIVE_STATUSES.VERIFIED;
        await foundItem.save();
      }
    }

    const matchingCases = await ExecutiveCase.find({ 'lostItem.id': id });
    for (const execCase of matchingCases) {
      const caseNextStatus =
        execCase.status === EXECUTIVE_STATUSES.HANDED_OVER
          ? EXECUTIVE_STATUSES.HANDED_OVER
          : EXECUTIVE_STATUSES.VERIFIED;
      const caseCode = execCase.handoffCode || handoffCode;
      execCase.status = caseNextStatus;
      execCase.verifiedAt = execCase.verifiedAt || verifiedAt;
      execCase.handoffCode = caseCode;
      if (execCase.lostItem) {
        execCase.lostItem = {
          ...execCase.lostItem,
          status: 'recovered',
          executiveStatus: caseNextStatus,
          handoffCode: caseCode,
        };
      }
      if (execCase.foundItem) {
        execCase.foundItem = {
          ...execCase.foundItem,
          executiveStatus: caseNextStatus,
        };
      }
      execCase.markModified('lostItem');
      execCase.markModified('foundItem');
      await execCase.save();
    }

    if (lostItem.ownerUsername) {
      await Notification.updateMany(
        {
          audience: 'user',
          lostItemId: id,
          ownerUsername: lostItem.ownerUsername,
        },
        { $set: { unread: false } }
      );
    }

    const handoffSuffix = foundItem?.handoffLocation
      ? ` (${foundItem.handoffLocation})`
      : '';

    const notifsToInsert = Array.isArray(req.body?.notifications)
      ? req.body.notifications.map((n) => ({ ...n, audience: 'user' }))
      : [
          ...(lostItem.ownerUsername
            ? [
                {
                  id: `notif-recovery-${lostItem.ownerUsername}-${Date.now()}`,
                  audience: 'user',
                  ownerUsername: lostItem.ownerUsername,
                  lostItemId: lostItem.id,
                  foundItemId: foundItem?.id || null,
                  title: 'Recovery Confirmed!',
                  message: `Ownership verified for ${lostItem.title}. Pickup code ${handoffCode} issued${handoffSuffix}.`,
                  timestamp: 'Just now',
                  unread: true,
                  type: 'recovery',
                },
              ]
            : []),
          ...(foundItem?.ownerUsername
            ? [
                {
                  id: `notif-recovery-found-${foundItem.ownerUsername}-${Date.now()}`,
                  audience: 'user',
                  ownerUsername: foundItem.ownerUsername,
                  lostItemId: lostItem.id,
                  foundItemId: foundItem.id,
                  title: 'Owner Verified for Found Item',
                  message: `AI verified ownership for ${foundItem.title}. Pickup code ${handoffCode} issued for handover.`,
                  timestamp: 'Just now',
                  unread: true,
                  type: 'verified',
                },
              ]
            : []),
        ];

    const logsToInsert = Array.isArray(req.body?.activityLogs)
      ? req.body.activityLogs
      : [
          ...(lostItem.ownerUsername
            ? [
                {
                  id: `act-ai-verify-${lostItem.ownerUsername}-${lostItem.id}-${Date.now()}`,
                  ownerUsername: lostItem.ownerUsername,
                  type: 'verified',
                  title: 'AI Ownership Verified',
                  message: `Ownership verified for ${lostItem.title}. Pickup code: ${handoffCode}${handoffSuffix}.`,
                  timestamp: 'Just now',
                  itemId: lostItem.id,
                  unread: true,
                },
              ]
            : []),
          ...(foundItem?.ownerUsername
            ? [
                {
                  id: `act-ai-verify-${foundItem.ownerUsername}-${foundItem.id}-${Date.now()}`,
                  ownerUsername: foundItem.ownerUsername,
                  type: 'verified',
                  title: 'Owner Verified for Found Item',
                  message: `Owner verified for ${foundItem.title}. Handoff code: ${handoffCode}.`,
                  timestamp: 'Just now',
                  itemId: foundItem.id,
                  unread: true,
                },
              ]
            : []),
        ];

    await insertUniqueNotifications(notifsToInsert);
    await insertUniqueActivityLogs(logsToInsert);

    return res.json({
      ok: true,
      lostItem: stripMongoFields(lostItem),
      handoffCode,
    });
  } catch (err) {
    console.error('POST /api/items/lost/:id/verify-ownership failed:', err);
    return res
      .status(500)
      .json({ ok: false, error: 'Failed to verify ownership.' });
  }
});

// Executive: log verification call
app.post('/api/executive/cases/:id/call', requireDb, async (req, res) => {
  try {
    const { id } = req.params;
    const execCase = await ExecutiveCase.findOne({ id });
    if (!execCase) {
      return res
        .status(404)
        .json({ ok: false, error: 'Executive case not found.' });
    }

    const callTimestamp = req.body?.callTimestamp || formatNowTime();
    execCase.callLogged = true;
    execCase.callTimestamp = callTimestamp;
    if (execCase.lostItem) {
      execCase.lostItem = { ...execCase.lostItem, callLogged: true };
      execCase.markModified('lostItem');
    }
    if (execCase.foundItem) {
      execCase.foundItem = { ...execCase.foundItem, callLogged: true };
      execCase.markModified('foundItem');
    }
    await execCase.save();

    if (execCase.lostItem?.id) {
      await LostItem.updateOne(
        { id: execCase.lostItem.id },
        { $set: { callLogged: true } }
      );
    }
    if (execCase.foundItem?.id) {
      await FoundItem.updateOne(
        { id: execCase.foundItem.id },
        { $set: { callLogged: true } }
      );
    }

    return res.json({
      ok: true,
      executiveCase: stripMongoFields(execCase),
    });
  } catch (err) {
    console.error('POST /api/executive/cases/:id/call failed:', err);
    return res
      .status(500)
      .json({ ok: false, error: 'Failed to log executive call.' });
  }
});

// Executive: verify match and issue handoff code
app.post('/api/executive/cases/:id/verify', requireDb, async (req, res) => {
  try {
    const { id } = req.params;
    const execCase = await ExecutiveCase.findOne({ id });
    if (!execCase) {
      return res
        .status(404)
        .json({ ok: false, error: 'Executive case not found.' });
    }

    const verifiedAt = req.body?.verifiedAt || formatNowTime();
    const handoffCode =
      req.body?.handoffCode || execCase.handoffCode || generateHandoffCode();

    execCase.status = EXECUTIVE_STATUSES.VERIFIED;
    execCase.verifiedAt = verifiedAt;
    execCase.handoffCode = handoffCode;
    if (execCase.lostItem) {
      execCase.lostItem = {
        ...execCase.lostItem,
        executiveStatus: EXECUTIVE_STATUSES.VERIFIED,
        handoffCode,
      };
      execCase.markModified('lostItem');
    }
    if (execCase.foundItem) {
      execCase.foundItem = {
        ...execCase.foundItem,
        executiveStatus: EXECUTIVE_STATUSES.VERIFIED,
      };
      execCase.markModified('foundItem');
    }
    await execCase.save();

    if (execCase.lostItem?.id) {
      await LostItem.updateOne(
        { id: execCase.lostItem.id },
        {
          $set: {
            executiveStatus: EXECUTIVE_STATUSES.VERIFIED,
            handoffCode,
          },
        }
      );
    }
    if (execCase.foundItem?.id) {
      await FoundItem.updateOne(
        { id: execCase.foundItem.id },
        { $set: { executiveStatus: EXECUTIVE_STATUSES.VERIFIED } }
      );
    }

    const lostOwner = execCase.lostItem?.ownerUsername;
    const foundOwner = execCase.foundItem?.ownerUsername;

    const notifsToInsert = Array.isArray(req.body?.notifications)
      ? req.body.notifications.map((n) => ({ ...n, audience: 'user' }))
      : [
          ...(lostOwner
            ? [
                {
                  id: `notif-exec-verified-lost-${lostOwner}-${Date.now()}`,
                  audience: 'user',
                  ownerUsername: lostOwner,
                  lostItemId: execCase.lostItem?.id || null,
                  foundItemId: execCase.foundItem?.id || null,
                  title: 'Executive Verified Match!',
                  message: `Executive Desk verified ${
                    execCase.lostItem?.title || 'your lost item'
                  }. Pickup handoff code ${handoffCode} is ready.`,
                  timestamp: 'Just now',
                  unread: true,
                  type: 'verified',
                },
              ]
            : []),
          ...(foundOwner
            ? [
                {
                  id: `notif-exec-verified-found-${foundOwner}-${Date.now()}`,
                  audience: 'user',
                  ownerUsername: foundOwner,
                  lostItemId: execCase.lostItem?.id || null,
                  foundItemId: execCase.foundItem?.id || null,
                  title: 'Executive Verified Match!',
                  message: `Executive Desk verified the match for ${
                    execCase.foundItem?.title || 'your found item'
                  }. Handoff code ${handoffCode} issued.`,
                  timestamp: 'Just now',
                  unread: true,
                  type: 'verified',
                },
              ]
            : []),
        ];

    const logsToInsert = Array.isArray(req.body?.activityLogs)
      ? req.body.activityLogs
      : [
          ...(lostOwner
            ? [
                {
                  id: `act-exec-verified-${lostOwner}-${id}-${Date.now()}`,
                  ownerUsername: lostOwner,
                  type: 'verified',
                  title: 'Executive Verified Match',
                  message: `Executive Desk verified ${
                    execCase.lostItem?.title || 'your lost item'
                  }. Handoff code: ${handoffCode}.`,
                  timestamp: 'Just now',
                  itemId: execCase.lostItem?.id || null,
                  unread: true,
                },
              ]
            : []),
          ...(foundOwner
            ? [
                {
                  id: `act-exec-verified-${foundOwner}-${id}-${Date.now()}`,
                  ownerUsername: foundOwner,
                  type: 'verified',
                  title: 'Executive Verified Match',
                  message: `Executive Desk verified ${
                    execCase.foundItem?.title || 'your found item'
                  }. Handoff code: ${handoffCode}.`,
                  timestamp: 'Just now',
                  itemId: execCase.foundItem?.id || null,
                  unread: true,
                },
              ]
            : []),
        ];

    await insertUniqueNotifications(notifsToInsert);
    await insertUniqueActivityLogs(logsToInsert);

    return res.json({
      ok: true,
      executiveCase: stripMongoFields(execCase),
      handoffCode,
    });
  } catch (err) {
    console.error('POST /api/executive/cases/:id/verify failed:', err);
    return res
      .status(500)
      .json({ ok: false, error: 'Failed to verify executive case.' });
  }
});

// Executive: mark item handed over and close case
app.post('/api/executive/cases/:id/handover', requireDb, async (req, res) => {
  try {
    const { id } = req.params;
    const execCase = await ExecutiveCase.findOne({ id });
    if (!execCase) {
      return res
        .status(404)
        .json({ ok: false, error: 'Executive case not found.' });
    }

    if (
      execCase.status !== EXECUTIVE_STATUSES.VERIFIED &&
      execCase.status !== EXECUTIVE_STATUSES.HANDED_OVER
    ) {
      return res.status(400).json({
        ok: false,
        error: 'Case must be verified before marking handed over.',
      });
    }

    const handedOverAt = req.body?.handedOverAt || formatNowTime();
    execCase.status = EXECUTIVE_STATUSES.HANDED_OVER;
    execCase.handedOverAt = handedOverAt;
    if (execCase.lostItem) {
      execCase.lostItem = {
        ...execCase.lostItem,
        status: 'recovered',
        executiveStatus: EXECUTIVE_STATUSES.HANDED_OVER,
        handedOverAt,
      };
      execCase.markModified('lostItem');
    }
    if (execCase.foundItem) {
      execCase.foundItem = {
        ...execCase.foundItem,
        executiveStatus: EXECUTIVE_STATUSES.HANDED_OVER,
        handedOverAt,
      };
      execCase.markModified('foundItem');
    }
    await execCase.save();

    if (execCase.lostItem?.id) {
      const existingLost = await LostItem.findOne({ id: execCase.lostItem.id });
      if (existingLost) {
        existingLost.status = 'recovered';
        existingLost.executiveStatus = EXECUTIVE_STATUSES.HANDED_OVER;
        existingLost.handedOverAt = handedOverAt;
        existingLost.handoffCode =
          existingLost.handoffCode || execCase.handoffCode;
        await existingLost.save();
      }
    }
    if (execCase.foundItem?.id) {
      await FoundItem.updateOne(
        { id: execCase.foundItem.id },
        {
          $set: {
            executiveStatus: EXECUTIVE_STATUSES.HANDED_OVER,
            handedOverAt,
          },
        }
      );
    }

    await Notification.updateMany(
      { audience: 'executive', caseId: id },
      { $set: { unread: false } }
    );

    const lostOwner = execCase.lostItem?.ownerUsername;
    const foundOwner = execCase.foundItem?.ownerUsername;

    if (lostOwner && execCase.lostItem?.id) {
      await Notification.updateMany(
        {
          audience: 'user',
          lostItemId: execCase.lostItem.id,
          ownerUsername: lostOwner,
        },
        { $set: { unread: false } }
      );
    }

    const notifsToInsert = Array.isArray(req.body?.notifications)
      ? req.body.notifications.map((n) => ({ ...n, audience: 'user' }))
      : [
          ...(lostOwner
            ? [
                {
                  id: `notif-handover-lost-${lostOwner}-${Date.now()}`,
                  audience: 'user',
                  ownerUsername: lostOwner,
                  lostItemId: execCase.lostItem?.id || null,
                  foundItemId: execCase.foundItem?.id || null,
                  title: 'Item Handed Over & Updated',
                  message: `${
                    execCase.lostItem?.title || 'Item'
                  } handed over to ${
                    execCase.lostItem?.reporterName || lostOwner
                  } (${handedOverAt}). Case closed.`,
                  timestamp: 'Just now',
                  unread: true,
                  type: 'handover',
                },
              ]
            : []),
          ...(foundOwner
            ? [
                {
                  id: `notif-handover-found-${foundOwner}-${Date.now()}`,
                  audience: 'user',
                  ownerUsername: foundOwner,
                  lostItemId: execCase.lostItem?.id || null,
                  foundItemId: execCase.foundItem?.id || null,
                  title: 'Found Item Handed Over!',
                  message: `${
                    execCase.foundItem?.title || 'Found item'
                  } was handed over to ${
                    execCase.lostItem?.reporterName || 'the owner'
                  } (${handedOverAt}). Case closed.`,
                  timestamp: 'Just now',
                  unread: true,
                  type: 'handover',
                },
              ]
            : []),
        ];

    const logsToInsert = Array.isArray(req.body?.activityLogs)
      ? req.body.activityLogs
      : [
          ...(lostOwner
            ? [
                {
                  id: `act-handover-${lostOwner}-${id}-${Date.now()}`,
                  ownerUsername: lostOwner,
                  type: 'handover',
                  title: 'Item Handed Over & Closed',
                  message: `${
                    execCase.lostItem?.title || 'Item'
                  } handed over at ${handedOverAt}. Recovery complete.`,
                  timestamp: 'Just now',
                  itemId: execCase.lostItem?.id || null,
                  unread: true,
                },
              ]
            : []),
          ...(foundOwner
            ? [
                {
                  id: `act-handover-${foundOwner}-${id}-${Date.now()}`,
                  ownerUsername: foundOwner,
                  type: 'handover',
                  title: 'Found Item Handed Over',
                  message: `${
                    execCase.foundItem?.title || 'Found item'
                  } handed over to owner at ${handedOverAt}. Case closed.`,
                  timestamp: 'Just now',
                  itemId: execCase.foundItem?.id || null,
                  unread: true,
                },
              ]
            : []),
        ];

    await insertUniqueNotifications(notifsToInsert);
    await insertUniqueActivityLogs(logsToInsert);

    return res.json({
      ok: true,
      executiveCase: stripMongoFields(execCase),
    });
  } catch (err) {
    console.error('POST /api/executive/cases/:id/handover failed:', err);
    return res
      .status(500)
      .json({ ok: false, error: 'Failed to mark case handed over.' });
  }
});

// Mark notifications read
app.post('/api/notifications/read', requireDb, async (req, res) => {
  try {
    const { id, ids, audience, ownerUsername, caseId } = req.body || {};

    if (id) {
      await Notification.updateOne({ id }, { $set: { unread: false } });
    } else if (Array.isArray(ids) && ids.length > 0) {
      await Notification.updateMany(
        { id: { $in: ids } },
        { $set: { unread: false } }
      );
    } else if (audience === 'executive') {
      const filter = { audience: 'executive' };
      if (caseId) filter.caseId = caseId;
      await Notification.updateMany(filter, { $set: { unread: false } });
    } else if (ownerUsername) {
      await Notification.updateMany(
        { audience: 'user', ownerUsername },
        { $set: { unread: false } }
      );
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/notifications/read failed:', err);
    return res
      .status(500)
      .json({ ok: false, error: 'Failed to mark notifications read.' });
  }
});

async function startServer() {
  if (!MONGODB_URI) {
    console.error('MONGODB_URI is not set in environment variables.');
  } else {
    const connected = await ensureDbConnected();
    if (connected) {
      console.log('Connected to MongoDB (db: lost_and_found_detective)');
    }
  }

  app.listen(PORT, () => {
    console.log(`Zingtag API listening on http://localhost:${PORT}`);
  });
}

const isDirectEntry =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (!process.env.VERCEL && isDirectEntry) {
  startServer();
}

export default app;
