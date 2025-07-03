window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem("token"); // Retrieve the authentication token

    // --- DOM Element References ---
    // Get references to key HTML elements for displaying orders and the review form.
    const tbody = document.querySelector("#product-tbody"); // Table body for past orders
    const reviewProductSpan = document.querySelector("#review-product-id"); // Span to display product name for review
    const productIdInput = document.querySelector("input[name='productId']"); // Hidden input for product ID in review form
    const form = document.querySelector("form"); // The review submission form

    // --- Message Display Setup ---
    // Find or create a div for displaying messages to the user.
    let messageDiv = document.getElementById('message');
    if (!messageDiv) {
        messageDiv = document.createElement('div');
        messageDiv.id = 'message';
        // Apply basic styling for message feedback
        messageDiv.style.marginTop = '10px';
        messageDiv.style.padding = '10px';
        messageDiv.style.border = '1px solid transparent';
        messageDiv.style.borderRadius = '4px';
        // Append the message div to the form if it was created
        if (form) { // Ensure form exists before appending
            form.appendChild(messageDiv);
        } else {
            console.error("Form element not found, cannot append messageDiv.");
            // If the form doesn't exist, messages might not be displayed properly.
        }
    }

    /**
     * Displays a message to the user, with styling indicating success or error.
     * @param {string} message - The text content of the message.
     * @param {boolean} isSuccess - True for a success message (green), false for an error message (red).
     */
    function displayMessage(message, isSuccess = false) {
        if (!messageDiv) { // Guard against messageDiv not being found/created
            console.error("Message display element is null. Cannot display message:", message);
            alert(message); // Fallback to alert
            return;
        }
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
        messageDiv.style.display = 'block'; // Make the message visible
    }

    /**
     * Clears any displayed message and hides the message area.
     */
    function clearMessage() {
        if (messageDiv) { // Guard against messageDiv being null
            messageDiv.textContent = '';
            messageDiv.style.display = 'none';
            // Optionally reset styles if they conflict with default hidden state
            messageDiv.style.color = '';
            messageDiv.style.borderColor = '';
            messageDiv.style.backgroundColor = '';
        }
    }

    // --- Fetch Past Orders and Populate Table ---
    // Make an API request to get all past sale orders for the authenticated user.
    fetch('/saleOrders', {
            headers: {
                Authorization: `Bearer ${token}` // Include the auth token
            }
        })
        .then(response => {
            // Check if the response was successful (status code 2xx).
            // If not, parse the error body and throw an error to be caught.
            if (!response.ok) {
                return response.json().then(errorBody => {
                    throw new Error(errorBody.error || `HTTP error! Status: ${response.status}`);
                });
            }
            return response.json(); // Parse the successful response body
        })
        .then(body => {
            // Handle successful response: populate the table with sale orders.
            const saleOrders = body.saleOrders;

            if (!tbody) { // Ensure tbody exists before manipulating
                console.error("Table body (#product-tbody) not found.");
                displayMessage('Failed to display orders: Table element missing.', false);
                return;
            }
            tbody.innerHTML = ''; // Clear any loading indicators or old content

            if (saleOrders.length === 0) {
                const row = document.createElement("tr");
                row.innerHTML = `<td colspan="10">No past orders found.</td>`; // Span across all expected columns
                tbody.appendChild(row);
                return;
            }

            saleOrders.forEach(saleOrder => {
                const row = document.createElement("tr");
                row.classList.add("product-order-row"); // More specific class name
                
                // Helper to create and append cells for cleaner code
                const createAndAppendCell = (content, parent) => {
                    const cell = document.createElement("td");
                    cell.textContent = content;
                    parent.appendChild(cell);
                };

                // Create and populate individual cells for the order details
                createAndAppendCell(saleOrder.name, row);
                createAndAppendCell(saleOrder.description, row);
                
                // Image cell requires innerHTML
                const imageUrlCell = document.createElement("td");
                imageUrlCell.innerHTML = `<img src="${saleOrder.imageUrl}" alt="Product Image" style="max-width: 80px;">`;
                row.appendChild(imageUrlCell);

                createAndAppendCell(saleOrder.unitPrice, row);
                createAndAppendCell(saleOrder.quantity, row);
                createAndAppendCell(saleOrder.country, row);
                createAndAppendCell(saleOrder.saleOrderId, row);
                createAndAppendCell(new Date(saleOrder.orderDatetime).toLocaleString(), row); // Format datetime
                createAndAppendCell(saleOrder.status, row);

                // Create "Create Review" button cell
                const createReviewCell = document.createElement("td");
                const createReviewBtn = document.createElement("button");
                createReviewBtn.textContent = "Create Review";
                createReviewBtn.classList.add('create-review-btn'); // Add a class for potential styling

                // Enable the review button only for 'COMPLETED' orders
                if (saleOrder.status === 'COMPLETED') {
                    createReviewBtn.addEventListener('click', function () {
                        // When button is clicked, populate review form fields
                        if (reviewProductSpan) reviewProductSpan.textContent = saleOrder.name;
                        if (productIdInput) productIdInput.value = saleOrder.productId;
                        clearMessage(); // Clear any previous messages
                    });
                } else {
                    createReviewBtn.disabled = true; // Disable button for non-completed orders
                    createReviewBtn.title = "Review can only be created for completed orders."; // Add tooltip
                }
                createReviewCell.appendChild(createReviewBtn);
                row.appendChild(createReviewCell);

                tbody.appendChild(row); // Append the completed row to the table body
            });
        })
        .catch(error => {
            // Handle errors during fetching past orders
            console.error("Error fetching past orders:", error);
            displayMessage(`Failed to load your past orders: ${error.message}`, false);
            if (tbody) tbody.innerHTML = `<tr><td colspan="10">Error loading orders. Please try again.</td></tr>`;
        });

    // --- Review Form Submission Handling ---
    // Add an event listener to the review form for submission.
    if (form) { // Ensure the form element exists
        form.addEventListener('submit', function (e) {
            e.preventDefault(); // Prevent the default form submission behavior (page reload)
            clearMessage(); // Clear previous messages

            // Get form input values
            const productId = productIdInput ? productIdInput.value.trim() : '';
            const rating = parseInt(form.rating ? form.rating.value : '');
            const content = form.content ? form.content.value.trim() : '';

            // --- Client-side Validation ---
            if (!productId) {
                displayMessage('Please select a product from your past orders first by clicking "Create Review".', false);
                return;
            }
            if (isNaN(rating) || rating < 1 || rating > 5) {
                displayMessage('Rating must be a number between 1 and 5.', false);
                return;
            }
            if (!content) {
                displayMessage('Please enter your review text.', false);
                return;
            }

            // --- Send Review Data to Backend ---
            fetch('/reviews/create', {
                    method: 'POST', // Use POST method for creating a new review
                    headers: {
                        'Authorization': `Bearer ${token}`, // Include the auth token
                        'Content-Type': 'application/json', // Specify JSON content type
                    },
                    body: JSON.stringify({
                        productId,
                        rating,
                        content
                    }) // Send data as JSON string
                })
                .then(async response => {
                    if (response.ok) { // Check if the response status is 2xx (successful)
                        displayMessage('Review created successfully.', true); // Show success message
                        form.reset(); // Clear the form fields
                        if (reviewProductSpan) reviewProductSpan.textContent = ''; // Clear the product name display
                        // Optionally, re-fetch orders or update the table to reflect the review creation status
                    } else {
                        // If response is not ok, parse error message from backend
                        const errorBody = await response.json();
                        displayMessage(`Error: ${errorBody.error || 'Unknown error occurred while creating review.'}`, false);
                    }
                })
                .catch(err => {
                    // Handle network or unexpected errors during fetch operation
                    console.error("Network or unexpected error during review creation:", err);
                    displayMessage(`Network Error: ${err.message || 'Could not connect to server.'}`, false);
                });
        });
    } else {
        console.error("Review form element not found. Review submission will not work.");
        displayMessage("Review form is missing. Please ensure HTML structure is correct.", false);
    }
});