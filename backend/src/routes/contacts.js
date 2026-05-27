const express = require('express');
const router = express.Router();

const getPrisma = () => global.prisma;

// GET /api/contacts
router.get('/', async (req, res) => {
  try {
    const { governorate, category, search } = req.query;
    const where = {};
    if (governorate) where.governorate = governorate;
    if (category) where.category = category;
    if (search) where.phone = { contains: search };

    const contacts = await getPrisma().contact.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 500
    });
    res.json({ success: true, data: contacts });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// GET /api/contacts/governorates — distinct values
router.get('/governorates', async (req, res) => {
  try {
    const rows = await getPrisma().contact.findMany({
      select: { governorate: true },
      distinct: ['governorate'],
      where: { governorate: { not: null } }
    });
    res.json({ success: true, data: rows.map(r => r.governorate) });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

// GET /api/contacts/categories
router.get('/categories', async (req, res) => {
  try {
    const rows = await getPrisma().contact.findMany({
      select: { category: true },
      distinct: ['category'],
      where: { category: { not: null } }
    });
    res.json({ success: true, data: rows.map(r => r.category) });
  } catch (e) { res.status(500).json({ success: false, error: e.message }); }
});

module.exports = router;
