const express = require('express');
const checkoutController = require('../controllers/checkoutCrontroller');
const jwtMiddleware = require('../middleware/jwtMiddleware');

const router = express.Router();

router.use(jwtMiddleware.verifyToken);

router.post('/place-order', checkoutController.placeOrder);
router.post('/apply-discount', checkoutController.applyDiscount);

module.exports = router;

module.exports = router;