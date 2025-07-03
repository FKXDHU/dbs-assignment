// See https://expressjs.com/en/guide/routing.html for routing

const express = require('express');
const reviewsController = require('../controllers/reviewsController');
const jwtMiddleware = require('../middleware/jwtMiddleware');

const router = express.Router();

// All routes in this file will use the jwtMiddleware to verify the token
// Here the jwtMiddleware is applied at the router level to apply to all routes in this file eg. router.use(...)
router.use(jwtMiddleware.verifyToken);

router.get('/', function(req, res) {
    if (req.query.productId) {
        return reviewsController.getReviewsByProductId(req, res);
    } else {
        return reviewsController.getReviews(req, res);
    }
});
router.get('/:id', reviewsController.getReviewById);
router.post('/create', reviewsController.createReview);
router.put('/update/:id', reviewsController.updateReview);
router.delete('/delete/:id', reviewsController.deleteReview);

module.exports = router;
