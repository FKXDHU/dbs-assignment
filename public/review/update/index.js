window.addEventListener('DOMContentLoaded', function () {
    // Retrieve the authentication token and the specific review ID from local storage.
    const token = localStorage.getItem('token');
    const reviewId = localStorage.getItem('reviewId');

    // Get a reference to the update review form.
    const form = document.querySelector('form');

    // --- Message Display Setup ---
    // Try to get an existing message div; if it doesn't exist, create and append it.
    let messageDiv = document.getElementById('update-review-message');
    if (!messageDiv) {
        messageDiv = document.createElement('div');
        messageDiv.id = 'update-review-message';
        // Apply basic styling for feedback messages.
        messageDiv.style.marginTop = '10px';
        messageDiv.style.padding = '10px';
        messageDiv.style.border = '1px solid transparent';
        messageDiv.style.borderRadius = '4px';
        messageDiv.style.display = 'none'; // Initially hide the message div.

        // Append the message div right before the form element.
        if (form) { // Ensure form exists before trying to append.
            form.before(messageDiv);
        } else {
            console.error("Form element not found. Message display might not work as expected.");
        }
    }

    /**
     * Displays a styled message to the user within the `messageDiv`.
     * @param {string} message - The text content to display.
     * @param {boolean} isSuccess - If `true`, styles the message for success (green); otherwise, for error (red).
     */
    function displayUpdateMessage(message, isSuccess = false) {
        if (!messageDiv) { // Guard against `messageDiv` being null.
            console.error("Message display element not available for displaying:", message);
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
        messageDiv.style.display = 'block'; // Make the message visible.
    }

    /**
     * Clears any displayed message and hides the `messageDiv`.
     */
    function clearUpdateMessage() {
        if (messageDiv) { // Guard against `messageDiv` being null.
            messageDiv.textContent = '';
            messageDiv.style.display = 'none';
            // Reset styles to default/transparent state.
            messageDiv.style.color = '';
            messageDiv.style.borderColor = '';
            messageDiv.style.backgroundColor = '';
        }
    }

    // --- Initial Data Fetch and Form Population ---
    // Check if a `reviewId` is available to load the review details.
    const submitButton = form ? form.querySelector('button[type="submit"]') : null; // Get submit button reference.

    if (reviewId) {
        // Fetch the specific review data using the `reviewId`.
        fetch(`/reviews/${reviewId}`, {
                headers: {
                    'Authorization': `Bearer ${token}` // Include the authentication token.
                }
            })
            .then(res => {
                // If the response is not OK (e.g., 404, 500), parse the error and throw it.
                if (!res.ok) {
                    return res.json().then(errorBody => {
                        throw new Error(errorBody.error || `Failed to fetch review (Status: ${res.status})`);
                    });
                }
                return res.json(); // Parse the successful response body as JSON.
            })
            .then(data => {
                const review = data.review;
                // Populate the form fields with the fetched review data.
                if (form.rating) form.rating.value = review.rating;
                if (form.reviewText) form.reviewText.value = review.content; // Assuming 'reviewText' corresponds to 'content'
            })
            .catch(err => {
                // Handle errors during fetching the review data.
                console.error('Error loading review data:', err);
                displayUpdateMessage('Failed to load review data: ' + err.message, false);
                // Disable the form submission if data loading failed.
                if (submitButton) submitButton.disabled = true;
            });
    } else {
        // If no `reviewId` is found in local storage, disable the form and inform the user.
        displayUpdateMessage('No Review ID found in your session. Please select a review to update.', false);
        if (submitButton) submitButton.disabled = true;
    }

    // --- Form Submission Handling for Update ---
    // Add an event listener to the form to handle review update upon submission.
    if (form) {
        form.addEventListener('submit', function (e) {
            e.preventDefault(); // Prevent the default form submission (page reload).
            clearUpdateMessage(); // Clear any previous messages.

            // Get the current values from the form fields.
            const rating = form.rating ? form.rating.value : '';
            const content = form.reviewText ? form.reviewText.value.trim() : '';

            // --- Client-side Validation ---
            if (!rating || parseInt(rating) < 1 || parseInt(rating) > 5) {
                displayUpdateMessage('Please select a valid rating (1-5).', false);
                return;
            }
            if (!content) {
                displayUpdateMessage('Please enter your review text.', false);
                return;
            }

            // --- Send Update Request to Backend ---
            fetch(`/reviews/update/${reviewId}`, {
                    method: 'PUT', // Use the PUT method for updating resources.
                    headers: {
                        'Authorization': `Bearer ${token}`, // Include the authentication token.
                        'Content-Type': 'application/json', // Specify JSON content type.
                    },
                    // Send the updated rating and content as a JSON string.
                    body: JSON.stringify({
                        rating: parseInt(rating),
                        content
                    })
                })
                .then(async res => {
                    if (res.ok) { // Check if the response status is 2xx (successful).
                        displayUpdateMessage('Review updated successfully.', true);
                        // Redirect to the reviews list page after a short delay for user feedback.
                        setTimeout(() => {
                            window.location.href = '/review/retrieve/all/';
                        }, 1500); // 1.5-second delay.
                    } else {
                        // If response is not OK, parse the error message from the backend.
                        const errorBody = await res.json();
                        displayUpdateMessage(`Error: ${errorBody.error || 'Failed to update review due to an unknown error.'}`, false);
                    }
                })
                .catch(err => {
                    // Catch network errors or other unexpected issues during the fetch operation.
                    console.error('Network or unexpected error during update:', err);
                    displayUpdateMessage(`Network Error: ${err.message || 'Could not connect to server.'}`, false);
                });
        });
    } else {
        console.error("Update review form not found. Submission will not work.");
        displayUpdateMessage("Update review form is missing. Please ensure HTML structure is correct.", false);
    }
});