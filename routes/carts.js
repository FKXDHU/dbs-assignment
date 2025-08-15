const express = require('express');
const cartController = require('../controllers/cartsController');
const jwtMiddleware = require('../middleware/jwtMiddleware');

const router = express.Router();

router.use(jwtMiddleware.verifyToken);

router.post('/create', cartController.createCartItems);
router.get('/retrieve/all', cartController.retrieveCartItems);
router.put('/update', cartController.updateCartItems);
router.delete('/delete/:productId', cartController.deleteCartItems);
router.get('/summary', cartController.getCartSummary);

router.use(jwtMiddleware.verifyToken);

module.exports = router;