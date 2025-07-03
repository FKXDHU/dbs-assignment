// you can modify the code
window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem('token');
    const reviewId = localStorage.getItem('reviewId');
    const form = document.querySelector('form');
    const reviewIdInput = form.querySelector('input[name="reviewId"]');
    const messageDiv = document.getElementById('delete-review-message'); 
    messageDiv.style.display = 'none'; 
    messageDiv.style.marginTop = '10px';
    messageDiv.style.padding = '10px';
    messageDiv.style.border = '1px solid transparent';
    messageDiv.style.borderRadius = '4px';
    function displayDeleteMessage(message, isSuccess = false) {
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
    function clearDeleteMessage() {
        messageDiv.textContent = '';
        messageDiv.style.display = 'none';
    }
    if (reviewId) {
        reviewIdInput.value = reviewId;
        reviewIdInput.readOnly = true; 
        clearDeleteMessage();
    } else {
        displayDeleteMessage('No Review ID found in session. Please select a review to delete.', false);
        form.querySelector('button[type="submit"]').disabled = true;
        reviewIdInput.readOnly = true;
        reviewIdInput.value = 'N/A';
    }
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        clearDeleteMessage();
        if (!confirm('Are you sure you want to delete this review? This action cannot be undone.')) {
            return;
        }
        const idToDelete = localStorage.getItem('reviewId');
        if (!idToDelete) {
            displayDeleteMessage('Cannot delete: Review ID is missing.', false);
            return;
        }
        fetch(`/reviews/delete/${idToDelete}`, {method: 'DELETE',headers: {'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json'}})
        .then(async response => {
            if (response.ok) {
                displayDeleteMessage('Review deleted successfully.', true);
                setTimeout(() => {
                    window.location.href = '/review/retrieve/all/';
                }, 1500);
            } else {
                const errorBody = await response.json();
                displayDeleteMessage(`Error: ${errorBody.error || 'Failed to delete review.'}`, false);
            }
        })
        .catch(err => {
            console.error('Network or unexpected error during deletion:', err);
            displayDeleteMessage(`Network Error: ${err.message}`, false);
        });
    });
});