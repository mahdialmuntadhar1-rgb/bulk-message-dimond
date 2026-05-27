const Bull = require('bull');
const { sendMessage } = require('../adapters/messagingAdapter');

const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

let messageQueue = null;

function getQueue() {
  return messageQueue;
}

function initQueue() {
  messageQueue = new Bull('messages', REDIS_URL, {
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 3000 }, // 3s, 6s, 12s
      removeOnComplete: 200,
      removeOnFail: 500
    }
  });

  messageQueue.process(async (job) => {
    const { phone, body, campaignId, logId } = job.data;
    const prisma = global.prisma;
    const io = global.io;

    try {
      const result = await sendMessage(phone, body);

      await prisma.messageLog.update({
        where: { id: logId },
        data: { status: 'SENT', sentAt: new Date(), retryCount: job.attemptsMade }
      });

      const stats = await getCampaignStats(prisma, campaignId);
      io.emit('campaign:update', { campaignId, ...stats });
      io.emit('campaign:log', { campaignId, logId, phone, status: 'SENT', ts: new Date() });

      // Check if campaign is done
      if (stats.pending === 0) {
        await prisma.campaign.update({
          where: { id: campaignId },
          data: { status: 'COMPLETED', sentCount: stats.sent, failedCount: stats.failed }
        });
        io.emit('campaign:done', { campaignId });
      }

      return result;
    } catch (err) {
      const isFinal = job.attemptsMade >= job.opts.attempts - 1;

      await prisma.messageLog.update({
        where: { id: logId },
        data: {
          status: isFinal ? 'FAILED' : 'PENDING',
          errorMsg: err.message,
          retryCount: job.attemptsMade + 1
        }
      });

      const stats = await getCampaignStats(prisma, campaignId);
      io.emit('campaign:update', { campaignId, ...stats });
      io.emit('campaign:log', { campaignId, logId, phone, status: isFinal ? 'FAILED' : 'RETRY', error: err.message, ts: new Date() });

      throw err; // Let Bull retry
    }
  });

  messageQueue.on('error', (err) => console.error('[Queue Error]', err));

  console.log('[Queue] Message queue initialized');
  return messageQueue;
}

async function getCampaignStats(prisma, campaignId) {
  const [total, sent, failed, pending] = await Promise.all([
    prisma.messageLog.count({ where: { campaignId } }),
    prisma.messageLog.count({ where: { campaignId, status: 'SENT' } }),
    prisma.messageLog.count({ where: { campaignId, status: 'FAILED' } }),
    prisma.messageLog.count({ where: { campaignId, status: 'PENDING' } }),
  ]);
  return { total, sent, failed, pending, delivered: sent };
}

module.exports = { initQueue, getQueue };
