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
          className="fixed inset-0 z-[100] bg-[#1D2B3A]/65 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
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
            className="max-w-md w-full rounded-2xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] shadow-2xl dark:shadow-[0_24px_54px_-14px_rgba(0,0,0,0.75),inset_0_1px_0_0_rgba(255,255,255,0.06)] max-h-[calc(100dvh-1.5rem)] overflow-y-auto outline-none font-sans"
          >
            <div className="relative px-5 py-4 border-b border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/75 dark:bg-[#0F172A]/60 overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 dark:hidden"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(29, 43, 58, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(29, 43, 58, 0.045) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none hidden dark:block absolute inset-0"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(148, 163, 184, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.06) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              />

              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-widest text-[#B25B3E] dark:text-[#E07A5F]">
                    Profile Identity
                  </span>
                  <h2
                    id="profile-avatar-modal-title"
                    className="font-serif font-bold text-xl sm:text-2xl text-[#1D2B3A] dark:text-[#F8FAFC] mt-0.5"
                  >
                    Profile Picture.
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isBusy}
                  aria-label="Close profile picture dialog"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5C5751] hover:text-[#1D2B3A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] hover:bg-[#EDE8DF] dark:hover:bg-[#334155] transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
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
                    ? 'border-dashed border-[#B25B3E] dark:border-[#E07A5F] bg-[#B25B3E]/5 dark:bg-[#E07A5F]/10'
                    : 'border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/75 dark:bg-[#0F172A]/65'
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
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#B25B3E]/12 dark:bg-[#E07A5F]/15 border border-[#B25B3E]/25 dark:border-[#E07A5F]/25 text-[#B25B3E] dark:text-[#E07A5F] font-mono text-[10px] font-semibold uppercase tracking-widest">
                        Ready to Save
                      </span>
                      <p className="font-mono text-[11px] text-[#1D2B3A] dark:text-[#F8FAFC] truncate max-w-[260px] mx-auto">
                        {selectedFile.name} · {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                  ) : user?.avatarUrl ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#047857]/10 dark:bg-[#10B981]/15 border border-[#047857]/20 dark:border-[#10B981]/25 text-[#047857] dark:text-[#34D399] font-mono text-[10px] font-semibold uppercase tracking-widest">
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-[#047857] dark:bg-[#34D399]"
                      />
                      Active Photo
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] text-[#6E6860] dark:text-[#94A3B8] font-mono text-[10px] font-semibold uppercase tracking-widest">
                      Monogram Default
                    </span>
                  )}

                  <p className="font-mono text-[11px] text-[#6E6860] dark:text-[#94A3B8] pt-1">
                    JPG, PNG, or WebP · Max 2 MB
                  </p>
                  <p className="text-xs text-[#5C5751] dark:text-[#CBD5E1]">
                    Drop an image onto this frame or choose a file below.
                  </p>
                </div>
              </div>

              {validationError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/90 dark:bg-rose-950/35 px-3.5 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-rose-800 dark:text-rose-200"
                >
                  <AlertCircle
                    className="w-4 h-4 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{validationError}</span>
                </div>
              )}
            </div>

            <div className="px-5 py-4 border-t border-[#E5E1D8] dark:border-[#334155] bg-[#F3EFE9]/55 dark:bg-[#0F172A]/50">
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
                    className="min-h-[44px] px-4 rounded-xl border border-[#E5E1D8] dark:border-[#334155] bg-[#FCFAF6] dark:bg-[#1E293B] hover:bg-[#EDE8DF] dark:hover:bg-[#334155]/70 text-sm font-sans font-medium text-[#1D2B3A] dark:text-[#F8FAFC] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B25B3E]"
                  >
                    Discard
                  </button>

                  <button
                    type="button"
                    onClick={handleSavePhoto}
                    disabled={isBusy}
                    className="min-h-[44px] px-4 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF] text-sm font-sans font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.98] cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                  >
                    {isSaving ? (
                      <>
                        <Loader2
                          className="w-4 h-4 animate-spin motion-reduce:animate-none shrink-0"
                          aria-hidden="true"
                        />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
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
                    className="w-full min-h-[44px] px-4 rounded-xl bg-[#B25B3E] hover:bg-[#9E4D32] dark:hover:bg-[#C46546] text-[#FFFFFF] text-sm font-sans font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.98] cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B25B3E]"
                  >
                    {user?.avatarUrl ? (
                      <>
                        <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Change Photo</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Upload Photo</span>
                      </>
                    )}
                  </button>

                  {user?.avatarUrl && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      disabled={isBusy}
                      className="min-h-[44px] px-4 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/80 dark:bg-rose-950/35 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-sm font-sans font-medium text-rose-700 dark:text-rose-300 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                      {isRemoving ? (
                        <>
                          <Loader2
                            className="w-4 h-4 animate-spin motion-reduce:animate-none shrink-0"
                            aria-hidden="true"
                          />
                          <span>Removing...</span>
                        </>
                      ) : (
                        <>
                          <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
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
