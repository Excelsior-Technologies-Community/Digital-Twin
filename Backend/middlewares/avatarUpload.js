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

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const detectImageExtension = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg';
  }

  let isPng = true;
  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
    if (buffer[i] !== PNG_SIGNATURE[i]) {
      isPng = false;
      break;
    }
  }
  if (isPng) {
    return '.png';
  }

  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return '.webp';
  }

  return null;
};

const storage = multer.memoryStorage();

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
  upload.single('avatar')(req, res, async (err) => {
    if (err) {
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
    }

    if (!req.file) {
      return next();
    }

    const verifiedExtension = detectImageExtension(req.file.buffer);
    if (!verifiedExtension) {
      const invalidMessage = 'Uploaded file is not a valid JPEG, PNG, or WebP image.';
      return res.status(400).json({
        success: false,
        message: invalidMessage,
        error: invalidMessage,
      });
    }

    try {
      const userKey = req.user?.id ? String(req.user.id) : 'user';
      const uniqueToken =
        typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : crypto.randomBytes(16).toString('hex');
      const filename = `avatar-${userKey}-${uniqueToken}${verifiedExtension}`;
      const filePath = path.join(AVATARS_DIR, filename);

      await fs.promises.mkdir(AVATARS_DIR, { recursive: true });
      await fs.promises.writeFile(filePath, req.file.buffer);

      req.file.filename = filename;
      req.file.path = filePath;
      delete req.file.buffer;

      return next();
    } catch (writeErr) {
      return next(writeErr);
    }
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
