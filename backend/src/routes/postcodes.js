// Subdistrict, district and province for a Thai postcode, for address forms.
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const table = require('../data/thaiPostcodes.json');

const router = express.Router();
router.use(requireAuth);

router.get('/:code', (req, res) => {
  const rows = (Object.hasOwn(table, req.params.code) && table[req.params.code]) || [];
  res.json(rows.map(([subdistrict, district, province]) => ({ subdistrict, district, province })));
});

module.exports = router;
