const { EMPTY_RESULT_ERROR, UNIQUE_VIOLATION_ERROR, DUPLICATE_TABLE_ERROR } = require('../errors');
const reviewsModel = require('../models/reviews');

module.exports.getReviews = function (req, res) {
    const memberId = req.user.memberId;
    return reviewsModel
        .getReviews(memberId)
        .then(function (reviews) {
            return res.json({ reviews: reviews });
        })
        .catch(function (error) {
            console.error(error);
            return res.status(500).json({ error: error.message });
        });
};

module.exports.getReviewById = function (req, res) {
    const memberId = req.user.memberId;
    const reviewId = parseInt(req.params.id);
    return reviewsModel.getReviewById(reviewId, memberId)
        .then(review => {
            // If no review is returned from the model, it means it wasn't found.
            if (!review) {
                return res.status(404).json({ error: 'Review not found' });
            }
            return res.json({ review });
        })
        .catch(error => {
            console.error(error);
            return res.status(500).json({ error: error.message });
        });
};

module.exports.createReview = function (req, res) {
    const memberId = req.user.memberId;
    const { productId, rating, content } = req.body;
    return reviewsModel
        .createReview({ memberId, productId, rating, content })
        .then(function () {
            return res.json({ message: 'Review created successfully.' });
        })
        .catch(function (error) {
            console.error(error);
            // General error handling for creation, often related to invalid data or database constraints.
            return res.status(400).json({ error: error.message });
        });
};

module.exports.updateReview = function (req, res) {
    const memberId = req.user.memberId;
    const reviewId = parseInt(req.params.id);
    const { rating, content } = req.body;
    return reviewsModel
        .updateReview({ reviewId, memberId, rating, content })
        .then(function () {
            return res.json({ message: 'Review updated successfully.' });
        })
        .catch(function (error) {
            console.error(error);
            // General error handling for updates, often related to not found or unauthorized.
            return res.status(400).json({ error: error.message });
        });
};

module.exports.deleteReview = function (req, res) {
    const memberId = req.user.memberId;
    const reviewId = parseInt(req.params.id);
    return reviewsModel
        .deleteReview(reviewId, memberId)
        .then(function () {
            return res.json({ message: 'Review deleted successfully.' });
        })
        .catch(function (error) {
            console.error(error);
            // General error handling for deletion, can include not found or unauthorized.
            return res.status(400).json({ error: error.message });
        });
};

module.exports.getReviewsByProductId = function(req, res) {
    const productId = parseInt(req.query.productId);
    // Basic validation for required query parameter.
    if (!productId) return res.status(400).json({ error: 'Product ID required' });
    reviewsModel.getReviewsByProductId(productId)
        .then(reviews => res.json({ reviews }))
        .catch(err => {
            console.error(err);
            res.status(500).json({ error: err.message });
        });
};