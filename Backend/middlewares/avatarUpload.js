const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const AVATARS_DIR = path.join(__dirname, '..', 'uploads', 'avatars');
const AVATAR_URL_PREFIX = '/uploads/avatars/';
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const ALLOWED_IMAGE_MIME_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

fs.mkdirSync(AVATARS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(AVATARS_DIR, { recursive: true });
    cb(null, AVATARS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = ALLOWED_IMAGE_MIME_TYPES[file.mimetype];
    if (!ext) {
      const err = new Error('Only JPG, PNG, and WebP images are allowed.');
      err.statusCode = 400;
      return cb(err);
    }

    const userKey = req.user?.id ? String(req.user.id) : 'user';
    const randomSuffix = crypto.randomBytes(6).toString('hex');
    return cb(null, `avatar-${userKey}-${Date.now()}-${randomSuffix}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_AVATAR_BYTES,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (Object.prototype.hasOwnProperty.call(ALLOWED_IMAGE_MIME_TYPES, file.mimetype)) {
      return cb(null, true);
    }
    const err = new Error('Only JPG, PNG, and WebP images are allowed.');
    err.statusCode = 400;
    return cb(err);
  },
});

const handleAvatarUpload = (req, res, next) => {
  upload.single('avatar')(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'Profile picture must be 2 MB or smaller.',
        error: 'File too large.',
      });
    }

    const errorMessage = err.message || 'Invalid image upload.';
    return res.status(400).json({
      success: false,
      message: errorMessage,
      error: errorMessage,
    });
  });
};

const deleteAvatarFileByUrl = async (avatarUrl) => {
  if (typeof avatarUrl !== 'string') return;
  const trimmed = avatarUrl.trim();
  if (!trimmed.startsWith(AVATAR_URL_PREFIX)) return;

  const relativePart = trimmed.slice(AVATAR_URL_PREFIX.length);
  if (!relativePart || relativePart.includes('/') || relativePart.includes('\\')) {
    return;
  }

  const safeFileName = path.basename(trimmed);
  if (!safeFileName || safeFileName === '.' || safeFileName === '..') {
    return;
  }

  const resolvedDir = path.resolve(AVATARS_DIR);
  const resolvedTarget = path.resolve(resolvedDir, safeFileName);
  if (!resolvedTarget.startsWith(`${resolvedDir}${path.sep}`)) {
    return;
  }

  try {
    await fs.promises.unlink(resolvedTarget);
  } catch (err) {
    if (err?.code !== 'ENOENT') {
      console.error('Avatar file cleanup error:', err.message);
    }
  }
};

module.exports = {
  AVATARS_DIR,
  handleAvatarUpload,
  deleteAvatarFileByUrl,
};
