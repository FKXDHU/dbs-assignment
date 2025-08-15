
const { EMPTY_RESULT_ERROR, UNIQUE_VIOLATION_ERROR } = require('../errors');
const cartsModel = require('../models/carts');

module.exports.createCartItems = function (req, res) {
    const memberId = req.user.memberId;
    const { productId, quantity } = req.body;
    cartsModel.createCartItems(memberId, Number(productId), Number(quantity))
        .then(data => res.status(201).json(data))
        .catch(err => {
            if (err.code === UNIQUE_VIOLATION_ERROR) {
                res.status(409).json({ error: 'Item already exists in cart.' });
            } else {
                res.status(err === EMPTY_RESULT_ERROR ? 404 : 500).json({ error: err.message });
            }
        });
};

module.exports.updateCartItems = function (req, res) {
    const memberId = req.user.memberId;
    const { productId, quantity } = req.body;
    cartsModel.updateCartItems(memberId, Number(productId), Number(quantity))
        .then(data => res.json(data))
        .catch(err => {
            res.status(err === EMPTY_RESULT_ERROR ? 404 : 500).json({ error: err.message });
        });
};

module.exports.retrieveCartItems = function (req, res) {
    const memberId = req.user.memberId;
    cartsModel.getCartItems(memberId)
        .then(data => res.json(data))
        .catch(err => {
            res.status(err === EMPTY_RESULT_ERROR ? 404 : 500).json({ error: err.message });
        });
};

module.exports.deleteCartItems = function (req, res) {
    const memberId = req.user.memberId;
    const { productId } = req.params;
    cartsModel.deleteCartItems(memberId, Number(productId))
        .then(data => res.json(data))
        .catch(err => {
            res.status(err === EMPTY_RESULT_ERROR ? 404 : 500).json({ error: err.message });
        });
};

module.exports.getCartSummary = function (req, res) {
    const memberId = req.user.memberId;
    cartsModel.getCartSummary(memberId)
        .then(data => res.json(data))
        .catch(err => {
            res.status(err === EMPTY_RESULT_ERROR ? 404 : 500).json({ error: err.message });
        });
};


