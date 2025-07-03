// you can modify the code to suit your needs
function fetchProduct(productId) {
    const token = localStorage.getItem("token");
    return fetch(`/products/${productId}`, {headers: {Authorization: `Bearer ${token}`}})
    .then(function (response) {
        return response.json();
    })
    .then(function (body) {
        if (body.error) throw new Error(body.error);
        const product = body.product;
        const tbody = document.querySelector("#product-tbody");
        if (tbody) tbody.innerHTML = ''; 
        const row = document.createElement("tr");
        row.classList.add("product");
        const nameCell = document.createElement("td");
        const descriptionCell = document.createElement("td");
        const unitPriceCell = document.createElement("td");
        const countryCell = document.createElement("td");
        const productTypeCell = document.createElement("td");
        const imageUrlCell = document.createElement("td");
        const manufacturedOnCell = document.createElement("td");
        nameCell.textContent = product.name;
        descriptionCell.textContent = product.description;
        unitPriceCell.textContent = product.unitPrice;
        countryCell.textContent = product.country;
        productTypeCell.textContent = product.productType;
        imageUrlCell.innerHTML = `<img src="${product.imageUrl}" alt="Product Image" style="max-width: 100px; max-height: 100px;">`;
        manufacturedOnCell.textContent = new Date(product.manufacturedOn).toLocaleString(); 
        row.appendChild(nameCell);
        row.appendChild(descriptionCell);
        row.appendChild(unitPriceCell);
        row.appendChild(countryCell);
        row.appendChild(productTypeCell);
        row.appendChild(imageUrlCell);
        row.appendChild(manufacturedOnCell);
        if (tbody) tbody.appendChild(row);
    })
    .catch(function (error) {
        console.error("Error fetching product:", error);
        alert(`Error fetching product: ${error.message}`);
    });
}

function getCurrentMemberIdFromToken() {
    const token = localStorage.getItem("token");
    if (token) {
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            return payload.memberId;
        } catch (e) {
            console.error("Error decoding JWT:", e);
            return null;
        }
    }
    return null;
}

function fetchCommentsForReview(reviewId) {
    const token = localStorage.getItem("token");
    return fetch(`/comments/review/${reviewId}`, {headers: {Authorization: `Bearer ${token}`}})
    .then(response => response.json())
    .then(body => {
        if (body.error) throw new Error(body.error);
        return body.comments;
    })
    .catch(error => {
        console.error(`Error fetching comments for review ${reviewId}:`, error);
        throw error; 
    });
}

function checkIfReviewCreator(reviewId) {
    const token = localStorage.getItem("token");
    return fetch(`/comments/check-creator/${reviewId}`, {headers: {Authorization: `Bearer ${token}`}})
    .then(response => response.json())
    .then(body => {
        if (body.error) throw new Error(body.error);
        return body.isCreator;
    })
    .catch(error => {
        console.error(`Error checking review creator status for review ${reviewId}:`, error);
        throw error;
    });
}

function appendComments(comments, parentId, container, reviewCreatorId, currentUserId) {
    const childComments = comments.filter(comment => comment.parentId === parentId);
    childComments.forEach(comment => {
        const commentDiv = document.createElement('div');
        commentDiv.classList.add('comment-item');
        if (parentId !== null) { 
            commentDiv.style.marginLeft = '20px';
            commentDiv.style.borderLeft = '1px solid #ccc';
            commentDiv.style.paddingLeft = '10px';
        }
        commentDiv.innerHTML = `
            <p><strong>${comment.memberUsername}</strong> <small>(${new Date(comment.createdAt).toLocaleString()})</small></p>
            <p>${comment.content}</p>
            <button class="reply-button" data-comment-id="${comment.id}" data-review-id="${comment.reviewId}">Reply</button>
            ${comment.memberId === currentUserId ? `<button class="delete-comment-button" data-comment-id="${comment.id}">Delete</button>` : ''}
            <div class="reply-form-container" id="reply-form-${comment.id}" style="display:none;"></div>
        `;
        container.appendChild(commentDiv);
        const childrenContainer = document.createElement('div');
        childrenContainer.classList.add('nested-comments');
        commentDiv.appendChild(childrenContainer);
        appendComments(comments, comment.id, childrenContainer, reviewCreatorId, currentUserId);
    });
}

function postComment(reviewId, content, parentId = null) {
    const token = localStorage.getItem("token");
    return fetch(`/comments/${reviewId}`, {method: 'POST',headers: {'Content-Type': 'application/json', Authorization: `Bearer ${token}`}, body: JSON.stringify({ content, parentId })})
    .then(response => response.json())
    .then(body => {
        if (body.error) throw new Error(body.error);
        return body.comment;
    })
    .catch(error => {
        console.error('Error submitting comment:', error);
        throw error;
    });
}

function deleteComment(commentId) {
    const token = localStorage.getItem("token");
    return fetch(`/comments/${commentId}`, {method: 'DELETE', headers: {Authorization: `Bearer ${token}`}})
    .then(response => response.json())
    .then(body => {
        if (body.error) throw new Error(body.error);
        return body.message;
    })
    .catch(error => {
        console.error('Error deleting comment:', error);
        throw error;
    });
}

