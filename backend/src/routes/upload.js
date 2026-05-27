const express = require('express');
const router = express.Router();
const multer = require('multer');
const { parse } = require('csv-parse/sync');
const fs = require('fs');
const { normalizePhone, isValidPhone } = require('../lib/phoneUtils');

const upload = multer({ dest: 'uploads/' });

// POST /api/upload/csv
router.post('/csv', upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, error: 'No file uploaded' });

    const raw = fs.readFileSync(req.file.path, 'utf8');
    fs.unlinkSync(req.file.path);

    const records = parse(raw, { columns: true, skip_empty_lines: true, trim: true });

    const contacts = records.map(row => {
      const phone = normalizePhone(row.phone || row.Phone || row.mobile || row.Mobile || row.number || '');
      return {
        phone,
        valid: isValidPhone(phone),
        name: row.name || row.Name || null,
        governorate: row.governorate || row.Governorate || row.gov || null,
        category: row.category || row.Category || null,
      };
    });

    const valid = contacts.filter(c => c.valid);
    const invalid = contacts.filter(c => !c.valid);

    res.json({
      success: true,
      data: {
        total: contacts.length,
        valid: valid.length,
        invalid: invalid.length,
        contacts: valid,
        invalidRows: invalid,
        governorates: [...new Set(valid.map(c => c.governorate).filter(Boolean))],
        categories: [...new Set(valid.map(c => c.category).filter(Boolean))],
      }
    });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

module.exports = router;
