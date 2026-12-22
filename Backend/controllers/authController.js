const crypto = require('crypto');
const bcryptjs = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const OtpVerification = require('../models/OtpVerification');
const UserLoginLog = require('../models/UserLoginLog');
const Twin = require('../models/Twin');
const {
  signUserAuthToken,
  setAuthCookie,
  clearAuthCookie,
} = require('../utils/userAuthToken');
const { logSecurityEvent } = require('../utils/securityLogger');
const { deleteAvatarFileByUrl } = require('../middlewares/avatarUpload');
const {
  sendSignupOtpEmail,
  sendRegistrationConfirmationEmail,
  sendPasswordResetOtpEmail,
} = require('../utils/mailer');

const BCRYPT_ROUNDS = 10;
const OTP_TTL_MINUTES = Math.max(3, Math.min(30, Number(process.env.OTP_TTL_MINUTES) || 10));
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;
const GOOGLE_AVATAR_HOST_PREFIX = 'https://lh3.googleusercontent.com/';

const generateSixDigitOtp = () => crypto.randomInt(100000, 1000000).toString();

const resolveUserHasPassword = async (user) => {
  if (!user) return false;
  if (user.passwordHash !== undefined) {
    return Boolean(user.passwordHash);
  }
  const passwordRecord = await User.findByPk(user.id, {
    attributes: ['id', 'passwordHash'],
  });
  return Boolean(passwordRecord?.passwordHash);
};

const serializeUser = (user, hasPasswordOverride) => ({
  id: user.id,
  name: user.name,
  phone: user.phone ?? null,
  email: user.email,
  avatarUrl: user.avatarUrl || null,
  authProvider: user.authProvider || 'LOCAL',
  hasPassword:
    typeof hasPasswordOverride === 'boolean'
      ? hasPasswordOverride
      : Boolean(user.passwordHash),
  isVerified: Boolean(user.isVerified),
  verifiedAt: user.verifiedAt || null,
  lastLoginAt: user.lastLoginAt || null,
  loginCount: Number(user.loginCount) || 0,
  createdAt: user.createdAt,
});

const extractClientMeta = (req) => {
  const rawIp = typeof req.ip === 'string' ? req.ip.trim() : '';
  const rawUa = typeof req.get === 'function' ? req.get('user-agent') : '';
  return {
    ipAddress: rawIp ? rawIp.slice(0, 64) : null,
    userAgent: typeof rawUa === 'string' && rawUa.trim() ? rawUa.trim().slice(0, 255) : null,
  };
};

const findLatestUserTwin = (userId) =>
  Twin.findOne({
    where: { userId },
    order: [
      ['updatedAt', 'DESC'],
      ['id', 'DESC'],
    ],
    attributes: ['publicSlug'],
  });

const recordFailedLoginAttempt = async ({ req, user }) => {
  const { ipAddress, userAgent } = extractClientMeta(req);
  await UserLoginLog.create({
    userId: user.id,
    loggedInAt: new Date(),
    ipAddress,
    userAgent,
    status: 'FAILED',
  });
};

const finalizeLoginSession = async ({ req, res, user }) => {
  const { ipAddress, userAgent } = extractClientMeta(req);
  const now = new Date();
  user.lastLoginAt = now;
  user.lastLoginIp = ipAddress;
  user.loginCount = Number(user.loginCount || 0) + 1;
  await user.save();

  await UserLoginLog.create({
    userId: user.id,
    loggedInAt: now,
    ipAddress,
    userAgent,
    status: 'SUCCESS',
  });

  const token = signUserAuthToken(user);
  setAuthCookie(res, token);
  const latestTwin = await findLatestUserTwin(user.id);

  return {
    user: serializeUser(user),
    activeTwinSlug: latestTwin?.publicSlug || null,
  };
};

const resolveSafeGoogleAvatarUrl = (rawPicture) => {
  if (typeof rawPicture !== 'string') {
    return null;
  }
  const trimmed = rawPicture.trim();
  if (!trimmed || trimmed.length > 512) {
    return null;
  }
  let parsedUrl;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    return null;
  }
  if (
    parsedUrl.protocol !== 'https:' ||
    parsedUrl.username ||
    parsedUrl.password ||
    `${parsedUrl.origin}/` !== GOOGLE_AVATAR_HOST_PREFIX
  ) {
    return null;
  }
  const normalized = parsedUrl.toString();
  if (!normalized.startsWith(GOOGLE_AVATAR_HOST_PREFIX) || normalized.length > 512) {
    return null;
  }
  return normalized;
};

