const { EMPTY_RESULT_ERROR, UNIQUE_VIOLATION_ERROR, DUPLICATE_TABLE_ERROR } = require('../errors');
const saleOrdersModel = require('../models/saleOrders');
const membersModel = require('../models/members');

module.exports.retrieveAll = function (req, res) {
    let memberId = req.user.memberId;
    membersModel
        .isAdmin(memberId)
        .then(function (isAdmin) {
            // If the user is an admin, set memberId to null to retrieve all sale orders (bypassing user-specific filter).
            if (isAdmin) {
                memberId = null; 
            }
            // Pass memberId (either specific or null for admin) to the model to fetch sale orders.
            return saleOrdersModel.retrieveAll(memberId);
        })
        .then(function (saleOrders) {
            return res.json({ saleOrders: saleOrders });
        })
        .catch(function (error) {
            console.error(error);
            // Handle custom error for no results found, returning a 404 status.
            if (error instanceof EMPTY_RESULT_ERROR) {
                return res.status(404).json({ error: error.message });
            }
            // Catch-all for any other server-side errors.
            return res.status(500).json({ error: error.message });
        });
}