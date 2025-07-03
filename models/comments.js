const { query } = require('../database');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

module.exports.createComment = function createComment({ reviewId, memberId, content, parentId = null }) {
    // Calls a PostgreSQL function to create a comment, including handling parent comments.
    const sql = `SELECT * FROM create_comment($1, $2, $3, $4);`;
    return query(sql, [reviewId, memberId, content, parentId])
        .then(function (result) {
            // Throws an error if the database function doesn't return the expected new comment data.
            if (result.rows.length === 0) {
                throw new EMPTY_RESULT_ERROR('Failed to create comment: no data returned from database function.');
            }
            return result.rows[0];
        });
};

module.exports.getCommentsByReviewId = function getCommentsByReviewId(reviewId) {
    // Calls a PostgreSQL function to retrieve all comments for a given review ID.
    const sql = `SELECT * FROM get_comments_for_review($1);`;
    return query(sql, [reviewId])
        .then(function (result) {
            return result.rows;
        }); 
};

module.exports.deleteComment = function deleteComment(commentId, memberId) {
    // Calls a PostgreSQL function to delete a comment, requiring both comment ID and member ID for authorization.
    const sql = `SELECT delete_comment($1, $2);`;
    return query(sql, [commentId, memberId])
        .then(function (result) {
            // Checks if the database function returned a valid boolean indicating deletion status.
            if (result.rows.length === 0 || typeof result.rows[0].delete_comment === 'undefined') {
                throw new EMPTY_RESULT_ERROR('Failed to delete comment: unexpected result from database function.');
            }
            // Returns the boolean result from the database function (e.g., true for deleted, false for not found/unauthorized).
            return result.rows[0].delete_comment; 
        });
};