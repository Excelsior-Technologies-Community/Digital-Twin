import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X, UploadCloud, Camera, Trash2, AlertCircle, Loader2, Check } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import UserAvatar from './UserAvatar';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
 
const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const extractApiErrorMessage = (error, fallback) => {
  if (!error?.response) {
    return 'Cannot reach the server. Please verify your connection and try again.';
  }
  const backendMsg = error?.response?.data?.message || error?.response?.data?.error;
  if (typeof backendMsg === 'string' && backendMsg.trim()) {
    return backendMsg.trim();
  }
  return fallback;
};

export default function ProfileAvatarModal({ isOpen, onClose }) {
  const shouldReduceMotion = useReducedMotion();
  const { user, uploadAvatar, removeAvatar } = useAuth();
  const { toast } = useToast();

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [validationError, setValidationError] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const modalRef = useRef(null);
  const fileInputRef = useRef(null);
  const previewUrlRef = useRef(null);
  const actionLockRef = useRef(false);
  const isMountedRef = useRef(true);

  const clearStagedSelection = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const handleClose = useCallback(() => {
    if (actionLockRef.current) return;
    clearStagedSelection();
    setValidationError('');
    setIsDragOver(false);
    onClose?.();
  }, [clearStagedSelection, onClose]);

  useFocusTrap(isOpen, modalRef, handleClose);

  const processSelectedFile = (file) => {
    if (!file || actionLockRef.current) return;

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setValidationError('Only JPG, PNG, and WebP images are allowed.');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setValidationError('Profile picture must be 2 MB or smaller.');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }

    const nextPreview = URL.createObjectURL(file);
    previewUrlRef.current = nextPreview;
    setSelectedFile(file);
    setPreviewUrl(nextPreview);
    setValidationError('');
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    processSelectedFile(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (actionLockRef.current) return;
    if (!isDragOver) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (actionLockRef.current) return;
    const file = e.dataTransfer?.files?.[0];
    processSelectedFile(file);
  };

  const handleDiscard = () => {
    if (actionLockRef.current) return;
    clearStagedSelection();
    setValidationError('');
  };

  const handleSavePhoto = async () => {
    if (!selectedFile || actionLockRef.current) return;

    actionLockRef.current = true;
    setIsSaving(true);
    setValidationError('');

    try {
      await uploadAvatar(selectedFile);
      if (!isMountedRef.current) return;

      toast.success('Profile picture updated.');
      clearStagedSelection();
      setIsDragOver(false);
      onClose?.();
    } catch (error) {
      if (isMountedRef.current) {
        const message = extractApiErrorMessage(error, 'Failed to save profile picture.');
        setValidationError(message);
        toast.error(message);
      }
    } finally {
      actionLockRef.current = false;
      if (isMountedRef.current) {
        setIsSaving(false);
      }
    }
  };

  const handleRemovePhoto = async () => {
    if (!user?.avatarUrl || actionLockRef.current) return;

    actionLockRef.current = true;
    setIsRemoving(true);
    setValidationError('');

    try {
      await removeAvatar();
      if (!isMountedRef.current) return;

      clearStagedSelection();
      toast.info('Profile picture removed.');
    } catch (error) {
      if (isMountedRef.current) {
        const message = extractApiErrorMessage(error, 'Failed to remove profile picture.');
        setValidationError(message);
        toast.error(message);
      }
    } finally {
      actionLockRef.current = false;
      if (isMountedRef.current) {
        setIsRemoving(false);
      }
    }
  };

  if (typeof document === 'undefined') {
    return null;
  }

  const isBusy = isSaving || isRemoving;
  const displayedAvatarUrl = previewUrl || user?.avatarUrl;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
          onClick={handleClose}
          className="fixed inset-0 z-[100] bg-[#111322]/60 dark:bg-[#0B0E17]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <motion.div
            ref={modalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-avatar-modal-title"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full rounded-2xl border border-[#E2E5F0] dark:border-[#23293D] bg-white/95 dark:bg-[#131724]/95 backdrop-blur-xl shadow-[0_24px_56px_-16px_rgba(17,19,34,0.22)] dark:shadow-[0_24px_56px_-16px_rgba(0,0,0,0.75)] max-h-[calc(100dvh-1.5rem)] overflow-y-auto outline-none font-sans"
          >
            <div className="relative px-5 py-4 border-b border-[#E2E5F0] dark:border-[#23293D] bg-[#EEF0F8]/70 dark:bg-[#1B2032]/70 overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 dark:hidden"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(17, 19, 34, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(17, 19, 34, 0.04) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none hidden dark:block absolute inset-0"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(244, 246, 251, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(244, 246, 251, 0.045) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              />

              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-[#8C3F24] dark:text-[#F5B69E]">
                    Profile Identity
                  </span>
                  <h2
                    id="profile-avatar-modal-title"
                    className="font-display font-bold text-xl sm:text-2xl text-[#111322] dark:text-[#F4F6FB] tracking-tight mt-0.5"
                  >
                    Profile Picture.
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isBusy}
                  aria-label="Close profile picture dialog"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4E536B] hover:text-[#111322] dark:text-[#A3A9C2] dark:hover:text-[#F4F6FB] hover:bg-[#E5E8F5] dark:hover:bg-[#232940] transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`rounded-2xl border p-5 sm:p-6 flex flex-col items-center text-center transition-colors ${
                  isDragOver
                    ? 'border-dashed border-[#2D295E] dark:border-[#8DB9F0] bg-[#EEF0F8] dark:bg-[#1B2032]'
                    : 'border-[#E2E5F0] dark:border-[#23293D] bg-[#F7F8FC] dark:bg-[#0B0E17]'
                }`}
              >
                <UserAvatar
                  name={user?.name}
                  avatarUrl={displayedAvatarUrl}
                  size="xl"
                  showRing
                />

                <div className="mt-4 space-y-1.5 max-w-full">
                  {previewUrl && selectedFile ? (
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFF1EB] text-[#8C3F24] border border-[#F5B69E] dark:bg-[#F5B69E]/15 dark:text-[#F5B69E] dark:border-[#F5B69E]/30 font-mono text-[10px] font-semibold uppercase tracking-widest">
                        Ready to Save
                      </span>
                      <p className="font-mono text-[11px] text-[#111322] dark:text-[#F4F6FB] truncate max-w-[260px] mx-auto">
                        {selectedFile.name} · {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                  ) : user?.avatarUrl ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30 font-mono text-[10px] font-semibold uppercase tracking-widest">
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-[#059669] dark:bg-[#34D399]"
                      />
                      Active Photo
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] text-[#6E748F] dark:text-[#7A819E] font-mono text-[10px] font-semibold uppercase tracking-widest">
                      Monogram Default
                    </span>
                  )}

                  <p className="font-mono text-[11px] text-[#6E748F] dark:text-[#7A819E] pt-1">
                    JPG, PNG, or WebP · Max 2 MB
                  </p>
                  <p className="font-sans text-xs text-[#4E536B] dark:text-[#A3A9C2]">
                    Drop an image onto this frame or choose a file below.
                  </p>
                </div>
              </div>

              {validationError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
                >
                  <AlertCircle
                    className="w-4 h-4 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{validationError}</span>
                </div>
              )}
            </div>

            <div className="px-5 py-4 border-t border-[#E2E5F0] dark:border-[#23293D] bg-[#F7F8FC] dark:bg-[#0B0E17]/75">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileInputChange}
                className="sr-only"
                aria-label="Choose profile picture file"
              />

              {selectedFile ? (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={handleDiscard}
                    disabled={isBusy}
                    className="min-h-[44px] px-4 rounded-xl border border-[#E2E5F0] dark:border-[#23293D] bg-white dark:bg-[#131724] hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] text-sm font-sans font-medium text-[#111322] dark:text-[#F4F6FB] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0]"
                  >
                    Discard
                  </button>

                  <button
                    type="button"
                    onClick={handleSavePhoto}
                    disabled={isBusy}
                    className="min-h-[44px] px-4 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-sm font-sans font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.98] cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
                  >
                    {isSaving ? (
                      <>
                        <Loader2
                          className="w-4 h-4 animate-spin motion-reduce:animate-none shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>Save Photo</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className={user?.avatarUrl ? 'grid grid-cols-2 gap-3' : 'flex'}>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isBusy}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-[#2D295E] hover:bg-[#201C47] text-white dark:bg-[#8DB9F0] dark:hover:bg-[#A3C7F4] dark:text-[#0B0E17] text-sm font-sans font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.98] cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724]"
                  >
                    {user?.avatarUrl ? (
                      <>
                        <Camera className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>Change Photo</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>Upload Photo</span>
                      </>
                    )}
                  </button>

                  {user?.avatarUrl && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      disabled={isBusy}
                      className="min-h-[44px] px-4 rounded-xl border text-sm font-sans font-medium text-rose-700 bg-rose-50 border-rose-200 hover:bg-rose-100/70 dark:text-rose-300 dark:bg-rose-950/40 dark:border-rose-800/60 dark:hover:bg-rose-950/65 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                      {isRemoving ? (
                        <>
                          <Loader2
                            className="w-4 h-4 animate-spin motion-reduce:animate-none shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>Removing...</span>
                        </>
                      ) : (
                        <>
                          <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>Remove Photo</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
