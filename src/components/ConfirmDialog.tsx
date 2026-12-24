import { AnimatePresence, motion } from 'framer-motion';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center px-5"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby="confirm-dialog-desc"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={loading ? undefined : onCancel}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-[360px] rounded-3xl app-surface-card p-5"
          >
            <h3 id="confirm-dialog-title" className="text-[16px] font-semibold text-[var(--text-primary)]">
              {title}
            </h3>
            <p id="confirm-dialog-desc" className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed mt-2">
              {description}
            </p>
            <div className="flex items-center gap-2.5 mt-5">
              <button
                type="button"
                disabled={loading}
                onClick={onCancel}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[var(--bg-elevated)] text-[var(--text-primary)] text-sm font-medium border border-[var(--border-subtle)] active:scale-[0.98] transition-transform disabled:opacity-50"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={onConfirm}
                className="flex-1 min-h-[44px] px-4 rounded-xl text-white text-sm font-semibold active:scale-[0.98] transition-transform disabled:opacity-60"
                style={{
                  backgroundColor: destructive ? 'var(--status-danger)' : 'var(--accent-primary)',
                }}
              >
                {loading ? 'Please wait...' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
