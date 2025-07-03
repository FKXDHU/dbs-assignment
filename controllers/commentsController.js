const commentsModel = require('../models/comments');
const reviewsModel = require('../models/reviews'); //To get the creator member_id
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
            console.error(error);//For debugging
            if (error.message && error.message.includes('Review creator cannot directly comment on their own review.')) {
                return res.status(403).json({ error: error.message });
            }
            if (error instanceof EMPTY_RESULT_ERROR) {
                return res.status(500).json({ error: error.message });// For custom error from the model
            }
            return res.status(500).json({ error: error.message || 'Failed to create comment due to an unexpected error.' });//error for any other unhandled errors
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
            console.error(error);//Keep for debugging
            return res.status(500).json({ error: error.message || 'Failed to fetch comments due to an unexpected error.' });//error for any unhandled errors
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
            if (deleted) {
                return res.json({ message: 'Comment deleted successfully.' });
            } else {
                return res.status(404).json({ error: 'Comment not found or unauthorized (unexpected).' });
            }
        })
        .catch(function (error) {
            console.error(error); // Keep for debugging
            if (error.message && error.message.includes('Unauthorized: You can only delete your own comments.')) {
                return res.status(403).json({ error: error.message });//Handle logic errors frmo PostgresSql
            }
            if (error.message && error.message.includes('Comment with ID')) { // For "Comment with ID % not found."
                return res.status(404).json({ error: error.message });
            }
            if (error instanceof EMPTY_RESULT_ERROR) { // For custom error from the model
                return res.status(500).json({ error: error.message });
            }
            return res.status(500).json({ error: error.message || 'Failed to delete comment due to an unexpected error.' });//error for any unhandled errors
        });
};

module.exports.checkReviewCreator = function (req, res) {
    const memberId = req.user.memberId;
    const reviewId = parseInt(req.params.reviewId);
    if (!reviewId) {
        return res.status(400).json({ error: 'Review ID is required.' });
    }
    return reviewsModel.getReviewCreatorId(reviewId)
        .then(function (creatorMemberId) { // This will be the member_id of the review creator, or null
            if (creatorMemberId === null) {
                throw new EMPTY_RESULT_ERROR('Review not found.');
            }
            return res.json({ isCreator: creatorMemberId === memberId });
        })
        .catch(function (error) {
            console.error(error);
            if (error instanceof EMPTY_RESULT_ERROR) {// For custom error from the model
                return res.status(404).json({ error: error.message });
            }
            return res.status(500).json({ error: error.message || 'Failed to check review creator status due to an unexpected error.' });//error for any unhandled errors
        });
};