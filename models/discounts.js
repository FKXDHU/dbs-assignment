const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { EMPTY_RESULT_ERROR } = require('../errors');

module.exports.getCartWithProducts = async function (memberId) {
    const cart = await prisma.cart.findFirst({
        where: { member_id: memberId },
        include: { items: { include: { product: true } } }
    });

    if (!cart) throw EMPTY_RESULT_ERROR;
    return cart;
};

module.exports.getActiveProductDiscounts = async function (today) {
    return prisma.product_discount.findMany({
        where: {
            start_date: { lte: today },
            end_date: { gte: today }
        }
    });
};

module.exports.getActiveShippingDiscounts = async function (today) {
    return prisma.shipping_discount.findMany({
        where: {
            start_date: { lte: today },
            end_date: { gte: today }
        }
    });
};

module.exports.getActiveDiscountCode = async function (code, today) {
    return prisma.discount_code.findFirst({
        where: {
            code: { equals: code, mode: 'insensitive' },
            start_date: { lte: today },
            end_date: { gte: today }
        }
    });
};

module.exports.placeOrders = async function (memberId) {
    const id = Number(memberId);
    if (!id) throw new Error("Invalid memberId");
    try {
        await prisma.$executeRawUnsafe(`CALL place_orders(${id})`);
        return { success: true, message: 'Order placed and new cart created.' };
    } catch (err) {
        if (err.message.includes('INSUFFICIENT_STOCK')) {
            throw new Error('Could not place order: insufficient quantity for all items.');
        }
        throw err;
    }
};
