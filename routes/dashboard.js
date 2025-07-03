const express = require('express');
const membersController = require('../controllers/membersController');
const jwtMiddleware = require('../middleware/jwtMiddleware');

const router = express.Router();

router.use(jwtMiddleware.verifyToken, jwtMiddleware.verifyIsAdmin);

router.get('/salesOrderSummary', membersController.retrieveSalesOrderSummary);


module.exports = router;