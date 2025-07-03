const commentsModel = require('../models/comments');
const reviewsModel = require('../models/reviews');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

// Create comments
module.exports.createComment = function (req, res) {
    const memberId = req.user.memberId;
    const reviewId = parseInt(req.params.reviewId);
    const { content, parentId } = req.body;
    if (!reviewId || !content) {
        return res.status(400).json({ error: 'Review ID and content are required.' });
    }
    return commentsModel
        .createComment({ reviewId, memberId, content, parentId })
        .then(function (newComment) {
            return res.status(201).json({ message: 'Comment created successfully.', comment: newComment });
        })
        .catch(function (error) {
            console.error(error);
            // Business rule: Review creator cannot comment on their own review.
            if (error.message && error.message.includes('Review creator cannot directly comment on their own review.')) {
                return res.status(403).json({ error: error.message });
            }
            // Custom model error for unexpected empty result/state.
            if (error instanceof EMPTY_RESULT_ERROR) {
                return res.status(500).json({ error: error.message });
            }
            return res.status(500).json({ error: error.message || 'Failed to create comment due to an unexpected error.' });
        });
};

//Get comments by the reviewId
module.exports.getCommentsByReviewId = function (req, res) {
    const reviewId = parseInt(req.params.reviewId);
    if (!reviewId) {
        return res.status(400).json({ error: 'Review ID is required.' });
    }
    return commentsModel
        .getCommentsByReviewId(reviewId)
        .then(function (comments) {
            return res.json({ comments: comments });
        })
        .catch(function (error) {
            console.error(error);
            return res.status(500).json({ error: error.message || 'Failed to fetch comments due to an unexpected error.' });
        });
};

// Update a comment
module.exports.updateComment = function (req, res) {
    const memberId = req.user.memberId;
    const commentId = parseInt(req.params.id);
    const { content } = req.body;

    if (!commentId || !content) {
        return res.status(400).json({ error: 'Comment ID and content are required for update.' });
    }

    return commentsModel
        .updateComment(commentId, memberId, content)
        .then(function (updatedComment) {
            // The model should return null if comment not found, or throw an error for unauthorized.
            if (!updatedComment) {
                return res.status(404).json({ error: 'Comment not found.' });
            }
            return res.status(200).json({ message: 'Comment updated successfully.', comment: updatedComment });
        })
        .catch(function (error) {
            console.error(error);
            // Specific authorization error from model.
            if (error.message && error.message.includes('Unauthorized: You can only update your own comments.')) {
                return res.status(403).json({ error: error.message });
            }
            // Error when comment ID itself is not found (though model handles this by returning null).
            if (error.message && error.message.includes('Comment with ID')) {
                return res.status(404).json({ error: error.message });
            }
            // Custom model error for unexpected empty result/state.
            if (error instanceof EMPTY_RESULT_ERROR) {
                return res.status(500).json({ error: error.message });
            }
            return res.status(500).json({ error: error.message || 'Failed to update comment due to an unexpected error.' });
        });
};

module.exports.deleteComment = function (req, res) {
    const memberId = req.user.memberId;
    const commentId = parseInt(req.params.id);
    if (!commentId) {
        return res.status(400).json({ error: 'Comment ID is required.' });
    }
    return commentsModel
        .deleteComment(commentId, memberId)
        .then(function (deleted) {
            // Model returns true if deleted, false if comment not found or unauthorized by its internal logic.
            if (deleted) {
                return res.json({ message: 'Comment deleted successfully.' });
            } else {
                return res.status(404).json({ error: 'Comment not found or unauthorized (unexpected).' });
            }
        })
        .catch(function (error) {
            console.error(error);
            // Specific authorization error from model.
            if (error.message && error.message.includes('Unauthorized: You can only delete your own comments.')) {
                return res.status(403).json({ error: error.message });
            }
            // Error when comment ID itself is not found.
            if (error.message && error.message.includes('Comment with ID')) {
                return res.status(404).json({ error: error.message });
            }
            // Custom model error for unexpected empty result/state.
            if (error instanceof EMPTY_RESULT_ERROR) {
                return res.status(500).json({ error: error.message });
            }
            return res.status(500).json({ error: error.message || 'Failed to delete comment due to an unexpected error.' });
        });
};

module.exports.checkReviewCreator = function (req, res) {
    const memberId = req.user.memberId;
    const reviewId = parseInt(req.params.reviewId);
    if (!reviewId) {
        return res.status(400).json({ error: 'Review ID is required.' });
    }
    return reviewsModel.getReviewCreatorId(reviewId)
        .then(function (creatorMemberId) {
            // If review not found, creatorMemberId will be null.
            if (creatorMemberId === null) {
                throw new EMPTY_RESULT_ERROR('Review not found.');
            }
            return res.json({ isCreator: creatorMemberId === memberId });
        })
        .catch(function (error) {
            console.error(error);
            // Handle case where review itself isn't found.
            if (error instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: error.message });
            }
            return res.status(500).json({ error: error.message || 'Failed to check review creator status due to an unexpected error.' });
        });
};