function fetchProductReviews(productId) {
    const token = localStorage.getItem("token");
    const currentUserId = getCurrentMemberIdFromToken();
    let url = `/reviews?productId=${productId}`;
    return fetch(url, {headers: {Authorization: `Bearer ${token}`}})
    .then(function (response) {
        return response.json();
    })
    .then(async function (body) {
        if (body.error) throw new Error(body.error);
        const reviews = body.reviews;
        const reviewsContainer = document.querySelector('#reviews-container');
        if (reviewsContainer) reviewsContainer.innerHTML = '';
        for (const review of reviews) {
            const reviewDiv = document.createElement('div');
            reviewDiv.classList.add('review-row');
            reviewDiv.setAttribute('data-review-id', review.id);
            reviewDiv.setAttribute('data-review-creator-id', review.memberId); 
            let ratingStars = '';
            for (let i = 0; i < review.rating; i++) {
                ratingStars += '⭐';
            }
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
            if (reviewsContainer) reviewsContainer.appendChild(reviewDiv);
            const comments = await fetchCommentsForReview(review.id);
            const commentsListDiv = document.getElementById(`comments-list-${review.id}`);
            if (commentsListDiv) {
                appendComments(comments, null, commentsListDiv, review.memberId, currentUserId);
            } else {
                console.error("Comments list div not found for review ID:", review.id); // Debug log
            }
            const reviewCommentFormContainer = document.getElementById(`review-comment-form-${review.id}`);
            const isCreator = await checkIfReviewCreator(review.id);
            if (!isCreator && reviewCommentFormContainer) {
                const commentForm = document.createElement('div');
                commentForm.innerHTML = `
                    <textarea class="comment-input" placeholder="Add a comment..."></textarea>
                    <button class="submit-comment-button" data-review-id="${review.id}">Add Comment</button>
                `;
                reviewCommentFormContainer.appendChild(commentForm);
            }
        }
        attachCommentEventListeners(productId, currentUserId);
    })
    .catch(function (error) {
        console.error("Error in fetchProductReviews:", error); // Specific error log
        alert(`Error fetching reviews or comments: ${error.message}`);
    });
}

function attachCommentEventListeners(productId, currentUserId) {
    document.querySelectorAll('.submit-comment-button').forEach(button => {
        button.onclick = async function() {
            const reviewId = this.dataset.reviewId;
            const commentInput = this.previousElementSibling;
            const content = commentInput.value.trim();
            if (!content) {
                alert('Comment cannot be empty.');
                return;
            }
            try {
                await postComment(reviewId, content);
                commentInput.value = '';
                await fetchProductReviews(productId);
            } catch (error) {
                console.error('Error submitting comment:', error);
                alert(`Error: ${error.message}`);
            }
        };
    });
    document.querySelectorAll('.reply-button').forEach(button => {
        button.onclick = function() {
            const commentId = this.dataset.commentId;
            const reviewId = this.dataset.reviewId;
            const replyFormContainer = document.getElementById(`reply-form-${commentId}`);
            if (replyFormContainer && replyFormContainer.style.display === 'block') {
                replyFormContainer.style.display = 'none';
                replyFormContainer.innerHTML = '';
            } else if (replyFormContainer) {
                replyFormContainer.style.display = 'block';
                replyFormContainer.innerHTML = `
                    <textarea class="reply-input" placeholder="Reply to this comment..."></textarea>
                    <button class="submit-reply-button" data-review-id="${reviewId}" data-parent-id="${commentId}">Submit Reply</button>
                    <button class="cancel-reply-button">Cancel</button>
                `;
                const submitReplyButton = replyFormContainer.querySelector('.submit-reply-button');
                if (submitReplyButton) {
                    submitReplyButton.onclick = async function() {
                        const replyReviewId = this.dataset.reviewId;
                        const replyParentId = this.dataset.parentId;
                        const replyInput = this.previousElementSibling;
                        const replyContent = replyInput.value.trim();
                        if (!replyContent) {
                            alert('Reply cannot be empty.');
                            return;
                        }
                        try {
                            await postComment(replyReviewId, replyContent, replyParentId);
                            replyFormContainer.style.display = 'none';
                            replyFormContainer.innerHTML = '';
                            await fetchProductReviews(productId);
                        } catch (error) {
                            console.error('Error submitting reply:', error);
                            alert(`Error: ${error.message}`);
                        }
                    };
                }
                const cancelReplyButton = replyFormContainer.querySelector('.cancel-reply-button');
                if (cancelReplyButton) {
                    cancelReplyButton.onclick = function() {
                        replyFormContainer.style.display = 'none';
                        replyFormContainer.innerHTML = '';
                    };
                }
            }
        };
    });
    document.querySelectorAll('.delete-comment-button').forEach(button => {
        button.onclick = async function() {
            const commentId = this.dataset.commentId;
            if (confirm('Are you sure you want to delete this comment?')) {
                try {
                    await deleteComment(commentId);
                    await fetchProductReviews(productId);
                } catch (error) {
                    console.error('Error deleting comment:', error);
                    alert(`Error: ${error.message}`);
                }
            }
        };
    });
}

document.addEventListener('DOMContentLoaded', function () {
    const productId = localStorage.getItem("productId");
    if (!productId) {
        console.error('Product ID not found in localStorage. Cannot load product details.');
        alert('Product ID not found. Please navigate from the product list page.');
        return;
    }
    fetchProduct(productId)
        .then(function () {
            return fetchProductReviews(productId);
        })
        .catch(function (error) {
            alert('Failed to load product details or reviews. Please try again.');
        });
});