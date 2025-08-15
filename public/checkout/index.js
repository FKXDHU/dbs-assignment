let subtotal = 0;
let totalQuantity = 0;
let productDiscount = 0;
let shippingCost = 5; // default standard shipping
let shippingDiscount = 0;

window.addEventListener("DOMContentLoaded", function () {
    const token = localStorage.getItem("token");
    fetch('/carts/retrieve/all', {
        headers: { Authorization: `Bearer ${token}` }
    })
    .then(res => res.json())
    .then(items => {
        if (items.error) throw new Error(items.error);
        renderCart(items);
        calculateSummary();
    })
    .catch(err => alert(err.message));

    document.getElementById("shipping-method").addEventListener("change", function () {
        shippingCost = parseFloat(this.selectedOptions[0].dataset.cost);
        calculateSummary();
    });

    document.getElementById("apply-discount").addEventListener("click", function () {
        const code = document.getElementById("discount-code").value.trim();
        const token = localStorage.getItem("token");

        fetch('/checkout/apply-discount', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ code })
        })
        .then(res => res.json())
        .then(result => {
            if (result.error) throw new Error(result.error);
            productDiscount = Number(result.productDiscount) || 0;
            shippingDiscount = Number(result.shippingDiscount) || 0;
            calculateSummary();
            alert(result.message || "Discount applied!");
        })
        .catch(err => alert(err.message));
    });

    document.getElementById("place-order").addEventListener("click", function () {
        fetch('/checkout/place-order', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` }
        })
        .then(res => res.json())
        .then(result => {
            if (result.error) throw new Error(result.error);
            alert(result.message || "Order placed successfully!");
            location.reload();
        })
        .catch(err => alert(err.message));
    });
});

function renderCart(items) {
    const tbody = document.getElementById("cart-items-tbody");
    tbody.innerHTML = "";
    subtotal = 0;
    totalQuantity = 0;
    items.forEach(item => {
        const row = document.createElement("tr");
        const desc = document.createElement("td");
        const price = document.createElement("td");
        const qty = document.createElement("td");
        const sub = document.createElement("td");
        desc.textContent = item.product.description;
        price.textContent = parseFloat(item.product.unit_price).toFixed(2);
        qty.textContent = item.quantity;
        sub.textContent = (parseFloat(item.product.unit_price) * item.quantity).toFixed(2);
        subtotal += parseFloat(item.product.unit_price) * item.quantity;
        totalQuantity += item.quantity;
        row.appendChild(desc);
        row.appendChild(price);
        row.appendChild(qty);
        row.appendChild(sub);
        tbody.appendChild(row);
    });
}

function calculateSummary() {
    document.getElementById("total-quantity").textContent = totalQuantity;
    document.getElementById("subtotal").textContent = subtotal.toFixed(2);
    document.getElementById("product-discount").textContent = productDiscount.toFixed(2);
    document.getElementById("shipping-cost").textContent = shippingCost.toFixed(2);
    document.getElementById("shipping-discount").textContent = shippingDiscount.toFixed(2);
    document.getElementById("final-total").textContent =
        (subtotal - productDiscount + shippingCost - shippingDiscount).toFixed(2);
}
