const express = require('express');
const router = express.Router();
const onepayController = require('../controllers/onepayController');
const { authenticateToken } = require('../middlewares/authMiddleware');

router.post('/checkout', authenticateToken, onepayController.createPaymentUrl);
router.get('/callback', onepayController.handleCallback);

module.exports = router;
