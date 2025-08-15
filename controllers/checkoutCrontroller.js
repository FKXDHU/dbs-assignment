const checkoutModel = require('../models/discounts');
const { EMPTY_RESULT_ERROR } = require('../errors');

module.exports.placeOrder = function (req, res) {
    const memberId = req.user.memberId;
    checkoutModel.placeOrders(memberId)
        .then(result => res.json(result))
        .catch(err => {
            console.error(err);
            res.status(400).json({ error: err.message });
        });
};

module.exports.applyDiscount = async function (req, res) {
    try {
        const memberId = req.user?.memberId;
        const { code } = req.body;
        if (!memberId) {
            return res.status(400).json({ error: "Member ID missing" });
        }
        let productDiscount = 0;
        let shippingDiscount = 0;
        let messages = [];
        const cart = await checkoutModel.getCartWithProducts(memberId);
        if (!cart || cart.items.length === 0) {
            return res.status(400).json({ error: "Cart is empty" });
        }
        const subtotal = cart.items.reduce((sum, item) =>
            sum + (parseFloat(item.product.unit_price) * item.quantity), 0
        );
        const totalQty = cart.items.reduce((sum, item) => sum + item.quantity, 0);
        const today = new Date();
        const productDiscounts = await checkoutModel.getActiveProductDiscounts(today);
        for (const d of productDiscounts) {
            let applies = false;
            let discountBase = subtotal;
            if (d.product_id) {
                const productQty = cart.items
                    .filter(i => i.product_id === d.product_id)
                    .reduce((sum, i) => sum + i.quantity, 0);
                const productSubtotal = cart.items
                    .filter(i => i.product_id === d.product_id)
                    .reduce((sum, i) => sum + (parseFloat(i.product.unit_price) * i.quantity), 0);
                applies = (!d.min_quantity || productQty >= d.min_quantity) &&
                        (!d.min_cart_value || productSubtotal >= parseFloat(d.min_cart_value));
                discountBase = productSubtotal;
            } else {
                applies = (!d.min_quantity || totalQty >= d.min_quantity) &&
                        (!d.min_cart_value || subtotal >= parseFloat(d.min_cart_value));
            }
            if (applies) {
                const amount = d.discount_type === "PERCENTAGE"
                    ? discountBase * (parseFloat(d.discount_value) / 100)
                    : parseFloat(d.discount_value);
                productDiscount += amount;
                messages.push(`${d.discount_value}${d.discount_type === "PERCENTAGE" ? "%" : "$"} off ${d.product_id ? 'specific product' : 'products'}`);
            }
        }
        const shippingDiscounts = await checkoutModel.getActiveShippingDiscounts(today);
        for (const d of shippingDiscounts) {
            const applies = (!d.min_quantity || totalQty >= d.min_quantity) &&
                            (!d.min_cart_value || subtotal >= parseFloat(d.min_cart_value));
            if (applies) {
                const amount = d.discount_type === "PERCENTAGE"
                    ? 5 * (parseFloat(d.discount_value) / 100)
                    : parseFloat(d.discount_value);
                shippingDiscount += amount;
                messages.push(`${d.discount_value}${d.discount_type === "PERCENTAGE" ? "%" : "$"} off shipping`);
            }
        }
        if (code) {
            const discountCode = await checkoutModel.getActiveDiscountCode(code.trim(), today);
            if (discountCode) {
                const amount = discountCode.is_percentage
                    ? subtotal * (parseFloat(discountCode.discount_value) / 100)
                    : parseFloat(discountCode.discount_value);
                if (discountCode.discount_type === "PRODUCT") {
                    productDiscount += amount;
                    messages.push(`${discountCode.is_percentage ? `${discountCode.discount_value}%` : `$${discountCode.discount_value}`} off products (code)`);
                } else {
                    shippingDiscount += amount;
                    messages.push(`${discountCode.is_percentage ? `${discountCode.discount_value}%` : `$${discountCode.discount_value}`} off shipping (code)`);
                }
            }
        }
        return res.json({
            productDiscount,
            shippingDiscount,
            message: messages.join(" + ")
        });
    } catch (err) {
        console.error("applyDiscount error:", err);
        return res.status(500).json({ error: "Server error" });
    }
};
