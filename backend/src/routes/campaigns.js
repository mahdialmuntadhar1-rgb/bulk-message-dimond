const express = require('express');
const router = express.Router();
const { v4: uuid } = require('uuid');
const { normalizePhone, isValidPhone, deduplicatePhones } = require('../lib/phoneUtils');
const { getQueue } = require('../queue/messageQueue');

const getPrisma = () => global.prisma;

// GET /api/campaigns
router.get('/', async (req, res) => {
  try {
    const campaigns = await getPrisma().campaign.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { logs: true } } }
    });
    res.json({ success: true, data: campaigns });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// GET /api/campaigns/:id
router.get('/:id', async (req, res) => {
  try {
    const campaign = await getPrisma().campaign.findUnique({
      where: { id: req.params.id },
      include: { logs: { orderBy: { createdAt: 'desc' }, take: 50 } }
    });
    if (!campaign) return res.status(404).json({ success: false, error: 'Not found' });
    res.json({ success: true, data: campaign });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// GET /api/campaigns/:id/stats
router.get('/:id/stats', async (req, res) => {
  try {
    const prisma = getPrisma();
    const id = req.params.id;
    const [total, sent, failed, pending] = await Promise.all([
      prisma.messageLog.count({ where: { campaignId: id } }),
      prisma.messageLog.count({ where: { campaignId: id, status: 'SENT' } }),
      prisma.messageLog.count({ where: { campaignId: id, status: 'FAILED' } }),
      prisma.messageLog.count({ where: { campaignId: id, status: 'PENDING' } }),
    ]);
    res.json({ success: true, data: { total, sent, failed, pending, delivered: sent } });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// GET /api/campaigns/:id/logs
router.get('/:id/logs', async (req, res) => {
  try {
    const logs = await getPrisma().messageLog.findMany({
      where: { campaignId: req.params.id },
      orderBy: { createdAt: 'desc' },
      take: 100
    });
    res.json({ success: true, data: logs });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// POST /api/campaigns — create & enqueue
router.post('/', async (req, res) => {
  try {
    const { name, template, batchSize = 50, delayMs = 2000, contacts, governorates, categories } = req.body;
    if (!name || !template || !contacts?.length) {
      return res.status(400).json({ success: false, error: 'name, template, and contacts required' });
    }

    const prisma = getPrisma();

    // Filter by governorate/category if provided
    let filtered = contacts;
    if (governorates?.length) filtered = filtered.filter(c => governorates.includes(c.governorate));
    if (categories?.length) filtered = filtered.filter(c => categories.includes(c.category));

    // Normalize & validate phones
    const normalized = filtered.map(c => ({
      ...c,
      phone: normalizePhone(c.phone)
    })).filter(c => isValidPhone(c.phone));

    // Deduplicate by phone
    const seen = new Set();
    const unique = normalized.filter(c => { if (seen.has(c.phone)) return false; seen.add(c.phone); return true; });

    if (!unique.length) return res.status(400).json({ success: false, error: 'No valid unique contacts after filtering' });

    // Create campaign
    const campaign = await prisma.campaign.create({
      data: { id: uuid(), name, template, batchSize: Number(batchSize), delayMs: Number(delayMs), totalCount: unique.length, status: 'RUNNING' }
    });

    // Upsert contacts & create message logs (dedup within campaign enforced by @@unique)
    const logData = [];
    for (const c of unique) {
      let contact = await prisma.contact.findUnique({ where: { phone: c.phone } });
      if (!contact) {
        contact = await prisma.contact.create({
          data: { id: uuid(), phone: c.phone, governorate: c.governorate || null, category: c.category || null, name: c.name || null }
        });
      }
      logData.push({ id: uuid(), campaignId: campaign.id, contactId: contact.id, phone: c.phone, status: 'PENDING' });
    }

    await prisma.messageLog.createMany({ data: logData, skipDuplicates: true });

    // Enqueue jobs with throttling
    const queue = getQueue();
    for (let i = 0; i < logData.length; i++) {
      const log = logData[i];
      const batchDelay = Math.floor(i / batchSize) * delayMs;
      const jobDelay = batchDelay + (i % batchSize) * 300; // stagger within batch

      await queue.add(
        { phone: log.phone, body: template, campaignId: campaign.id, logId: log.id },
        { delay: jobDelay, jobId: `${campaign.id}_${log.phone}` }
      );
    }

    res.json({ success: true, data: campaign });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// PATCH /api/campaigns/:id/pause
router.patch('/:id/pause', async (req, res) => {
  try {
    const queue = getQueue();
    await queue.pause();
    const campaign = await getPrisma().campaign.update({ where: { id: req.params.id }, data: { status: 'PAUSED' } });
    req.io.emit('campaign:paused', { campaignId: req.params.id });
    res.json({ success: true, data: campaign });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// PATCH /api/campaigns/:id/resume
router.patch('/:id/resume', async (req, res) => {
  try {
    const queue = getQueue();
    await queue.resume();
    const campaign = await getPrisma().campaign.update({ where: { id: req.params.id }, data: { status: 'RUNNING' } });
    req.io.emit('campaign:resumed', { campaignId: req.params.id });
    res.json({ success: true, data: campaign });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// PATCH /api/campaigns/:id/stop
router.patch('/:id/stop', async (req, res) => {
  try {
    const queue = getQueue();
    // Remove all waiting jobs for this campaign
    const waiting = await queue.getWaiting();
    for (const job of waiting) {
      if (job.data.campaignId === req.params.id) await job.remove();
    }
    // Mark pending logs as SKIPPED
    await getPrisma().messageLog.updateMany({
      where: { campaignId: req.params.id, status: 'PENDING' },
      data: { status: 'SKIPPED' }
    });
    const campaign = await getPrisma().campaign.update({ where: { id: req.params.id }, data: { status: 'FAILED' } });
    req.io.emit('campaign:stopped', { campaignId: req.params.id });
    res.json({ success: true, data: campaign });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// POST /api/campaigns/:id/retry-failed
router.post('/:id/retry-failed', async (req, res) => {
  try {
    const prisma = getPrisma();
    const failed = await prisma.messageLog.findMany({ where: { campaignId: req.params.id, status: 'FAILED' } });
    const campaign = await prisma.campaign.findUnique({ where: { id: req.params.id } });
    if (!campaign) return res.status(404).json({ success: false, error: 'Campaign not found' });

    const queue = getQueue();
    for (const log of failed) {
      await prisma.messageLog.update({ where: { id: log.id }, data: { status: 'PENDING', retryCount: 0, errorMsg: null } });
      await queue.add(
        { phone: log.phone, body: campaign.template, campaignId: campaign.id, logId: log.id },
        { jobId: `retry_${campaign.id}_${log.phone}_${Date.now()}` }
      );
    }
    await prisma.campaign.update({ where: { id: req.params.id }, data: { status: 'RUNNING' } });
    res.json({ success: true, retrying: failed.length });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

module.exports = router;
