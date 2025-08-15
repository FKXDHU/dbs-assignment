window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");
    const cartProductId = localStorage.getItem("cartProductId");

    if (!token) {
        alert("You must be logged in to add items to your cart.");
        return;
    }

    const productIdInput = document.querySelector("input[name='productId']");
    const quantityInput = document.querySelector("input[name='quantity']");
    const form = document.querySelector("form");
    // Pre-fill productId input
    if (productIdInput && cartProductId) {
        productIdInput.value = cartProductId;
    }
    // Default quantity = 1
    if (quantityInput) {
        quantityInput.value = 1;
        quantityInput.min = 1; 
        quantityInput.step = 1; 
    }
    if (form) {
        form.addEventListener("submit", function (event) {
            event.preventDefault();

            const productId = parseInt(productIdInput.value, 10);
            const quantity = parseInt(quantityInput.value, 10);

            // Validate inputs
            if (isNaN(productId) || productId <= 0) {
                alert("Invalid product ID.");
                return;
            }
            if (isNaN(quantity) || quantity < 1) {
                alert("Quantity must be at least 1.");
                return;
            }

            fetch('/carts/create', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ productId, quantity })
            })
            .then(res => res.json())
            .then(data => {
                if (data.error) throw new Error(data.error);
                alert("Item added to cart successfully!");
                window.location.href = "/cart/retrieve/all";
            })
            .catch(err => alert("Failed to add to cart: " + err.message));
        });
    }
});