const sendJsonError = (res, statusCode, message, error = message, extras = {}) =>
  res.status(statusCode).json({
    success: false,
    message,
    error,
    ...extras,
  });

const handleControllerError = (res, next, err) => {
  if (err && err.statusCode === 429 && err.retryAfterSeconds) {
    res.set('Retry-After', String(err.retryAfterSeconds));
    return sendJsonError(res, 429, err.message, err.message, {
      retryAfterSeconds: err.retryAfterSeconds,
    });
  }

  if (err && typeof err.statusCode === 'number' && err.statusCode >= 400 && err.statusCode < 599) {
    return sendJsonError(res, err.statusCode, err.message, err.message);
  }

  return next(err);
};

const assertOtpCooldown = async ({ email, purpose }) => {
  const latest = await OtpVerification.findOne({
    where: { email, purpose },
    order: [
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
  });

  if (latest && !latest.consumedAt) {
    const elapsedMs = Date.now() - new Date(latest.createdAt).getTime();
    const cooldownMs = OTP_RESEND_COOLDOWN_SECONDS * 1000;
    if (elapsedMs < cooldownMs) {
      const retryAfterSeconds = Math.max(1, Math.ceil((cooldownMs - elapsedMs) / 1000));
      const err = new Error(
        `Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'} before requesting another verification code.`
      );
      err.statusCode = 429;
      err.retryAfterSeconds = retryAfterSeconds;
      throw err;
    }
  }
};

const issueOtp = async ({ email, purpose }) => {
  await assertOtpCooldown({ email, purpose });

  await OtpVerification.update(
    { consumedAt: new Date() },
    { where: { email, purpose, consumedAt: null } }
  );

  const otp = generateSixDigitOtp();
  const otpHash = await bcryptjs.hash(otp, BCRYPT_ROUNDS);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  const otpRecord = await OtpVerification.create({
    email,
    purpose,
    otpHash,
    expiresAt,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
  });

  return { otp, expiresAt, otpRecord };
};

const issueAndSendOtp = async ({ email, purpose, sendEmail }) => {
  const { otp, expiresAt, otpRecord } = await issueOtp({ email, purpose });

  try {
    await sendEmail(otp);
    return { otp, expiresAt, otpRecord };
  } catch (mailErr) {
    otpRecord.consumedAt = new Date();
    await otpRecord.save();
    throw mailErr;
  }
};

const verifyActiveOtp = async ({ email, purpose, otp, missingMessage, expiredMessage }) => {
  const otpRecord = await OtpVerification.findOne({
    where: { email, purpose, consumedAt: null },
    order: [
      ['createdAt', 'DESC'],
      ['id', 'DESC'],
    ],
  });

  if (!otpRecord) {
    return { ok: false, statusCode: 400, message: missingMessage, reason: 'missing_otp' };
  }

  if (new Date() > new Date(otpRecord.expiresAt)) {
    return { ok: false, statusCode: 400, message: expiredMessage, reason: 'expired_otp' };
  }

  if (otpRecord.attempts >= otpRecord.maxAttempts) {
    otpRecord.consumedAt = new Date();
    await otpRecord.save();
    return {
      ok: false,
      statusCode: 429,
      message: 'Too many incorrect OTP attempts. Please request a new verification code.',
      reason: 'max_attempts',
    };
  }

  const isMatch = await bcryptjs.compare(otp, otpRecord.otpHash);
  if (!isMatch) {
    otpRecord.attempts += 1;
    await otpRecord.save();
    const remaining = Math.max(0, otpRecord.maxAttempts - otpRecord.attempts);
    return {
      ok: false,
      statusCode: 400,
      message: `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      reason: 'invalid_otp',
    };
  }

  return { ok: true, otpRecord };
};

const register = async (req, res, next) => {
  try {
    const { name, phone, email, password } = req.body;

    const existingUser = await User.findOne({ where: { email } });
    if (existingUser && existingUser.isVerified === true) {
      return sendJsonError(
        res,
        409,
        'An account with this email already exists. Please sign in instead.',
        'Email already registered.'
      );
    }

    if (existingUser) {
      await assertOtpCooldown({ email, purpose: 'SIGNUP' });
    }

    const passwordHash = await bcryptjs.hash(password, BCRYPT_ROUNDS);
    let user = existingUser;
    let createdNewUser = false;

    if (user) {
      user.name = name;
      user.phone = phone;
      user.passwordHash = passwordHash;
      await user.save();
    } else {
      user = await User.create({
        name,
        phone,
        email,
        passwordHash,
        isVerified: false,
      });
      createdNewUser = true;
    }

    try {
      await issueAndSendOtp({
        email,
        purpose: 'SIGNUP',
        sendEmail: (otp) =>
          sendSignupOtpEmail({
            to: email,
            name,
            otp,
            ttlMinutes: OTP_TTL_MINUTES,
          }),
      });
    } catch (mailErr) {
      if (createdNewUser) {
        await user.destroy();
      }
      throw mailErr;
    }

    return res.status(201).json({
      success: true,
      message:
        'Verification code sent to your email. Please enter the 6-digit OTP to complete registration.',
      data: {
        email,
        otpExpiresInMinutes: OTP_TTL_MINUTES,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      },
    });
  } catch (err) {
    return handleControllerError(res, next, err);
  }
};

const verifySignupOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    const user = await User.findOne({ where: { email } });
    if (!user) {
      logSecurityEvent({
        event: 'otp_verification_failed',
        code: 'OTP_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        reason: 'unknown_account',
      });
      return sendJsonError(res, 404, 'Account not found for this email address.');
    }

    if (user.isVerified === true) {
      return sendJsonError(res, 400, 'This account is already verified. Please sign in.');
    }

    const result = await verifyActiveOtp({
      email,
      purpose: 'SIGNUP',
      otp,
      missingMessage: 'No active verification code found. Please request a new OTP.',
      expiredMessage: 'Verification code has expired. Please request a new OTP.',
    });

    if (!result.ok) {
      logSecurityEvent({
        event: 'otp_verification_failed',
        code: 'OTP_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        userId: user.id,
        reason: result.reason,
      });
      return sendJsonError(res, result.statusCode, result.message);
    }

    result.otpRecord.consumedAt = new Date();
    await result.otpRecord.save();

    user.isVerified = true;
    user.verifiedAt = new Date();
    await user.save();

    let confirmationEmailSent = false;
    try {
      await sendRegistrationConfirmationEmail({ to: user.email, name: user.name });
      confirmationEmailSent = true;
    } catch (mailErr) {
      console.error('Registration confirmation email failed:', mailErr.message);
    }

    return res.status(200).json({
      success: true,
      message: 'Email verified successfully. Your account is confirmed and ready for sign in.',
      data: {
        user: serializeUser(user),
        confirmationEmailSent,
      },
    });
  } catch (err) {
    return handleControllerError(res, next, err);
  }
};

const resendOtp = async (req, res, next) => {
  try {
    const { email, purpose } = req.body;
    const user = await User.findOne({ where: { email } });

    if (purpose === 'SIGNUP') {
      if (!user) {
        return sendJsonError(res, 404, 'Account not found for this email address.');
      }

      if (user.isVerified === true) {
        return sendJsonError(res, 400, 'This account is already verified. Please sign in.');
      }

      await issueAndSendOtp({
        email: user.email,
        purpose: 'SIGNUP',
        sendEmail: (otp) =>
          sendSignupOtpEmail({
            to: user.email,
            name: user.name,
            otp,
            ttlMinutes: OTP_TTL_MINUTES,
          }),
      });

      return res.status(200).json({
        success: true,
        message: 'A new verification code has been sent to your email.',
        data: {
          email: user.email,
          otpExpiresInMinutes: OTP_TTL_MINUTES,
          resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
        },
      });
    }

    const genericMessage = 'If an account exists for this email, a new verification code has been sent.';
    const genericData = {
      email,
      otpExpiresInMinutes: OTP_TTL_MINUTES,
      resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    };

    if (!user || user.isVerified !== true) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
        data: genericData,
      });
    }

    await issueAndSendOtp({
      email: user.email,
      purpose: 'RESET_PASSWORD',
      sendEmail: (otp) =>
        sendPasswordResetOtpEmail({
          to: user.email,
          name: user.name,
          otp,
          ttlMinutes: OTP_TTL_MINUTES,
        }),
    });

    return res.status(200).json({
      success: true,
      message: genericMessage,
      data: genericData,
    });
  } catch (err) {
    return handleControllerError(res, next, err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ where: { email } });

    if (!user) {
      logSecurityEvent({
        event: 'auth_login_failed',
        code: 'LOGIN_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        reason: 'unknown_email',
      });
      return sendJsonError(res, 401, 'Invalid email or password.', 'Invalid credentials.');
    }

    if (!user.passwordHash) {
      await recordFailedLoginAttempt({ req, user });
      logSecurityEvent({
        event: 'auth_login_failed',
        code: 'LOGIN_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        userId: user.id,
        reason: 'password_not_configured',
      });
      return sendJsonError(
        res,
        401,
        'This account uses Google Sign-In. Please continue with Google or use Forgot Password to set a local password.',
        'Password login not configured for this account.'
      );
    }

    const isPasswordValid = await bcryptjs.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      await recordFailedLoginAttempt({ req, user });
      logSecurityEvent({
        event: 'auth_login_failed',
        code: 'LOGIN_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        userId: user.id,
        reason: 'invalid_password',
      });
      return sendJsonError(res, 401, 'Invalid email or password.', 'Invalid credentials.');
    }

    if (user.isVerified !== true) {
      logSecurityEvent({
        event: 'auth_login_failed',
        code: 'LOGIN_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        userId: user.id,
        reason: 'email_unverified',
      });
      return sendJsonError(
        res,
        403,
        'Please verify your email address with the OTP before signing in.',
        'Email not verified.',
        {
          requiresVerification: true,
          email: user.email,
        }
      );
    }

    const sessionData = await finalizeLoginSession({ req, res, user });

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      data: sessionData,
    });
  } catch (err) {
    return handleControllerError(res, next, err);
  }
};

const googleLogin = async (req, res, next) => {
  try {
    const googleClientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
    const googleClientSecret = String(process.env.GOOGLE_CLIENT_SECRET || '').trim();

    if (!googleClientId || !googleClientSecret) {
      return sendJsonError(
        res,
        503,
        'Google Sign-In is currently unavailable. Please sign in with email and password.'
      );
    }

    const oauthClient = new OAuth2Client(googleClientId, googleClientSecret, 'postmessage');

    let tokens;
    try {
      const tokenResponse = await oauthClient.getToken(req.body.code);
      tokens = tokenResponse?.tokens;
    } catch {
      logSecurityEvent({
        event: 'google_auth_failed',
        code: 'GOOGLE_AUTH_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        reason: 'google_token_exchange_failed',
      });
      return sendJsonError(
        res,
        401,
        'Google sign-in verification failed or expired. Please try again.'
      );
    }

    const idToken = tokens?.id_token;
    if (!idToken || typeof idToken !== 'string') {
      logSecurityEvent({
        event: 'google_auth_failed',
        code: 'GOOGLE_AUTH_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        reason: 'google_id_token_missing',
      });
      return sendJsonError(res, 401, 'Invalid Google authorization response. Please try again.');
    }

    let payload;
    try {
      const ticket = await oauthClient.verifyIdToken({
        idToken,
        audience: googleClientId,
      });
      payload = ticket.getPayload();
    } catch {
      logSecurityEvent({
        event: 'google_auth_failed',
        code: 'GOOGLE_AUTH_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        reason: 'google_id_token_invalid',
      });
      return sendJsonError(
        res,
        401,
        'Google sign-in verification failed or expired. Please try again.'
      );
    }

    if (
      !payload ||
      !payload.sub ||
      !payload.email ||
      payload.email_verified !== true ||
      payload.aud !== googleClientId
    ) {
      logSecurityEvent({
        event: 'google_auth_failed',
        code: 'GOOGLE_AUTH_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        reason: 'google_email_unverified',
      });
      return sendJsonError(res, 401, 'Your Google account email must be verified to sign in.');
    }

    const email = String(payload.email).trim().toLowerCase();
    const googleId = String(payload.sub).trim();
    if (!email || !googleId || email.length > 190 || googleId.length > 64) {
      logSecurityEvent({
        event: 'google_auth_failed',
        code: 'GOOGLE_AUTH_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        reason: 'google_profile_invalid',
      });
      return sendJsonError(
        res,
        401,
        'Google account profile details are invalid or unsupported.'
      );
    }

    const googleName = String(payload.name || '').trim().slice(0, 120) || email.split('@')[0];
    const googlePicture = resolveSafeGoogleAvatarUrl(payload.picture);

    let user = await User.findOne({ where: { googleId } });
    if (!user) {
      user = await User.findOne({ where: { email } });
    }

    if (user && user.isVerified === true) {
      if (user.googleId && user.googleId !== googleId) {
        return sendJsonError(res, 409, 'This email is already linked to a different Google account.');
      }

      if (!user.googleId) {
        user.googleId = googleId;
      }

      const currentAvatar = typeof user.avatarUrl === 'string' ? user.avatarUrl.trim() : '';
      if (
        googlePicture &&
        (!currentAvatar || currentAvatar.startsWith(GOOGLE_AVATAR_HOST_PREFIX))
      ) {
        user.avatarUrl = googlePicture;
      }

      if (typeof user.name !== 'string' || !user.name.trim()) {
        user.name = googleName;
      }
    } else if (user) {
      if (user.googleId && user.googleId !== googleId) {
        return sendJsonError(res, 409, 'This email is already linked to a different Google account.');
      }

      user.passwordHash = null;
      await OtpVerification.update(
        { consumedAt: new Date() },
        { where: { email, purpose: 'SIGNUP', consumedAt: null } }
      );

      user.isVerified = true;
      user.verifiedAt = new Date();
      user.googleId = googleId;
      user.authProvider = 'GOOGLE';
      user.name = typeof user.name === 'string' && user.name.trim() ? user.name.trim() : googleName;

      const currentAvatar = typeof user.avatarUrl === 'string' ? user.avatarUrl.trim() : '';
      if (googlePicture && !currentAvatar) {
        user.avatarUrl = googlePicture;
      }
    } else {
      user = await User.create({
        name: googleName,
        email,
        phone: null,
        passwordHash: null,
        googleId,
        authProvider: 'GOOGLE',
        isVerified: true,
        verifiedAt: new Date(),
        avatarUrl: googlePicture,
        loginCount: 0,
      });
    }

    const sessionData = await finalizeLoginSession({ req, res, user });

    return res.status(200).json({
      success: true,
      message: 'Signed in with Google successfully.',
      data: sessionData,
    });
  } catch (err) {
    return handleControllerError(res, next, err);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const genericMessage = 'If a verified account exists for this email, a password reset code has been sent.';
    const genericData = {
      email,
      otpExpiresInMinutes: OTP_TTL_MINUTES,
      resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    };

    const user = await User.findOne({ where: { email } });
    if (!user || user.isVerified !== true) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
        data: genericData,
      });
    }

    await issueAndSendOtp({
      email: user.email,
      purpose: 'RESET_PASSWORD',
      sendEmail: (otp) =>
        sendPasswordResetOtpEmail({
          to: user.email,
          name: user.name,
          otp,
          ttlMinutes: OTP_TTL_MINUTES,
        }),
    });

    return res.status(200).json({
      success: true,
      message: genericMessage,
      data: genericData,
    });
  } catch (err) {
    return handleControllerError(res, next, err);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body;
    const user = await User.findOne({ where: { email } });

    if (!user || user.isVerified !== true) {
      logSecurityEvent({
        event: 'password_reset_otp_failed',
        code: 'OTP_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        reason: 'invalid_or_unverified_account',
      });
      return sendJsonError(
        res,
        400,
        'Invalid or expired reset code.',
        'Invalid or expired reset code.'
      );
    }

    const result = await verifyActiveOtp({
      email: user.email,
      purpose: 'RESET_PASSWORD',
      otp,
      missingMessage: 'Invalid or expired reset code.',
      expiredMessage: 'Reset code has expired. Please request a new code.',
    });

    if (!result.ok) {
      logSecurityEvent({
        event: 'password_reset_otp_failed',
        code: 'OTP_FAILED',
        ip: req.ip,
        method: req.method,
        path: req.originalUrl,
        userId: user.id,
        reason: result.reason,
      });
      return sendJsonError(res, result.statusCode, result.message);
    }

    const newPasswordHash = await bcryptjs.hash(newPassword, BCRYPT_ROUNDS);
    user.passwordHash = newPasswordHash;
    user.tokenVersion = Number(user.tokenVersion || 0) + 1;
    await user.save();

    result.otpRecord.consumedAt = new Date();
    await result.otpRecord.save();
    clearAuthCookie(res);

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully. You can now sign in with your new password.',
    });
  } catch (err) {
    return handleControllerError(res, next, err);
  }
};

const getMe = async (req, res, next) => {
  try {
    const [recentLogins, latestTwin, hasPassword] = await Promise.all([
      UserLoginLog.findAll({
        where: { userId: req.user.id },
        order: [
          ['loggedInAt', 'DESC'],
          ['id', 'DESC'],
        ],
        limit: 5,
        attributes: ['id', 'loggedInAt', 'ipAddress', 'status'],
      }),
      findLatestUserTwin(req.user.id),
      resolveUserHasPassword(req.user),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        user: serializeUser(req.user, hasPassword),
        activeTwinSlug: latestTwin?.publicSlug || null,
        recentLogins,
      },
    });
  } catch (err) {
    return handleControllerError(res, next, err);
  }
};

const uploadAvatar = async (req, res, next) => {
  if (!req.file) {
    return sendJsonError(
      res,
      400,
      'Please select an image file to upload.',
      'Missing avatar file.'
    );
  }

  const nextAvatarUrl = `/uploads/avatars/${req.file.filename}`;
  const previousAvatarUrl = req.user.avatarUrl;

  try {
    req.user.avatarUrl = nextAvatarUrl;
    const [, hasPassword] = await Promise.all([
      req.user.save(),
      resolveUserHasPassword(req.user),
    ]);

    if (previousAvatarUrl && previousAvatarUrl !== nextAvatarUrl) {
      await deleteAvatarFileByUrl(previousAvatarUrl);
    }

    return res.status(200).json({
      success: true,
      message: 'Profile picture updated successfully.',
      data: {
        user: serializeUser(req.user, hasPassword),
      },
    });
  } catch (err) {
    await deleteAvatarFileByUrl(nextAvatarUrl);
    return handleControllerError(res, next, err);
  }
};

const removeAvatar = async (req, res, next) => {
  try {
    const hasPassword = await resolveUserHasPassword(req.user);
    const previousAvatarUrl = req.user.avatarUrl;
    if (!previousAvatarUrl) {
      return res.status(200).json({
        success: true,
        message: 'Profile picture is already removed.',
        data: {
          user: serializeUser(req.user, hasPassword),
        },
      });
    }

    req.user.avatarUrl = null;
    await req.user.save();
    await deleteAvatarFileByUrl(previousAvatarUrl);

    return res.status(200).json({
      success: true,
      message: 'Profile picture removed.',
      data: {
        user: serializeUser(req.user, hasPassword),
      },
    });
  } catch (err) {
    return handleControllerError(res, next, err);
  }
};

const logout = (req, res) => {
  clearAuthCookie(res);
  return res.status(200).json({
    success: true,
    message: 'Signed out successfully.',
  });
};

const logoutAll = async (req, res, next) => {
  try {
    req.user.tokenVersion = Number(req.user.tokenVersion || 0) + 1;
    await req.user.save();
    clearAuthCookie(res);
    return res.status(200).json({
      success: true,
      message: 'Signed out from all devices.',
    });
  } catch (err) {
    return handleControllerError(res, next, err);
  }
};

module.exports = {
  register,
  verifySignupOtp,
  resendOtp,
  login,
  googleLogin,
  forgotPassword,
  resetPassword,
  logout,
  logoutAll,
  getMe,
  uploadAvatar,
  removeAvatar,
};
