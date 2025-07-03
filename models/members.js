const { query } = require('../database');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

module.exports.isAdmin = function isAdmin(memberId) {
    const sql = `SELECT * FROM member m JOIN member_role r ON m.role=r.id WHERE m.id = $1 AND role = 2`;
    return query(sql, [memberId])
        .then(function (result) {
            const rows = result.rows;
            console.log(rows, rows.length);
            if (rows.length == 1)
                return true;
            return false;
        })
        .catch(function (error) {
            throw new Error(`SQL Error [${error.code || 'UNKNOWN'}]: ${error.message}`);
        });
};

module.exports.retrieveByUsername = function retrieveByUsername(username) {
    const sql = 'SELECT * FROM member WHERE username = $1';
    return query(sql, [username]).then(function (result) {
        const rows = result.rows;
        return rows[0];
    });
};

module.exports.retrieveSalesOrderSummary = function retrieveSalesOrderSummary({gender, productType, startDate, endDate, minAge, maxAge, sort_by, sort_order }) {
    const sql = `SELECT * FROM get_sale_order_summary($1::TEXT, $2::TEXT, $3::DATE, $4::DATE, $5::INTEGER, $6::INTEGER, $7::TEXT, $8::TEXT);`;
    const params = [gender, productType, startDate, endDate, minAge, maxAge, sort_by, sort_order];
    console.log('Model: Parameters passed to get_sale_order_summary:', params);
    return query(sql, params)
        .then(result => result.rows)
        .catch(error => {
            console.error('Error fetching sale order summary from DB:', error);
            throw new Error(`Database Error [${error.code || 'UNKNOWN'}]: ${error.message}`);
        });
};