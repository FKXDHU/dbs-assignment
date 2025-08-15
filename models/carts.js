const prisma = require('../utils/prisma');
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors');

module.exports.createCartItems = async function (memberId, productId, quantity) {
    if (!Number.isInteger(quantity) || quantity < 1) {
        throw new Error("Quantity must be a positive integer.");
    }
    let cart = await prisma.cart.findFirst({
        where: { member_id: memberId },
    });
    if (!cart) {
        cart = await prisma.cart.create({
            data: { member_id: memberId },
        });
    }
    const existingItem = await prisma.cart_item.findUnique({
        where: { unique_product_per_cart: { cart_id: cart.id, product_id: productId } },
    });
    if (existingItem) {
        return prisma.cart_item.update({
            where: { id: existingItem.id },
            data: { quantity: existingItem.quantity + quantity },
        });
    }
    return prisma.cart_item.create({
        data: { cart_id: cart.id, product_id: productId, quantity },
    });
};

module.exports.getCartItems = async function (memberId) {
    const cart = await prisma.cart.findFirst({
        where: { member_id: memberId },
        include: {
            items: {
                include: { product: true },
            },
        },
    });
    if (!cart || cart.items.length === 0) {
        throw EMPTY_RESULT_ERROR;
    }
    return cart.items;
};

module.exports.updateCartItems = async function (memberId, productId, quantity) {
    if (!Number.isInteger(quantity) || quantity < 1) {
        throw new Error("Quantity must be a positive integer.");
    }
    const cart = await prisma.cart.findFirst({
        where: { member_id: memberId },
    });
    if (!cart) throw EMPTY_RESULT_ERROR;
    const updated = await prisma.cart_item.updateMany({
        where: { cart_id: cart.id, product_id: productId },
        data: { quantity },
    });
    if (updated.count === 0) throw EMPTY_RESULT_ERROR;
    return updated;
};

module.exports.deleteCartItems = async function (memberId, productId) {
    const cart = await prisma.cart.findFirst({
        where: { member_id: memberId },
    });
    if (!cart) throw EMPTY_RESULT_ERROR;
    const deleted = await prisma.cart_item.deleteMany({
        where: { cart_id: cart.id, product_id: productId },
    });
    if (deleted.count === 0) throw EMPTY_RESULT_ERROR;
    return deleted;
};

module.exports.getCartSummary = async function (memberId) {
    const cart = await prisma.cart.findFirst({
        where: { member_id: memberId },
        include: {
            items: {
                include: { product: true },
            },
        },
    });
    if (!cart || cart.items.length === 0) throw EMPTY_RESULT_ERROR;
    const totalQuantity = cart.items.reduce((sum, item) => sum + item.quantity, 0);
    const totalCost = cart.items.reduce(
        (sum, item) => sum + item.quantity * item.product.unit_price,
        0
    );
    return { totalQuantity, totalCost };
};
