window.addEventListener('DOMContentLoaded', function () {
    // Retrieve authentication token and review ID from local storage.
    const token = localStorage.getItem('token');
    const reviewIdFromLocalStorage = localStorage.getItem('reviewId');

    // Get references to key DOM elements.
    const form = document.querySelector('form');
    const reviewIdInput = form ? form.querySelector('input[name="reviewId"]') : null;
    const submitButton = form ? form.querySelector('button[type="submit"]') : null;

    // --- Message Display Setup ---
    // Get the dedicated message display area.
    const messageDiv = document.getElementById('delete-review-message');

    // Apply initial styling to the message div.
    if (messageDiv) {
        messageDiv.style.display = 'none'; // Keep hidden initially
        messageDiv.style.marginTop = '10px';
        messageDiv.style.padding = '10px';
        messageDiv.style.border = '1px solid transparent';
        messageDiv.style.borderRadius = '4px';
    } else {
        console.error("Message display element with ID 'delete-review-message' not found.");
        // If messageDiv is missing, messages won't be displayed, which is a critical UI issue.
    }

    /**
     * Displays a styled message to the user within the `messageDiv`.
     * @param {string} message - The text content to display.
     * @param {boolean} isSuccess - If true, styles the message for success (green); otherwise, for error (red).
     */
    function displayMessage(message, isSuccess = false) {
        if (!messageDiv) {
            console.error("Message display element not available for displaying:", message);
            return; // Exit if messageDiv is not found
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
     * Clears the displayed message and hides the `messageDiv`.
     */
    function clearMessage() {
        if (messageDiv) {
            messageDiv.textContent = '';
            messageDiv.style.display = 'none';
            // Reset styles to default/transparent state
            messageDiv.style.color = '';
            messageDiv.style.borderColor = '';
            messageDiv.style.backgroundColor = '';
        }
    }

    // --- Initial Form Setup ---
    // Populate the review ID input field and manage form state based on `reviewIdFromLocalStorage`.
    if (reviewIdInput && form) { // Ensure form elements exist
        if (reviewIdFromLocalStorage) {
            reviewIdInput.value = reviewIdFromLocalStorage;
            reviewIdInput.readOnly = true; // Make the input read-only to prevent user modification
            clearMessage(); // Clear any pre-existing messages
        } else {
            // If no review ID is found, disable form submission and inform the user.
            displayMessage('No Review ID found in your session. Please select a review to delete from the reviews list.', false);
            if (submitButton) {
                submitButton.disabled = true; // Disable the submit button
            }
            reviewIdInput.readOnly = true;
            reviewIdInput.value = 'N/A'; // Indicate that no ID is available
        }
    } else {
        console.error("Form or review ID input element not found. Deletion functionality may not work.");
        displayMessage("Page elements missing. Review deletion unavailable.", false);
    }


    // --- Form Submission Handling ---
    // Add an event listener to the form to handle review deletion upon submission.
    if (form) {
        form.addEventListener('submit', async function (e) {
            e.preventDefault(); // Prevent the default form submission (page reload)
            clearMessage(); // Clear any previous messages

            // Confirm deletion with the user, providing a strong warning.
            if (!confirm('Are you absolutely sure you want to delete this review? This action cannot be undone.')) {
                return; // Stop if the user cancels
            }

            const idToDelete = reviewIdInput ? reviewIdInput.value : null; // Use value from the input, which came from local storage

            // Double-check if the ID is still valid before sending the request.
            if (!idToDelete || idToDelete === 'N/A') {
                displayMessage('Cannot delete: Review ID is missing or invalid.', false);
                return;
            }

            try {
                // Send a DELETE request to the backend API.
                const response = await fetch(`/reviews/delete/${idToDelete}`, {
                    method: 'DELETE',
                    headers: {
                        'Authorization': `Bearer ${token}`, // Include the authentication token
                        'Content-Type': 'application/json' // Specify content type even for DELETE, though not always strictly needed for an empty body
                    }
                });

                if (response.ok) { // Check if the response status is 2xx (successful)
                    displayMessage('Review deleted successfully!', true);
                    // Redirect the user to the reviews list page after a short delay
                    setTimeout(() => {
                        window.location.href = '/review/retrieve/all/';
                    }, 1500); // 1.5-second delay
                } else {
                    // If the response is not OK, parse the error message from the backend.
                    const errorBody = await response.json();
                    displayMessage(`Error: ${errorBody.error || 'Failed to delete review due to an unknown error.'}`, false);
                }
            } catch (err) {
                // Catch network errors or other unexpected issues during the fetch.
                console.error('Network or unexpected error during deletion:', err);
                displayMessage(`Network Error: ${err.message || 'Could not connect to the server.'}`, false);
            }
        });
    }
});