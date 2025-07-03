const { query } = require('../database');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

module.exports.getReviews = function getReviews(memberId) {
    // Calls a PostgreSQL function to retrieve all reviews for a specific member.
    const sql = `SELECT * FROM get_reviews($1);`;
    return query(sql, [memberId]).then(result => result.rows);
};

module.exports.getReviewById = function(reviewId, memberId) {
    // Retrieves a specific review by its ID and ensures it belongs to the given member ID.
    const sql = `SELECT * FROM review WHERE id = $1 AND member_id = $2`;
    return query(sql, [reviewId, memberId])
        .then(result => result.rows[0]); // Returns the single review object or undefined if not found.
};

module.exports.getReviewCreatorId = function(reviewId) {
    // Fetches only the member_id for a given review, useful for authorization checks.
    const sql = `SELECT member_id FROM review WHERE id = $1;`;
    return query(sql, [reviewId])
        .then(result => {
            // Returns null if no review is found with the given ID.
            if (result.rows.length === 0) {
                return null;
            }
            return result.rows[0].member_id;
        });
};

module.exports.createReview = function createReview({ memberId, productId, rating, content }) {
    // Calls a PostgreSQL function to create a new review.
    const sql = `SELECT * FROM create_review($1, $2, $3, $4);`;
    return query(sql, [memberId, productId, rating, content])
    .then(result => result.rows[0]); // Assumes the function returns the newly created review.
};

module.exports.updateReview = function updateReview({ reviewId, memberId, rating, content }) {
    // Calls a PostgreSQL function to update an existing review, ensuring member ownership.
    const sql = `SELECT update_review($1, $2, $3, $4);`;
    return query(sql, [reviewId, memberId, rating, content]); // The function likely handles the update status internally.
};

module.exports.deleteReview = function deleteReview(reviewId, memberId) {
    // Calls a PostgreSQL function to delete a review, requiring both review ID and member ID for authorization.
    const sql = `SELECT delete_review($1, $2);`;
    return query(sql, [reviewId, memberId]); // The function likely handles the deletion status internally.
};

module.exports.getReviewsByProductId = function(productId) {
    // Retrieves all reviews for a specific product, joining with member table to get username.
    const sql = `
        SELECT r.id, r.member_id, r.product_id, r.rating, r.content, r.created_at, r.updated_at, m.username
        FROM review r
        JOIN member m ON r.member_id = m.id
        WHERE r.product_id = $1
        ORDER BY r.created_at DESC;
    `;
    return query(sql, [productId]).then(result => result.rows);
};