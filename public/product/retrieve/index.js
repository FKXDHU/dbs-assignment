// Ensure the script runs only after the entire HTML document has been loaded and parsed.
// This prevents errors from trying to access DOM elements before they exist.
document.addEventListener('DOMContentLoaded', async function () {

    // --- DOM Element References ---
    // These variables hold references to key HTML elements,
    // ensuring they are accessed only after the DOM is ready.
    const messageDisplay = document.getElementById('message-display');
    const productTbody = document.querySelector("#product-tbody"); // For displaying single product details
    const reviewsContainer = document.querySelector('#reviews-container'); // Container for all product reviews

    // --- UI Utility Functions ---
    // These functions provide standardized ways to interact with the user interface.
    // They are defined within this scope to directly access `messageDisplay`.

    /**
     * Displays a message to the user in a designated UI area.
     * @param {string} message - The text content of the message.
     * @param {boolean} isError - True for an error message (typically styled red), false for a success message (green).
     */
    const showUIMessage = (message, isError) => {
        if (messageDisplay) {
            messageDisplay.textContent = message;
            // Assign CSS classes for styling (e.g., 'error-message', 'success-message')
            messageDisplay.className = isError ? 'error-message' : 'success-message';
            messageDisplay.style.display = 'block'; // Make the message visible
        } else {
            // Fallback: If the message display element isn't found in HTML, use a browser alert.
            console.error("Message display element (ID 'message-display') not found in HTML.");
            alert(message);
        }
    };

    /**
     * Clears any currently displayed UI message and hides the message area.
     */
    const clearUIMessage = () => {
        if (messageDisplay) {
            messageDisplay.textContent = '';
            messageDisplay.className = ''; // Remove any previous styling classes
            messageDisplay.style.display = 'none'; // Hide the message area
        }
    };

    // --- Authentication and Token Utilities ---

    /**
     * Retrieves the authentication token from localStorage.
     * @returns {string|null} The JWT token if found, otherwise null.
     */
    const getToken = () => localStorage.getItem("token");

    /**
     * Decodes the JWT token to extract the current member's ID.
     * This is used for checking ownership of comments/reviews.
     * @returns {number|null} The memberId from the token payload, or null if token is invalid/missing.
     */
    function getCurrentMemberIdFromToken() {
        const token = getToken();
        if (token) {
            try {
                // JWTs are base64-encoded strings separated by dots. The payload is the second part.
                const payload = JSON.parse(atob(token.split('.')[1]));
                return payload.memberId;
            } catch (e) {
                console.error("Error decoding JWT:", e);
                return null;
            }
        }
        return null;
    }

    // --- API Interaction Functions ---
    // These functions handle fetching and sending data to the backend API.
    // They take `showUIMessage` as a parameter to report success/failure.

    /**
     * Fetches details for a specific product from the backend.
     * @param {number} productId - The unique identifier of the product.
     * @param {function} showUIMessage - The function to display UI messages to the user.
     * @returns {Promise<Object>} A promise that resolves with the product data.
     * @throws {Error} If the API call fails or returns an error.
     */
    async function fetchProduct(productId, showUIMessage) {
        try {
            const response = await fetch(`/products/${productId}`, {
                headers: { Authorization: `Bearer ${getToken()}` } // Include auth token
            });
            const body = await response.json(); // Parse response body as JSON

            // Check if the HTTP response was successful and if the body indicates an error
            if (!response.ok || body.error) {
                throw new Error(body.error || `Failed to fetch product (Status: ${response.status}).`);
            }
            return body.product; // Return the product data
        } catch (error) {
            console.error("Error fetching product:", error);
            showUIMessage(`Error loading product: ${error.message}`, true); // Display error to user
            throw error; // Re-throw to propagate error for the main loading logic
        }
    }

    /**
     * Fetches all comments associated with a specific review.
     * @param {number} reviewId - The unique identifier of the review.
     * @returns {Promise<Array>} A promise that resolves with an array of comment objects.
     * @throws {Error} If the API call fails or returns an error.
     */
    async function fetchCommentsForReview(reviewId) {
        try {
            const response = await fetch(`/comments/review/${reviewId}`, {
                headers: { Authorization: `Bearer ${getToken()}` }
            });
            const body = await response.json();

            if (!response.ok || body.error) {
                throw new Error(body.error || `Failed to fetch comments (Status: ${response.status}).`);
            }
            return body.comments; // Return the array of comments
        } catch (error) {
            console.error(`Error fetching comments for review ${reviewId}:`, error);
            // Note: This error is typically handled by the calling function (e.g., fetchProductReviews)
            // which decides whether to display a UI message for overall review loading.
            throw error;
        }
    }

    /**
     * Checks if the currently authenticated user is the creator of a given review.
     * This is used to determine if a comment form should be shown (if not creator)
     * @param {number} reviewId - The unique identifier of the review.
     * @returns {Promise<boolean>} A promise that resolves to true if the user is the creator, false otherwise.
     * @throws {Error} If the API call fails or returns an error.
     */
    async function checkIfReviewCreator(reviewId) {
        try {
            const response = await fetch(`/comments/check-creator/${reviewId}`, {
                headers: { Authorization: `Bearer ${getToken()}` }
            });
            const body = await response.json();

            if (!response.ok || body.error) {
                throw new Error(body.error || `Failed to check creator status (Status: ${response.status}).`);
            }
            return body.isCreator; // Return the boolean result
        } catch (error) {
            console.error(`Error checking review creator status for review ${reviewId}:`, error);
            // This error is typically handled by fetchProductReviews.
            throw error;
        }
    }

    /**
     * Sends a new comment or reply to the backend.
     * @param {number} reviewId - The ID of the review the comment belongs to.
     * @param {string} content - The text content of the comment/reply.
     * @param {number|null} parentId - The ID of the parent comment if it's a reply, otherwise null for a top-level comment.
     * @param {function} showUIMessage - The function to display UI messages.
     * @returns {Promise<Object>} A promise that resolves with the newly created comment object.
     * @throws {Error} If the API call fails or returns an error.
     */
    async function postComment(reviewId, content, parentId = null, showUIMessage) {
        try {
            const response = await fetch(`/comments/${reviewId}`, {
                method: 'POST', // Use POST method for creation
                headers: {
                    'Content-Type': 'application/json', // Specify JSON content type
                    'Authorization': `Bearer ${getToken()}` // Include auth token
                },
                body: JSON.stringify({ content, parentId }) // Send data as JSON string
            });
            const body = await response.json();

            if (!response.ok || body.error) {
                throw new Error(body.error || `Failed to post comment (Status: ${response.status}).`);
            }
            showUIMessage('Comment posted successfully!', false); // Show success message
            return body.comment; // Return the created comment object
        } catch (error) {
            console.error('Error submitting comment:', error);
            showUIMessage(`Error submitting comment: ${error.message}`, true); // Show error message
            throw error;
        }
    }

    /**
     * Sends a request to delete a comment from the backend.
     * @param {number} commentId - The ID of the comment to be deleted.
     * @param {function} showUIMessage - The function to display UI messages.
     * @returns {Promise<string>} A promise that resolves with a success message.
     * @throws {Error} If the API call fails or returns an error.
     */
    async function deleteComment(commentId, showUIMessage) {
        // Confirm deletion with the user for safety
        if (!confirm('Are you sure you want to delete this comment?')) {
            // If user cancels, reject the promise with a specific message
            return Promise.reject(new Error('Deletion cancelled by user.'));
        }
        try {
            const response = await fetch(`/comments/${commentId}`, {
                method: 'DELETE', // Use DELETE method
                headers: { Authorization: `Bearer ${getToken()}` }
            });
            const body = await response.json();

            if (!response.ok || body.error) {
                throw new Error(body.error || `Failed to delete comment (Status: ${response.status}).`);
            }
            showUIMessage(body.message || 'Comment deleted successfully.', false); // Show success message
            return body.message; // Return success message from backend
        } catch (error) {
            console.error('Error deleting comment:', error);
            showUIMessage(`Error deleting comment: ${error.message}`, true); // Show error message
            throw error;
        }
    }

    // --- DOM Manipulation and Rendering Functions ---
    // These functions build and update the HTML structure on the page.

    /**
     * Renders product details into the designated product table body.
     * @param {Object} product - The product data object to display.
     * @param {HTMLElement} productTbodyElement - The `<tbody>` HTML element where product details will be inserted.
     */
    function renderProductDetails(product, productTbodyElement) {
        if (!productTbodyElement) {
            console.error("Product tbody element not found for rendering product details.");
            return;
        }

        productTbodyElement.innerHTML = ''; // Clear any existing content in the tbody

        const row = document.createElement("tr"); // Create a new table row
        row.classList.add("product"); // Add a class for styling

        // Helper function to create and append table data cells efficiently
        const appendCell = (parentRow, content, isHtml = false) => {
            const cell = document.createElement("td");
            if (isHtml) {
                cell.innerHTML = content; // Set innerHTML if content contains HTML (e.g., for images)
            } else {
                cell.textContent = content; // Set textContent for plain text
            }
            parentRow.appendChild(cell);
        };

        // Populate table cells with product data
        appendCell(row, product.name);
        appendCell(row, product.description);
        appendCell(row, product.unitPrice);
        appendCell(row, product.country);
        appendCell(row, product.productType);
        // Special handling for image URL: create an <img> tag
        appendCell(row, `<img src="${product.imageUrl}" alt="Product Image" style="max-width: 100px; max-height: 100px;">`, true);
        appendCell(row, new Date(product.manufacturedOn).toLocaleString()); // Format date for display

        productTbodyElement.appendChild(row); // Append the completed row to the tbody
    }

    /**
     * Recursively appends comments to their respective containers, handling nested replies.
     * @param {Array} allComments - An array of all comments fetched for a review.
     * @param {number|null} parentId - The ID of the parent comment. `null` for top-level comments.
     * @param {HTMLElement} containerElement - The DOM element where the current level of comments should be appended.
     * @param {number} reviewCreatorId - The ID of the member who created the main review (for context, if needed).
     * @param {number} currentUserId - The ID of the currently logged-in user (for showing delete buttons).
     */
    function appendComments(allComments, parentId, containerElement, reviewCreatorId, currentUserId) {
        // Filter `allComments` to find only the direct children of the current `parentId`.
        const childComments = allComments.filter(comment => comment.parentId === parentId);

        childComments.forEach(comment => {
            const commentDiv = document.createElement('div');
            commentDiv.classList.add('comment-item'); // Add base class for comment styling

            // Apply specific styling for nested comments (replies)
            if (parentId !== null) {
                commentDiv.style.marginLeft = '20px';
                commentDiv.style.borderLeft = '1px solid #ccc';
                commentDiv.style.paddingLeft = '10px';
            }

            const formattedDate = new Date(comment.createdAt).toLocaleString(); // Format comment creation date

            // Construct the inner HTML for a comment item
            commentDiv.innerHTML = `
                <p><strong>${comment.memberUsername}</strong> <small>(${formattedDate})</small></p>
                <p>${comment.content}</p>
                <button class="reply-button" data-comment-id="${comment.id}" data-review-id="${comment.reviewId}">Reply</button>
                ${comment.memberId === currentUserId ? `<button class="delete-comment-button" data-comment-id="${comment.id}">Delete</button>` : ''}
                <div class="reply-form-container" id="reply-form-${comment.id}" style="display:none;"></div>
            `;
            containerElement.appendChild(commentDiv); // Append the comment item to its container

            const childrenContainer = document.createElement('div');
            childrenContainer.classList.add('nested-comments'); // Container for nested replies
            commentDiv.appendChild(childrenContainer);

            // Recursively call `appendComments` to render any replies to the current comment
            appendComments(allComments, comment.id, childrenContainer, reviewCreatorId, currentUserId);
        });
    }

    /**
     * Fetches product reviews from the backend and dynamically displays them,
     * along with their comments and interactive forms (comment/reply/delete).
     * @param {number} productId - The ID of the product for which to fetch reviews.
     * @param {HTMLElement} reviewsContainerElement - The HTML element where all reviews will be rendered.
     * @param {function} showUIMessage - The function to display UI messages.
     */
    async function fetchProductReviews(productId, reviewsContainerElement, showUIMessage) {
        if (!reviewsContainerElement) {
            console.error("Reviews container element not found for rendering reviews.");
            showUIMessage("Reviews section is missing. Please ensure HTML is correct.", true);
            return;
        }

        reviewsContainerElement.innerHTML = '<div>Loading reviews...</div>'; // Display loading indicator
        const currentUserId = getCurrentMemberIdFromToken(); // Get current user's ID for permission checks

        try {
            const response = await fetch(`/reviews?productId=${productId}`, {
                headers: { Authorization: `Bearer ${getToken()}` }
            });
            const body = await response.json();

            if (!response.ok || body.error) {
                throw new Error(body.error || `Failed to fetch reviews (Status: ${response.status}).`);
            }

            const reviews = body.reviews; // Array of review objects
            reviewsContainerElement.innerHTML = ''; // Clear loading indicator

            if (reviews.length === 0) {
                // If no reviews, display a friendly message
                reviewsContainerElement.innerHTML = '<p>No reviews yet. Be the first to leave one!</p>';
            } else {
                // Iterate through each review and render it
                for (const review of reviews) {
                    const reviewDiv = document.createElement('div');
                    reviewDiv.classList.add('review-row'); // Add class for review styling
                    reviewDiv.setAttribute('data-review-id', review.id); // Store review ID on the element
                    reviewDiv.setAttribute('data-review-creator-id', review.memberId); // Store creator ID

                    const ratingStars = '⭐'.repeat(review.rating); // Visual stars for rating
                    // Determine which date to display (updatedAt if available, else createdAt)
                    const displayDate = review.updatedAt || review.createdAt;
                    const formattedDisplayDate = displayDate ? new Date(displayDate).toLocaleString() : "Date Not Available";

                    reviewDiv.innerHTML = `
                        <h3>Member Username: ${review.username}</h3>
                        <p>Rating: ${ratingStars}</p>
                        <p>Review Text: ${review.content}</p>
                        <p>Last Updated: ${formattedDisplayDate}</p>
                        <div class="comments-section">
                            <h4>Comments:</h4>
                            <div class="comments-list" id="comments-list-${review.id}"></div>
                            <div class="comment-form-container" id="review-comment-form-${review.id}"></div>
                        </div>
                        <hr>
                    `;
                    reviewsContainerElement.appendChild(reviewDiv); // Append the review to the container

                    // --- Handle Comments for this Review ---
                    const comments = await fetchCommentsForReview(review.id); // Fetch comments for current review
                    const commentsListDiv = document.getElementById(`comments-list-${review.id}`);
                    if (commentsListDiv) {
                        // Recursively append comments, starting with top-level (parentId: null)
                        appendComments(comments, null, commentsListDiv, review.memberId, currentUserId);
                    } else {
                        console.warn(`Comments list div not found for review ID: ${review.id}`);
                    }

                    // --- Handle Top-Level Comment Form ---
                    const reviewCommentFormContainer = document.getElementById(`review-comment-form-${review.id}`);
                    const isCreator = await checkIfReviewCreator(review.id); // Check if current user made this review

                    // Only show the top-level comment form if the current user is NOT the review creator
                    // (Assumption: Review creator cannot comment on their own review, but others can)
                    if (!isCreator && reviewCommentFormContainer) {
                        const commentForm = document.createElement('div');
                        commentForm.innerHTML = `
                            <textarea class="comment-input" placeholder="Add a comment..."></textarea>
                            <button class="submit-comment-button" data-review-id="${review.id}">Add Comment</button>
                        `;
                        reviewCommentFormContainer.appendChild(commentForm);
                    }
                }
                // After all reviews and their dynamic content are rendered, attach event listeners.
                // Event delegation is used for efficiency.
                attachCommentEventListeners(productId, currentUserId, showUIMessage, reviewsContainerElement);
            }
        } catch (error) {
            console.error("Error in fetchProductReviews:", error);
            showUIMessage(`Error loading reviews or comments: ${error.message}`, true);
            reviewsContainerElement.innerHTML = '<p>Error loading reviews. Please try again.</p>'; // Display error in review section
        }
    }

    /**
     * Attaches event listeners for comment-related buttons (reply, delete, submit)
     * using event delegation on the main reviews container. This is highly efficient
     * as it avoids attaching many individual listeners to dynamically added elements.
     * @param {number} productId - The current product ID, needed to re-fetch reviews after actions.
     * @param {number} currentUserId - The ID of the current logged-in user.
     * @param {function} showUIMessage - The function to display UI messages.
     * @param {HTMLElement} reviewsContainerElement - The main container for all reviews, acting as the event delegate.
     */
    function attachCommentEventListeners(productId, currentUserId, showUIMessage, reviewsContainerElement) {
        // Remove any previous event listener to prevent duplicate handlers if this function is called multiple times.
        reviewsContainerElement.removeEventListener('click', handleCommentButtonClick);
        // Add a single click listener to the main reviews container.
        reviewsContainerElement.addEventListener('click', handleCommentButtonClick);

        // This function will be called whenever a click occurs within `reviewsContainerElement`.
        // It then checks `event.target` to see which specific button was clicked.
        async function handleCommentButtonClick(event) {
            const target = event.target; // The actual HTML element that was clicked

            // --- Handle "Add Comment" button click (for top-level comments on a review) ---
            if (target.classList.contains('submit-comment-button')) {
                const reviewId = target.dataset.reviewId; // Get review ID from button's data attribute
                const commentInput = target.previousElementSibling; // The textarea element for the comment
                const content = commentInput.value.trim(); // Get and trim the comment content

                if (!content) {
                    showUIMessage('Comment cannot be empty.', true);
                    return;
                }
                try {
                    await postComment(reviewId, content, null, showUIMessage); // Post the new comment
                    commentInput.value = ''; // Clear the textarea
                    await fetchProductReviews(productId, reviewsContainerElement, showUIMessage); // Re-fetch/re-render all reviews to show new comment
                } catch (error) {
                    // Error is already displayed by `postComment`, so no additional UI message here.
                }
            }

            // --- Handle "Reply" button click (to show/hide reply form) ---
            if (target.classList.contains('reply-button')) {
                const commentId = target.dataset.commentId; // Get ID of the comment being replied to
                const reviewId = target.dataset.reviewId; // Get associated review ID
                const replyFormContainer = document.getElementById(`reply-form-${commentId}`); // Get container for reply form

                if (!replyFormContainer) {
                    console.error("Reply form container not found for comment ID:", commentId);
                    return;
                }

                // Toggle visibility of the reply form
                if (replyFormContainer.style.display === 'block') {
                    replyFormContainer.style.display = 'none';
                    replyFormContainer.innerHTML = ''; // Clear form content when hidden
                } else {
                    replyFormContainer.style.display = 'block';
                    // Populate the reply form container with textarea and buttons
                    replyFormContainer.innerHTML = `
                        <textarea class="reply-input" placeholder="Reply to this comment..."></textarea>
                        <button class="submit-reply-button" data-review-id="${reviewId}" data-parent-id="${commentId}">Submit Reply</button>
                        <button class="cancel-reply-button">Cancel</button>
                    `;
                }
            }

            // --- Handle "Submit Reply" button click (to post a nested comment) ---
            if (target.classList.contains('submit-reply-button')) {
                const replyReviewId = target.dataset.reviewId;
                const replyParentId = target.dataset.parentId;
                const replyInput = target.previousElementSibling; // The textarea for the reply
                const replyContent = replyInput.value.trim();
                const replyFormContainer = target.closest('.reply-form-container'); // Find the parent form container

                if (!replyContent) {
                    showUIMessage('Reply cannot be empty.', true);
                    return;
                }
                try {
                    await postComment(replyReviewId, replyContent, replyParentId, showUIMessage); // Post the reply
                    if (replyFormContainer) {
                        replyFormContainer.style.display = 'none'; // Hide the form on success
                        replyFormContainer.innerHTML = ''; // Clear form content
                    }
                    await fetchProductReviews(productId, reviewsContainerElement, showUIMessage); // Re-fetch/re-render all reviews
                } catch (error) {
                    // Error already displayed by `postComment`.
                }
            }

            // --- Handle "Cancel Reply" button click ---
            if (target.classList.contains('cancel-reply-button')) {
                const replyFormContainer = target.closest('.reply-form-container');
                if (replyFormContainer) {
                    replyFormContainer.style.display = 'none'; // Hide the form
                    replyFormContainer.innerHTML = ''; // Clear form content
                }
            }

            // --- Handle "Delete Comment" button click ---
            if (target.classList.contains('delete-comment-button')) {
                const commentId = target.dataset.commentId;
                try {
                    await deleteComment(commentId, showUIMessage); // Attempt to delete the comment
                    await fetchProductReviews(productId, reviewsContainerElement, showUIMessage); // Re-fetch/re-render all reviews
                } catch (error) {
                    // Error already displayed by `deleteComment`.
                }
            }
        }
    }

    // --- Main Initialization Logic ---
    // This section runs once the DOM is fully loaded.

    // Retrieve the productId from localStorage, which is assumed to be set by a previous page.
    const productId = localStorage.getItem("productId");

    // Critical check: Ensure a productId is available. If not, inform the user and stop.
    if (!productId) {
        console.error('Product ID not found in localStorage. Cannot load product details.');
        showUIMessage('Product ID not found. Please navigate from the product list page.', true);
        return; // Exit the function as we cannot proceed without a product ID.
    }

    try {
        // 1. Fetch product details and render them.
        // Pass the dynamically selected `productTbody` and `showUIMessage` function.
        const product = await fetchProduct(productId, showUIMessage);
        renderProductDetails(product, productTbody);

        // 2. Fetch and render product reviews and their comments.
        // Pass `reviewsContainer` and `showUIMessage`.
        await fetchProductReviews(productId, reviewsContainer, showUIMessage);
    } catch (error) {
        // This catch block will only execute if there's an uncaught error in the main
        // loading sequence of `fetchProduct` or `fetchProductReviews`.
        // Most specific errors are handled within those functions and reported via `showUIMessage`.
        showUIMessage('Failed to load product details or reviews. Please try again later.', true);
    }
});