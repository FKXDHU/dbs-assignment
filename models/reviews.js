const { query } = require('../database');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

module.exports.getReviews = function getReviews(memberId) {
    const sql = `SELECT * FROM get_reviews($1);`;
    return query(sql, [memberId]).then(result => result.rows);
};

module.exports.getReviewById = function(reviewId, memberId) {
    const sql = `SELECT * FROM review WHERE id = $1 AND member_id = $2`;
    return query(sql, [reviewId, memberId])
        .then(result => result.rows[0]);
};

module.exports.getReviewCreatorId = function(reviewId) {
    const sql = `SELECT member_id FROM review WHERE id = $1;`;
    return query(sql, [reviewId])
        .then(result => {
            if (result.rows.length === 0) {
                return null;
            }
            return result.rows[0].member_id;
        });
};

module.exports.createReview = function createReview({ memberId, productId, rating, content }) {
    const sql = `SELECT * FROM create_review($1, $2, $3, $4);`;
    return query(sql, [memberId, productId, rating, content])
    .then(result => result.rows[0]);
};

module.exports.updateReview = function updateReview({ reviewId, memberId, rating, content }) {
    const sql = `SELECT update_review($1, $2, $3, $4);`;
    return query(sql, [reviewId, memberId, rating, content]);
};

module.exports.deleteReview = function deleteReview(reviewId, memberId) {
    const sql = `SELECT delete_review($1, $2);`;
    return query(sql, [reviewId, memberId]);
};

module.exports.getReviewsByProductId = function(productId) {
    const sql = `
        SELECT r.id, r.member_id, r.product_id, r.rating, r.content, r.created_at, r.updated_at, m.username
        FROM review r
        JOIN member m ON r.member_id = m.id
        WHERE r.product_id = $1
        ORDER BY r.created_at DESC;
    `;
    return query(sql, [productId]).then(result => result.rows);
};