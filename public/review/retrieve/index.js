function fetchUserReview() {
    const token = localStorage.getItem('token');
    const reviewId = localStorage.getItem('reviewId');
    if (!reviewId) {
        document.querySelector('#review-container').textContent = 'No review selected.';
        return Promise.resolve();
    }
    return fetch(`/reviews/${reviewId}`, {headers: {Authorization: `Bearer ${token}`}})
    .then(response => response.json())
    .then(body => {
        if (body.error) throw new Error(body.error);
        const review = body.review;
        const container = document.querySelector('#review-container');
        let ratingStars = '';
        for (let i = 0; i < review.rating; i++) {
            ratingStars += '⭐';
        }
        container.innerHTML = `
            <h3>Review ID: ${review.id}</h3>
            <p>Product Name: ${review.productName}</p>
            <p>Rating: ${ratingStars}</p>
            <p>Review Text: ${review.reviewText}</p>
            <p>Last Updated: ${review.lastUpdatedDate ? new Date(review.lastUpdatedDate).toLocaleString() : ""}</p>
        `;
    })
    .catch(error => {
        console.error(error);
        document.querySelector('#review-container').textContent = 'Failed to load review data.';
    });
}
document.addEventListener('DOMContentLoaded', () => {
    fetchUserReview();
});