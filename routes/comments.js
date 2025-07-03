// See https://expressjs.com/en/guide/routing.html for routing

const express = require('express');
const commentsController = require('../controllers/commentsController');
const jwtMiddleware = require('../middleware/jwtMiddleware');

const router = express.Router();

router.use(jwtMiddleware.verifyToken);

router.post('/:reviewId', commentsController.createComment);
router.get('/review/:reviewId', commentsController.getCommentsByReviewId);
router.put('/:id', commentsController.updateComment);
router.delete('/:id', commentsController.deleteComment);
router.get('/check-creator/:reviewId', commentsController.checkReviewCreator);


module.exports = router;
