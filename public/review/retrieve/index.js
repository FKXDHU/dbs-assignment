/**
 * Fetches a single user review by its ID from the backend and renders it on the page.
 */
function fetchUserReview() {
    // Get the authentication token and review ID from localStorage.
    const token = localStorage.getItem('token');
    const reviewId = localStorage.getItem('reviewId');

    // Get the container where the review details will be displayed.
    const reviewContainer = document.querySelector('#review-container');

    // If no review ID is found in localStorage, display a message and exit.
    if (!reviewId) {
        if (reviewContainer) {
            reviewContainer.textContent = 'No review selected for display.';
        } else {
            console.error("Review container (#review-container) not found in the DOM.");
        }
        return Promise.resolve(); // Return a resolved promise to prevent further execution in the chain.
    }

    // --- API Request to Fetch Review ---
    // Make a GET request to your review API endpoint, including the authentication token.
    return fetch(`/reviews/${reviewId}`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        })
        .then(response => {
            // Check if the HTTP response was successful (status code 2xx).
            // If not, parse the error body from the response and throw it.
            if (!response.ok) {
                return response.json().then(errorBody => {
                    throw new Error(errorBody.error || `HTTP error! Status: ${response.status}`);
                });
            }
            return response.json(); // Parse the successful response body as JSON.
        })
        .then(body => {
            // If the parsed body contains an 'error' property, it indicates an application-level error.
            if (body.error) {
                throw new Error(body.error);
            }

            const review = body.review; // Extract the review object from the response.

            // Ensure the review container exists before attempting to update its content.
            if (!reviewContainer) {
                console.error("Review container (#review-container) not found. Cannot display review.");
                // Optionally, display an alert to the user if the container is critical.
                return;
            }

            // Generate star ratings visually.
            let ratingStars = '';
            for (let i = 0; i < review.rating; i++) {
                ratingStars += '⭐';
            }

            // Format the last updated date for display, if available.
            const lastUpdatedDisplay = review.lastUpdatedDate ? new Date(review.lastUpdatedDate).toLocaleString() : "N/A";

            // Populate the review container with the fetched review data.
            reviewContainer.innerHTML = `
                <h3>Review ID: ${review.id}</h3>
                <p><strong>Product Name:</strong> ${review.productName}</p>
                <p><strong>Rating:</strong> ${ratingStars}</p>
                <p><strong>Review Text:</strong> ${review.reviewText}</p>
                <p><strong>Last Updated:</strong> ${lastUpdatedDisplay}</p>
            `;
        })
        .catch(error => {
            // --- Error Handling ---
            // Log the error for debugging purposes.
            console.error("Error loading user review:", error);

            // Display a user-friendly error message on the page.
            if (reviewContainer) {
                reviewContainer.textContent = `Failed to load review data: ${error.message || 'Please try again.'}`;
                reviewContainer.style.color = 'red'; // Basic styling for error message.
            }
        });
}

// --- Initialize on DOMContentLoaded ---
// This ensures that the script runs only after the entire HTML document has been
// fully loaded and parsed, preventing issues with accessing DOM elements.
document.addEventListener('DOMContentLoaded', () => {
    // Call the function to fetch and display the user review.
    fetchUserReview();
});