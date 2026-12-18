const express = require('express');
const router = express.Router();
const multer = require('multer');
const {
  createTwinLimiter,
  chatTwinLimiter,
  standardReadLimiter,
  updateTwinLimiter,
} = require('../middlewares/rateLimiters');
const { requireEditToken } = require('../middlewares/authEditToken');
const { requireAuthUser, optionalAuthUser } = require('../middlewares/authUser');
const {
  validateCreateTwin,
  validateChatRequest,
  validateUpdateTwin,
  validateTwinStatus,
  validateSlugParam,
} = require('../middlewares/validateRequest');

const MAX_RESUME_PDF_BYTES = 5 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RESUME_PDF_BYTES,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF documents are permitted.'));
    }
  },
});

const {
  createTwin,
  getTwinBySlug,
  updateTwinBySlug,
  chatWithTwin,
  getTwinAnalytics,
  getMyTwins,
  issueOwnerTwinEditToken,
  updateMyTwinStatus,
  deleteMyTwin,
} = require('../controllers/twinController');

const handleResumeUpload = (req, res, next) => {
  upload.single('resumePdf')(req, res, (err) => {
    if (err) {
      const errorMessage =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'PDF file exceeds the 5 MB limit.'
          : err.message || 'Error processing uploaded file';
      return res.status(400).json({
        success: false,
        message: errorMessage,
        error: errorMessage,
      });
    }
    return next();
  });
};

router.post('/create', createTwinLimiter, optionalAuthUser, handleResumeUpload, validateCreateTwin, createTwin);
router.get('/my-twins', standardReadLimiter, requireAuthUser, getMyTwins);
router.post('/my-twins/:slug/edit-token', updateTwinLimiter, requireAuthUser, validateSlugParam, issueOwnerTwinEditToken);
router.patch('/my-twins/:slug/status', updateTwinLimiter, requireAuthUser, validateSlugParam, validateTwinStatus, updateMyTwinStatus);
router.delete('/my-twins/:slug', updateTwinLimiter, requireAuthUser, validateSlugParam, deleteMyTwin);
router.get('/analytics/:resumeId', standardReadLimiter, optionalAuthUser, validateSlugParam, getTwinAnalytics);
router.get('/:slug', standardReadLimiter, optionalAuthUser, validateSlugParam, getTwinBySlug);
router.patch('/:slug', updateTwinLimiter, validateSlugParam, requireEditToken, validateUpdateTwin, updateTwinBySlug);
router.post('/:slug/chat', chatTwinLimiter, validateSlugParam, validateChatRequest, chatWithTwin);

module.exports = router;
