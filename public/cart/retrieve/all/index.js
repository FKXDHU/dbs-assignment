window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");
    if (!token) {
        alert("You must be logged in to view your cart.");
        return;
    }
    const checkoutButton = document.getElementById("checkout-button");
    if (checkoutButton) {
        checkoutButton.addEventListener("click", function () {
            window.location.href = "/checkout";
        });
    }
    fetchCartItems(token)
        .then(function () {
            return fetchCartSummary(token);
        });
});

function fetchCartItems(token) {
    return fetch('/carts/retrieve/all', {
        headers: {
            Authorization: `Bearer ${token}`
        }
    })
    .then(res => res.json())
    .then(body => {
        if (body.error) throw new Error(body.error);

        const cartItems = Array.isArray(body) ? body : body.cartItems || [];
        const tbody = document.querySelector("#cart-items-tbody");
        tbody.innerHTML = "";

        cartItems.forEach(function (cartItem) {
            const row = document.createElement("tr");

            const descriptionCell = document.createElement("td");
            descriptionCell.textContent = cartItem.product.description;

            const countryCell = document.createElement("td");
            countryCell.textContent = cartItem.product.country;

            const subTotalCell = document.createElement("td");
            subTotalCell.textContent = (parseFloat(cartItem.product.unit_price) * cartItem.quantity).toFixed(2);

            const unitPriceCell = document.createElement("td");
            unitPriceCell.textContent = parseFloat(cartItem.product.unit_price).toFixed(2);
            const quantityCell = document.createElement("td");
            const quantityInput = document.createElement("input");
            quantityInput.type = "number";
            quantityInput.value = cartItem.quantity;
            quantityInput.min = "1";
            quantityInput.step = "1"; 
            quantityCell.appendChild(quantityInput);

            // Update button
            const updateButtonCell = document.createElement("td");
            const updateButton = document.createElement("button");
            updateButton.textContent = "Update";
            updateButton.addEventListener("click", function () {
                const updatedQuantity = Number(quantityInput.value);
                if (!Number.isInteger(updatedQuantity) || updatedQuantity < 1) {
                    alert("Quantity must be a positive whole number.");
                    quantityInput.value = cartItem.quantity; // reset
                    return;
                }
                const productIdToUpdate = cartItem.product_id;
                if (!Number.isInteger(productIdToUpdate) || productIdToUpdate <= 0) {
                    alert("Invalid product ID.");
                    return;
                }
                fetch('/carts/update', {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        productId: productIdToUpdate,
                        quantity: updatedQuantity
                    })
                })
                .then(res => res.json())
                .then(data => {
                    if (data.error) throw new Error(data.error);
                    location.reload();
                })
                .catch(err => alert("Failed to update cart: " + err.message));
            });
            updateButtonCell.appendChild(updateButton);

            // Delete button
            const deleteButtonCell = document.createElement("td");
            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.addEventListener("click", function () {
                const productIdToDelete = cartItem.product_id;
                if (!Number.isInteger(productIdToDelete) || productIdToDelete <= 0) {
                    alert("Invalid product ID.");
                    return;
                }

                fetch(`/carts/delete/${productIdToDelete}`, {
                    method: 'DELETE',
                    headers: { Authorization: `Bearer ${token}` }
                })
                .then(res => res.json())
                .then(data => {
                    if (data.error) throw new Error(data.error);
                    location.reload();
                })
                .catch(err => alert("Failed to delete item: " + err.message));
            });
            deleteButtonCell.appendChild(deleteButton);

            row.appendChild(descriptionCell);
            row.appendChild(countryCell);
            row.appendChild(subTotalCell);
            row.appendChild(unitPriceCell);
            row.appendChild(quantityCell);
            row.appendChild(updateButtonCell);
            row.appendChild(deleteButtonCell);

            tbody.appendChild(row);
        });
    })
    .catch(err => alert("Error loading cart: " + err.message));
}

function fetchCartSummary(token) {
    return fetch('/carts/summary', {
        headers: {
            Authorization: `Bearer ${token}`
        }
    })
    .then(res => res.json())
    .then(body => {
        if (body.error) throw new Error(body.error);

        const summary = body.cartSummary || body;
        const cartSummaryDiv = document.querySelector("#cart-summary");
        cartSummaryDiv.innerHTML = "";

        const totalQtyLabel = document.createElement("label");
        totalQtyLabel.textContent = "Total Quantity: ";
        const totalQtyValue = document.createElement("span");
        totalQtyValue.textContent = summary.totalQuantity;

        const totalPriceLabel = document.createElement("label");
        totalPriceLabel.textContent = "Total Checkout Price: ";
        const totalPriceValue = document.createElement("span");
        totalPriceValue.textContent = parseFloat(summary.totalCost).toFixed(2);

        cartSummaryDiv.appendChild(totalQtyLabel);
        cartSummaryDiv.appendChild(totalQtyValue);
        cartSummaryDiv.appendChild(document.createElement("br"));
        cartSummaryDiv.appendChild(totalPriceLabel);
        cartSummaryDiv.appendChild(totalPriceValue);
    })
    .catch(err => alert("Error loading cart summary: " + err.message));
}
