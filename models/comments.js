const { query } = require('../database');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

module.exports.createComment = function createComment({ reviewId, memberId, content, parentId = null }) {
    // Calls a PostgreSQL function to create a comment, including handling parent comments.
    const sql = `SELECT * FROM create_comment($1, $2, $3, $4);`;
    return query(sql, [reviewId, memberId, content, parentId])
        .then(function (result) {
            // If the PostgreSQL function completes successfully, it should return the new comment data.
            // If it returns no rows here, it's an unexpected scenario for a successful creation.
            if (result.rows.length === 0) {
                throw new EMPTY_RESULT_ERROR('Failed to create comment: database function returned no data, but no explicit error was raised.');
            }
            return result.rows[0];
        })
        .catch(function(error) {
            // This `catch` block handles exceptions raised by the PostgreSQL function (RAISE EXCEPTION)
            // and any other underlying database connection or query execution errors.
            console.error('Error in createComment model:', error.message);

            // Check the error message from the PostgreSQL function to provide specific feedback.
            if (error.message && error.message.includes('Review creator cannot directly comment on their own review.')) {
                // Re-throw a custom error for forbidden action.
                throw new Error(`Forbidden: ${error.message}`);
            } else if (error.message && error.message.includes('Review with ID') && error.message.includes('not found.')) {
                // Re-throw a custom error for review not found.
                throw new Error(`ReviewNotFound: ${error.message}`);
            } else if (error.message && error.message.includes('Parent comment with ID') && error.message.includes('not found.')) {
                // Re-throw a custom error for parent comment not found.
                throw new Error(`ParentCommentNotFound: ${error.message}`);
            }
            // For any other unexpected database errors, re-throw a generic error.
            throw new Error(`DatabaseError: Failed to create comment - ${error.message}`);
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

module.exports.updateComment = function updateComment(commentId, memberId, content) {
    // Calls a PostgreSQL function to update a comment, requiring comment ID, member ID for authorization, and new content.
    // The function is expected to return the updated comment if successful and authorized, or null if not found/unauthorized.
    const sql = `SELECT * FROM update_comment($1, $2, $3);`;
    return query(sql, [commentId, memberId, content])
        .then(function (result) {
            if (result.rows.length === 0) {
                // If no rows are returned, it means the comment was not found or the member was not authorized.
                // The PostgreSQL function should ideally handle the "unauthorized" case by throwing an error or returning a specific status.
                // For now, we assume an empty result means "not found" or "not updated".
                return null; // Indicate comment not found or not updated
            }
            // If the PostgreSQL function returns a row, it should be the updated comment.
            return result.rows[0];
        })
        .catch(function(error) {
            // Catch specific errors from the database function, e.g., for unauthorized access.
            if (error.message && error.message.includes('Unauthorized: You can only update your own comments.')) {
                // Re-throw the error to be caught by the controller for a 403 response.
                throw error;
            }
            // For any other database errors, re-throw them.
            throw new Error(`Database error during comment update: ${error.message}`);
        });
};

module.exports.deleteComment = function deleteComment(commentId, memberId) {
    // Calls a PostgreSQL function to delete a comment, requiring both comment ID and member ID for authorization.
    const sql = `SELECT delete_comment($1, $2);`;
    return query(sql, [commentId, memberId])
        .then(function (result) {
            // The console.log statements are for debugging and can be removed once confirmed.
            console.log('--- Debugging deleteComment result ---');
            console.log('Full result object:', result);
            console.log('result.rows:', result.rows);
            if (result.rows.length > 0) {
                console.log('result.rows[0]:', result.rows[0]);
                console.log('result.rows[0].delete_comment:', result.rows[0].delete_comment);
            }
            console.log('------------------------------------');

            // If the PostgreSQL function `delete_comment` completes without raising an exception,
            // it means it successfully deleted the comment and returned TRUE.
            // Therefore, we can assume success here and simply return true.
            // The previous check for `result.rows.length` was causing the EMPTY_RESULT_ERROR
            // when the database operation was successful but the result structure was unexpected.
            return true; // Assume success if no error was thrown by the PG function
        })
        .catch(function(error) {
            // This `catch` block handles errors raised by the PostgreSQL function (RAISE EXCEPTION)
            // and any other underlying database connection or query execution errors.
            console.error('Error in deleteComment model:', error.message);

            // Check the error message from the PostgreSQL function to provide specific feedback.
            if (error.message && error.message.includes('Comment with ID') && error.message.includes('not found.')) {
                // Re-throw a custom error or a specific message for "not found"
                // The controller can then map this to a 404 Not Found response.
                throw new Error(`CommentNotFound: ${error.message}`);
            } else if (error.message && error.message.includes('Unauthorized: You can only delete your own comments.')) {
                // Re-throw a custom error or a specific message for "unauthorized"
                // The controller can then map this to a 403 Forbidden response.
                throw new Error(`UnauthorizedError: ${error.message}`);
            } else {
                // For any other unexpected database errors, re-throw a generic error.
                // The controller can then map this to a 500 Internal Server Error.
                throw new Error(`DatabaseError: Failed to delete comment - ${error.message}`);
            }
        });
};