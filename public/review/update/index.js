
window.addEventListener('DOMContentLoaded', function () {
    const token = localStorage.getItem('token');
    const reviewId = localStorage.getItem('reviewId'); 
    const form = document.querySelector('form');
    let messageDiv = document.getElementById('update-review-message');
    if (!messageDiv) {
        messageDiv = document.createElement('div');
        messageDiv.id = 'update-review-message';
        messageDiv.style.marginTop = '10px';
        messageDiv.style.padding = '10px';
        messageDiv.style.border = '1px solid transparent';
        messageDiv.style.borderRadius = '4px';
        messageDiv.style.display = 'none';
        form.before(messageDiv); 
    }
    function displayUpdateMessage(message, isSuccess = false) {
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
    function clearUpdateMessage() {
        messageDiv.textContent = '';
        messageDiv.style.display = 'none';
    }
    if (reviewId) {
        fetch(`/reviews/${reviewId}`, {headers: {'Authorization': `Bearer ${token}`}})
        .then(res => {
            if (!res.ok) {
                return res.json().then(errorBody => {
                    throw new Error(errorBody.error || 'Failed to fetch review');
                });
            }
            return res.json();
        })
        .then(data => {
            const review = data.review;
            form.rating.value = review.rating;
            form.reviewText.value = review.content; 
        })
        .catch(err => {
            console.error('Error loading review data:', err);
            displayUpdateMessage('Failed to load review data: ' + err.message, false);
            form.querySelector('button[type="submit"]').disabled = true;
        });
    } else {
        displayUpdateMessage('No Review ID found in session. Please select a review to update.', false);
        form.querySelector('button[type="submit"]').disabled = true;
    }
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        clearUpdateMessage();
        const rating = form.rating.value;
        const content = form.reviewText.value.trim();
        if (!rating || parseInt(rating) < 1 || parseInt(rating) > 5) {
            displayUpdateMessage('Please select a valid rating (1-5).', false);
            return;
        }
        if (!content) {
            displayUpdateMessage('Please enter review text.', false);
            return;
        }
        fetch(`/reviews/update/${reviewId}`, { method: 'PUT', headers: {'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json'}, body: JSON.stringify({ rating: parseInt(rating), content })})
        .then(async res => { 
            if (res.ok) {
                displayUpdateMessage('Review updated successfully.', true);
                setTimeout(() => {
                    window.location.href = '/review/retrieve/all/'; 
                }, 1500);
            } else {
                const errorBody = await res.json();
                displayUpdateMessage(`Error: ${errorBody.error || 'Failed to update review'}`, false);
            }
        })
        .catch(err => {
            console.error('Network or unexpected error during update:', err);
            displayUpdateMessage(`Network Error: ${err.message}`, false);
        });
    });
});