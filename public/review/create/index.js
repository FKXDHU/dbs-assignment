// you can modify the code 
window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token");
    const tbody = document.querySelector("#product-tbody");
    const reviewProductSpan = document.querySelector("#review-product-id");
    const productIdInput = document.querySelector("input[name='productId']");
    const form = document.querySelector("form");
    let messageDiv = document.getElementById('message');
    if (!messageDiv) {
        messageDiv = document.createElement('div');
        messageDiv.id = 'message';
        messageDiv.style.marginTop = '10px';
        messageDiv.style.padding = '10px';
        messageDiv.style.border = '1px solid transparent'; 
        messageDiv.style.borderRadius = '4px';
        form.appendChild(messageDiv);
    }
    function displayMessage(message, isSuccess = false) {
        messageDiv.textContent = message;
        if (isSuccess) {
            messageDiv.style.color = 'green';
            messageDiv.style.borderColor = '#d4edda';
            messageDiv.style.backgroundColor = '#d4edda';
        } else {
            messageDiv.style.color = 'red';
            messageDiv.style.borderColor = '#f8d7da'; 
            messageDiv.style.backgroundColor = '#f8d7da';
        }
        messageDiv.style.display = 'block';
    }
    function clearMessage() {
        messageDiv.textContent = '';
        messageDiv.style.display = 'none';
    }
    fetch('/saleOrders', {headers: {Authorization: `Bearer ${token}`}})
    .then(response => response.json())
    .then(body => {
        if (body.error) throw new Error(body.error);
        const saleOrders = body.saleOrders;
        tbody.innerHTML = '';
        saleOrders.forEach(saleOrder => {
            const row = document.createElement("tr");
            row.classList.add("product");
            const nameCell = document.createElement("td");
            const descriptionCell = document.createElement("td");
            const unitPriceCell = document.createElement("td");
            const quantityCell = document.createElement("td");
            const countryCell = document.createElement("td");
            const imageUrlCell = document.createElement("td");
            const orderId = document.createElement("td");
            const orderDatetimeCell = document.createElement("td");
            const statusCell = document.createElement("td");
            const createReviewCell = document.createElement("td");
            nameCell.textContent = saleOrder.name;
            descriptionCell.textContent = saleOrder.description;
            unitPriceCell.textContent = saleOrder.unitPrice;
            quantityCell.textContent = saleOrder.quantity;
            countryCell.textContent = saleOrder.country;
            imageUrlCell.innerHTML = `<img src="${saleOrder.imageUrl}" alt="Product Image" style="max-width: 80px;">`;
            orderId.textContent = saleOrder.saleOrderId;
            orderDatetimeCell.textContent = new Date(saleOrder.orderDatetime).toLocaleString();
            statusCell.textContent = saleOrder.status;
            const createReviewBtn = document.createElement("button");
            createReviewBtn.textContent = "Create Review";
            if (saleOrder.status === 'COMPLETED') { 
                createReviewBtn.addEventListener('click', function () {
                    reviewProductSpan.textContent = saleOrder.name;
                    productIdInput.value = saleOrder.productId;
                    clearMessage();
                });
            } else {
                createReviewBtn.disabled = true;
                createReviewBtn.title = "Review can only be created for completed orders.";
            }
            createReviewCell.appendChild(createReviewBtn);
            row.appendChild(nameCell);
            row.appendChild(descriptionCell);
            row.appendChild(imageUrlCell);
            row.appendChild(unitPriceCell);
            row.appendChild(quantityCell);
            row.appendChild(countryCell);
            row.appendChild(orderId);
            row.appendChild(orderDatetimeCell);
            row.appendChild(statusCell);
            row.appendChild(createReviewCell);
            tbody.appendChild(row);
        });
    })
    .catch(error => {
        console.error(error);
        displayMessage('Failed to load your past orders.', false);
    });
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        clearMessage();
        const productId = productIdInput.value.trim();
        const rating = parseInt(form.rating.value);
        const content = form.content.value.trim();
        if (!productId) {
            displayMessage('Please select a product from your past orders first.', false);
            return;
        }
        if (isNaN(rating) || rating < 1 || rating > 5) {
            displayMessage('Rating must be between 1 and 5.', false);
            return;
        }
        if (!content) {
            displayMessage('Please enter your review text.', false);
            return;
        }
        fetch('/reviews/create', {method: 'POST',headers: {'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json',}, body: JSON.stringify({ productId, rating, content })})
        .then(async response => {
            if (response.ok) {
                displayMessage('Review created successfully.', true);
                form.reset();
                reviewProductSpan.textContent = '';
            } else {
                const errorBody = await response.json();
                displayMessage(`Error: ${errorBody.error || 'Unknown error occurred while creating review.'}`, false);
            }
        })
        .catch(err => {
            console.error(err);
            displayMessage(`Network Error: ${err.message}`, false);
        });
    });
});