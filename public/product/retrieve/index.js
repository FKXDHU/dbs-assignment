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
     * Decodes the JWT token to extract the current member's ID and username.
     * This is used for checking ownership of comments/reviews and displaying username.
     * @returns {Object|null} An object containing memberId and username, or null if token is invalid/missing.
     */
    function getCurrentUserFromToken() {
        const token = getToken();
        if (token) {
            try {
                // JWTs are base64-encoded strings separated by dots. The payload is the second part.
                const payload = JSON.parse(atob(token.split('.')[1]));
                return {
                    memberId: payload.memberId,
                    username: payload.username // Assuming your JWT payload includes a 'username' field
                };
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

            // The backend returns returned_comment_id, not id. Map it for consistency in frontend.
            if (body.comment && body.comment.returned_comment_id) {
                body.comment.id = body.comment.returned_comment_id;
                delete body.comment.returned_comment_id;
            }

            // IMPORTANT: Attach the current user's username to the new comment object
            // This ensures it displays correctly immediately after posting.
            const currentUser = getCurrentUserFromToken();
            if (currentUser) {
                body.comment.memberUsername = currentUser.username;
            } else {
                body.comment.memberUsername = 'Unknown User'; // Fallback if token is invalid
            }

            return body.comment; // Return the created comment object
        } catch (error) {
            console.error('Error submitting comment:', error);
            showUIMessage(`Error submitting comment: ${error.message}`, true); // Show error message
            throw error;
        }
    }

    /**
     * Sends a request to update an existing comment on the backend.
     * @param {number} commentId - The ID of the comment to be updated.
     * @param {string} content - The new text content for the comment.
     * @param {function} showUIMessage - The function to display UI messages.
     * @returns {Promise<Object>} A promise that resolves with the updated comment object.
     * @throws {Error} If the API call fails or returns an error.
     */
    async function updateComment(commentId, content, showUIMessage) {
        try {
            const response = await fetch(`/comments/${commentId}`, {
                method: 'PUT', // Use PUT method for update
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${getToken()}`
                },
                body: JSON.stringify({ content }) // Send new content
            });
            const body = await response.json();

            if (!response.ok || body.error) {
                throw new Error(body.error || `Failed to update comment (Status: ${response.status}).`);
            }
            showUIMessage('Comment updated successfully!', false);
            // The backend returns returned_comment_id, not id. Map it for consistency in frontend.
            if (body.comment && body.comment.returned_comment_id) {
                body.comment.id = body.comment.returned_comment_id;
                delete body.comment.returned_comment_id;
            }

            // Also attach the current user's username to the updated comment object
            const currentUser = getCurrentUserFromToken();
            if (currentUser) {
                body.comment.memberUsername = currentUser.username;
            } else {
                body.comment.memberUsername = 'Unknown User';
            }

            return body.comment; // Return the updated comment object
        } catch (error) {
            console.error('Error updating comment:', error);
            showUIMessage(`Error updating comment: ${error.message}`, true);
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
     * Renders a single comment and appends it to the specified container.
     * This function is used for both initial rendering and dynamically adding new comments/replies.
     * @param {Object} comment - The comment data object to render.
     * @param {HTMLElement} containerElement - The DOM element where the comment should be appended.
     * @param {number} reviewCreatorId - The ID of the member who created the main review (for context, if needed).
     * @param {number} currentUserId - The ID of the currently logged-in user (for showing delete/edit buttons).
     */
    function renderSingleComment(comment, containerElement, reviewCreatorId, currentUserId) {
        const commentDiv = document.createElement('div');
        commentDiv.classList.add('comment-item'); // Add base class for comment styling
        commentDiv.setAttribute('data-comment-id', comment.id); // Store comment ID for easy access

        // Apply specific styling for nested comments (replies)
        if (comment.parentId !== null) { // Use comment.parentId here, not the function parameter
            commentDiv.style.marginLeft = '20px';
            commentDiv.style.borderLeft = '1px solid #ccc';
            commentDiv.style.paddingLeft = '10px';
        }

        const formattedDate = new Date(comment.createdAt).toLocaleString(); // Format comment creation date
        // Check if updatedAt exists and is different from createdAt to show "Edited" tag
        const formattedUpdatedAt = (comment.updatedAt && new Date(comment.updatedAt).getTime() !== new Date(comment.createdAt).getTime())
                                   ? new Date(comment.updatedAt).toLocaleString() : '';

        // Construct the inner HTML for a comment item
        // Ensure comment.memberUsername is used directly
        commentDiv.innerHTML = `
            <p><strong>${comment.memberUsername}</strong> <small>(${formattedDate})${formattedUpdatedAt ? ` (Edited: ${formattedUpdatedAt})` : ''}</small></p>
            <p class="comment-content-text">${comment.content}</p>
            <button class="reply-button" data-comment-id="${comment.id}" data-review-id="${comment.reviewId}">Reply</button>
            ${comment.memberId === currentUserId ? `
                <button class="edit-comment-button" data-comment-id="${comment.id}" data-comment-content="${comment.content}">Edit</button>
                <button class="delete-comment-button" data-comment-id="${comment.id}">Delete</button>
            ` : ''}
            <div class="edit-form-container" id="edit-form-${comment.id}" style="display:none;"></div>
            <div class="reply-form-container" id="reply-form-${comment.id}" style="display:none;"></div>
        `;
        containerElement.appendChild(commentDiv); // Append the comment item to its container

        const childrenContainer = document.createElement('div');
        childrenContainer.classList.add('nested-comments'); // Container for nested replies
        commentDiv.appendChild(childrenContainer);

        // Recursively call `appendComments` to render any replies to the current comment
        // This ensures the full comment tree is built for initial load
        const childComments = allCommentsGlobal.filter(c => c.parentId === comment.id); // Use a global or passed allComments array
        childComments.forEach(childComment => {
            renderSingleComment(childComment, childrenContainer, reviewCreatorId, currentUserId);
        });
    }

    // Global variable to hold all comments for a review, needed for recursive rendering
    let allCommentsGlobal = [];

    /**
     * Refreshes the comments section for a specific review.
     * This function fetches the latest comments for the given review and re-renders only its comment list.
     * @param {number} reviewId - The ID of the review whose comments need to be refreshed.
     * @param {function} showUIMessage - The function to display UI messages.
     * @param {number} currentUserId - The ID of the currently logged-in user.
     */
    async function refreshCommentsForReview(reviewId, showUIMessage, currentUserId) {
        const commentsListDiv = document.getElementById(`comments-list-${reviewId}`);
        if (!commentsListDiv) {
            console.error(`Comments list div not found for review ID: ${reviewId}. Cannot refresh comments.`);
            return;
        }

        // Show a temporary loading indicator inside the specific review's comment section
        commentsListDiv.innerHTML = '<div>Loading comments...</div>';

        try {
            const comments = await fetchCommentsForReview(reviewId); // Fetch latest comments
            allCommentsGlobal = comments; // Update global comments array for recursive rendering
            commentsListDiv.innerHTML = ''; // Clear loading indicator

            // Find the review creator ID from the parent review-row element
            const reviewDiv = commentsListDiv.closest('.review-row');
            const reviewCreatorId = reviewDiv ? parseInt(reviewDiv.dataset.reviewCreatorId) : null;

            if (comments.length === 0) {
                commentsListDiv.innerHTML = '<p>No comments yet.</p>';
            } else {
                // Render top-level comments
                const topLevelComments = comments.filter(comment => comment.parentId === null);
                topLevelComments.forEach(comment => {
                    renderSingleComment(comment, commentsListDiv, reviewCreatorId, currentUserId);
                });
            }
            // Re-attach event listeners for the entire reviews container after refreshing comments
            // This is important because new comment elements might have been added dynamically.
            // The `removeEventListener` at the start of `attachCommentEventListeners` prevents duplicates.
            attachCommentEventListeners(productId, currentUserId, showUIMessage, reviewsContainer);

        } catch (error) {
            console.error(`Error refreshing comments for review ${reviewId}:`, error);
            showUIMessage(`Error refreshing comments: ${error.message}`, true);
            commentsListDiv.innerHTML = '<p>Error loading comments. Please try again.</p>';
        }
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
        const currentUser = getCurrentUserFromToken(); // Get current user's ID and username for permission checks
        const currentUserId = currentUser ? currentUser.memberId : null;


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
                    // Directly call refreshCommentsForReview for initial load of a review's comments
                    // This function will also attach event listeners as it completes.
                    await refreshCommentsForReview(review.id, showUIMessage, currentUserId);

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
                // The `attachCommentEventListeners` is called by `refreshCommentsForReview` after each review's comments are loaded.
                // No need to call it again here for the initial full load.
            }
        } catch (error) {
            console.error("Error in fetchProductReviews:", error);
            showUIMessage(`Error loading reviews or comments: ${error.message}`, true);
            reviewsContainerElement.innerHTML = '<p>Error loading reviews. Please try again.</p>'; // Display error in review section
        }
    }

    /**
     * Attaches event listeners for comment-related buttons (reply, delete, submit, edit)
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
            let relevantReviewId = null;

            // Find the closest review-row ancestor to get the reviewId for any comment action
            const closestReviewRow = target.closest('.review-row');
            if (closestReviewRow) {
                relevantReviewId = parseInt(closestReviewRow.dataset.reviewId);
            }

            // --- Handle "Add Comment" button click (for top-level comments on a review) ---
            if (target.classList.contains('submit-comment-button')) {
                const commentInput = target.previousElementSibling;
                const content = commentInput.value.trim();

                if (!content) {
                    showUIMessage('Comment cannot be empty.', true);
                    return;
                }
                try {
                    const newComment = await postComment(relevantReviewId, content, null, showUIMessage);
                    commentInput.value = '';
                    // Directly add the new comment to the DOM
                    const commentsListDiv = document.getElementById(`comments-list-${relevantReviewId}`);
                    // newComment already has memberUsername attached in postComment
                    renderSingleComment(newComment, commentsListDiv, null, currentUserId);
                } catch (error) {
                    // Error is already displayed by `postComment`.
                }
            }

            // --- Handle "Reply" button click (to show/hide reply form) ---
            if (target.classList.contains('reply-button')) {
                const commentId = target.dataset.commentId;
                const replyFormContainer = document.getElementById(`reply-form-${commentId}`);
                const editFormContainer = document.getElementById(`edit-form-${commentId}`);

                if (!replyFormContainer) {
                    console.error("Reply form container not found for comment ID:", commentId);
                    return;
                }

                if (editFormContainer && editFormContainer.style.display === 'block') {
                    editFormContainer.style.display = 'none';
                    editFormContainer.innerHTML = '';
                }

                if (replyFormContainer.style.display === 'block') {
                    replyFormContainer.style.display = 'none';
                    replyFormContainer.innerHTML = '';
                } else {
                    replyFormContainer.style.display = 'block';
                    replyFormContainer.innerHTML = `
                        <textarea class="reply-input" placeholder="Reply to this comment..."></textarea>
                        <button class="submit-reply-button" data-review-id="${relevantReviewId}" data-parent-id="${commentId}">Submit Reply</button>
                        <button class="cancel-reply-button">Cancel</button>
                    `;
                }
            }

            // --- Handle "Submit Reply" button click (to post a nested comment) ---
            if (target.classList.contains('submit-reply-button')) {
                const replyParentId = target.dataset.parentId;
                const replyInput = target.previousElementSibling;
                const replyContent = replyInput.value.trim();
                const replyFormContainer = target.closest('.reply-form-container');

                if (!replyContent) {
                    showUIMessage('Reply cannot be empty.', true);
                    return;
                }
                try {
                    const newReply = await postComment(relevantReviewId, replyContent, replyParentId, showUIMessage);
                    if (replyFormContainer) {
                        replyFormContainer.style.display = 'none';
                        replyFormContainer.innerHTML = '';
                    }
                    // Directly add the new reply to the DOM
                    const parentCommentDiv = document.querySelector(`.comment-item[data-comment-id="${replyParentId}"]`);
                    if (parentCommentDiv) {
                        const nestedCommentsContainer = parentCommentDiv.querySelector('.nested-comments');
                        if (nestedCommentsContainer) {
                            // newReply already has memberUsername attached in postComment
                            renderSingleComment(newReply, nestedCommentsContainer, null, currentUserId);
                        }
                    }
                } catch (error) {
                    // Error already displayed by `postComment`.
                }
            }

            // --- Handle "Cancel Reply" button click ---
            if (target.classList.contains('cancel-reply-button')) {
                const replyFormContainer = target.closest('.reply-form-container');
                if (replyFormContainer) {
                    replyFormContainer.style.display = 'none';
                    replyFormContainer.innerHTML = '';
                }
            }

            // --- Handle "Edit Comment" button click (to show/hide edit form) ---
            if (target.classList.contains('edit-comment-button')) {
                const commentId = target.dataset.commentId;
                const currentContent = target.dataset.commentContent;
                const editFormContainer = document.getElementById(`edit-form-${commentId}`);
                const replyFormContainer = document.getElementById(`reply-form-${commentId}`);

                if (!editFormContainer) {
                    console.error("Edit form container not found for comment ID:", commentId);
                    return;
                }

                if (replyFormContainer && replyFormContainer.style.display === 'block') {
                    replyFormContainer.style.display = 'none';
                    replyFormContainer.innerHTML = '';
                }

                if (editFormContainer.style.display === 'block') {
                    editFormContainer.style.display = 'none';
                    editFormContainer.innerHTML = '';
                } else {
                    editFormContainer.style.display = 'block';
                    editFormContainer.innerHTML = `
                        <textarea class="edit-input" rows="3">${currentContent}</textarea>
                        <button class="save-edit-button" data-comment-id="${commentId}">Save</button>
                        <button class="cancel-edit-button">Cancel</button>
                    `;
                }
            }

            // --- Handle "Save Edit" button click (to update a comment) ---
            if (target.classList.contains('save-edit-button')) {
                const commentId = target.dataset.commentId;
                const editInput = target.previousElementSibling;
                const newContent = editInput.value.trim();
                const editFormContainer = target.closest('.edit-form-container');

                if (!newContent) {
                    showUIMessage('Comment content cannot be empty.', true);
                    return;
                }
                try {
                    const updatedComment = await updateComment(commentId, newContent, showUIMessage);
                    if (editFormContainer) {
                        editFormContainer.style.display = 'none';
                        editFormContainer.innerHTML = '';
                    }
                    // Directly update the comment in the DOM
                    const commentDivToUpdate = document.querySelector(`.comment-item[data-comment-id="${commentId}"]`);
                    if (commentDivToUpdate) {
                        commentDivToUpdate.querySelector('.comment-content-text').textContent = updatedComment.content;
                        // Update the "Edited" timestamp
                        const smallTag = commentDivToUpdate.querySelector('p small');
                        if (smallTag) {
                            const formattedDate = new Date(updatedComment.createdAt).toLocaleString();
                            const formattedUpdatedAt = (updatedComment.updatedAt && new Date(updatedComment.updatedAt).getTime() !== new Date(updatedComment.createdAt).getTime())
                                                       ? new Date(updatedComment.updatedAt).toLocaleString() : '';
                            smallTag.innerHTML = `(${formattedDate})${formattedUpdatedAt ? ` (Edited: ${formattedUpdatedAt})` : ''}`;
                        }
                        // Update the data-comment-content attribute on the edit button for future edits
                        const editButton = commentDivToUpdate.querySelector('.edit-comment-button');
                        if (editButton) {
                            editButton.dataset.commentContent = updatedComment.content;
                        }
                    }
                } catch (error) {
                    // Error already displayed by `updateComment`.
                }
            }

            // --- Handle "Cancel Edit" button click ---
            if (target.classList.contains('cancel-edit-button')) {
                const editFormContainer = target.closest('.edit-form-container');
                if (editFormContainer) {
                    editFormContainer.style.display = 'none';
                    editFormContainer.innerHTML = '';
                }
            }

            // --- Handle "Delete Comment" button click ---
            if (target.classList.contains('delete-comment-button')) {
                const commentId = target.dataset.commentId;
                try {
                    await deleteComment(commentId, showUIMessage);
                    // Directly remove the comment from the DOM
                    const commentDivToDelete = document.querySelector(`.comment-item[data-comment-id="${commentId}"]`);
                    if (commentDivToDelete) {
                        commentDivToDelete.remove();
                    }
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
        // The `fetchProductReviews` function now internally calls `refreshCommentsForReview`
        // which also attaches the event listeners.
        await fetchProductReviews(productId, reviewsContainer, showUIMessage);
    } catch (error) {
        // This catch block will only execute if there's an uncaught error in the main
        // loading sequence of `fetchProduct` or `fetchProductReviews`.
        // Most specific errors are handled within those functions and reported via `showUIMessage`.
        showUIMessage('Failed to load product details or reviews. Please try again later.', true);
    }
});
