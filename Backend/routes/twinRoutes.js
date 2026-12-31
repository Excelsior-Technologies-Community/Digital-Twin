const path = require('path');
const express = require('express');
const router = express.Router();
const multer = require('multer');
const {
  MAX_RESUME_BYTES,
  DOCX_MIME,
  BLOCKED_LEGACY_EXTENSIONS,
  ResumeSecurityError,
  logSecurityRejection,
} = require('../utils/resumeSecurity');
const {
  createTwinLimiter,
  chatTwinLimiter,
  chatSlugDailyLimiter,
  standardReadLimiter,
  updateTwinLimiter,
} = require('../middlewares/rateLimiters');
const { requireEditToken } = require('../middlewares/authEditToken');
const { requireAuthUser, requireTwinUploadAuth, optionalAuthUser } = require('../middlewares/authUser');
const {
  validateCreateTwin,
  validateChatRequest,
  validateUpdateTwin,
  validateTwinStatus,
  validateSlugParam,
} = require('../middlewares/validateRequest');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RESUME_BYTES,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(String(file?.originalname || '')).toLowerCase();
    const mime = String(file?.mimetype || '').split(';')[0].trim().toLowerCase();

    if (ext === '.doc') {
      req._rejectedUploadMeta = {
        filename: file?.originalname,
        mime: file?.mimetype,
        size: file?.size ?? null,
      };
      return cb(
        new ResumeSecurityError(
          400,
          'UNSUPPORTED_FORMAT',
          'Legacy .doc files are not supported for security reasons. Please save your resume as .docx or .pdf.'
        )
      );
    }

    if (BLOCKED_LEGACY_EXTENSIONS.has(ext)) {
      req._rejectedUploadMeta = {
        filename: file?.originalname,
        mime: file?.mimetype,
        size: file?.size ?? null,
      };
      return cb(
        new ResumeSecurityError(
          400,
          'UNSUPPORTED_FORMAT',
          'Macro-enabled or legacy Word formats are not allowed. Please upload a standard .pdf or .docx resume.'
        )
      );
    }

    if (ext === '.pdf' || ext === '.docx') {
      return cb(null, true);
    }

    if (!ext && (mime === 'application/pdf' || mime === DOCX_MIME)) {
      return cb(null, true);
    }

    req._rejectedUploadMeta = {
      filename: file?.originalname,
      mime: file?.mimetype,
      size: file?.size ?? null,
    };
    return cb(
      new ResumeSecurityError(
        400,
        'UNSUPPORTED_FORMAT',
        'Unsupported file format. Please upload a standard .pdf or .docx resume.'
      )
    );
  },
});

const {
  createTwin,
  getTwinBySlug,
  updateTwinBySlug,
  chatWithTwin,
  getTwinAnalytics,
  getTwinA2ATasks,
  getTwinVoiceStatus,
  getMyTwins,
  issueOwnerTwinEditToken,
  updateMyTwinStatus,
  deleteMyTwin,
} = require('../controllers/twinController');

const handleResumeUpload = (req, res, next) => {
  upload.single('resumePdf')(req, res, (err) => {
    if (err) {
      const meta = req._rejectedUploadMeta || {};
      if (err.code === 'LIMIT_FILE_SIZE') {
        const errorMessage = 'Resume file exceeds the 5 MB limit.';
        logSecurityRejection({
          code: 'FILE_TOO_LARGE',
          ip: req.ip,
          filename: meta.filename || req.file?.originalname,
          size: meta.size || req.file?.size,
          mime: meta.mime || req.file?.mimetype,
          reason: errorMessage,
        });
        return res.status(413).json({
          success: false,
          code: 'FILE_TOO_LARGE',
          message: errorMessage,
          error: errorMessage,
        });
      }

      if (err instanceof ResumeSecurityError) {
        logSecurityRejection({
          code: err.code,
          ip: req.ip,
          filename: meta.filename,
          size: meta.size,
          mime: meta.mime,
          reason: err.message,
        });
        return res.status(err.statusCode).json({
          success: false,
          code: err.code,
          message: err.message,
          error: err.message,
        });
      }

      const errorMessage = err.message || 'Error processing uploaded file';
      return res.status(400).json({
        success: false,
        code: 'UPLOAD_ERROR',
        message: errorMessage,
        error: errorMessage,
      });
    }
    return next();
  });
};

router.post('/create', createTwinLimiter, requireTwinUploadAuth, handleResumeUpload, validateCreateTwin, createTwin);
router.get('/my-twins', standardReadLimiter, requireAuthUser, getMyTwins);
router.post('/my-twins/:slug/edit-token', updateTwinLimiter, requireAuthUser, validateSlugParam, issueOwnerTwinEditToken);
router.patch('/my-twins/:slug/status', updateTwinLimiter, requireAuthUser, validateSlugParam, validateTwinStatus, updateMyTwinStatus);
router.delete('/my-twins/:slug', updateTwinLimiter, requireAuthUser, validateSlugParam, deleteMyTwin);
router.get('/analytics/:resumeId', standardReadLimiter, optionalAuthUser, validateSlugParam, getTwinAnalytics);
router.get('/:slug/a2a-tasks', standardReadLimiter, optionalAuthUser, validateSlugParam, getTwinA2ATasks);
router.get('/:slug/voice-status', standardReadLimiter, validateSlugParam, getTwinVoiceStatus);
router.get('/:slug', standardReadLimiter, optionalAuthUser, validateSlugParam, getTwinBySlug);
router.patch('/:slug', updateTwinLimiter, validateSlugParam, requireEditToken, validateUpdateTwin, updateTwinBySlug);
router.post('/:slug/chat', chatTwinLimiter, validateSlugParam, chatSlugDailyLimiter, validateChatRequest, chatWithTwin);

module.exports = router;
