import React, { useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';

export function GlassCard({
  children,
  className = '',
  elevated = false,
  ...props
}) {
  return (
    <div
      className={`${elevated ? 'glass-elevated' : 'glass-card'} rounded-3xl ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function GlassIconPill({
  children,
  className = '',
  active = false,
  tone = 'neutral',
}) {
  const toneClasses = active
    ? 'bg-[#DFF77B]/18 border-[#DFF77B]/45 text-[#DFF77B] shadow-limeglow'
    : {
        neutral: 'text-[#F4F4F5]',
        lime: 'text-[#DFF77B] border-[#DFF77B]/25',
        blue: 'text-[#7CC4E8] border-[#3981A8]/35',
        danger: 'text-[#EF4444] border-[#EF4444]/30',
      }[tone] || 'text-[#F4F4F5]';

  return (
    <span
      className={`glass-icon-pill inline-flex items-center justify-center rounded-2xl shrink-0 transition-[transform,background-color,border-color,color] duration-150 ${toneClasses} ${className}`}
    >
      {children}
    </span>
  );
}

export function GlassButton({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  const variants = {
    primary:
      'bg-[#DFF77B] text-[#09090B] font-semibold hover:bg-[#e7fb95] active:scale-[0.98] shadow-limeglow border border-[#DFF77B]',
    glass:
      'glass-card text-[#F4F4F5] font-medium hover:bg-white/10 active:scale-[0.98]',
    blue:
      'bg-[#3981A8]/25 text-[#A7DAF4] border border-[#3981A8]/45 font-medium hover:bg-[#3981A8]/35 active:scale-[0.98]',
    danger:
      'bg-[#EF4444]/15 text-[#FCA5A5] border border-[#EF4444]/35 font-medium hover:bg-[#EF4444]/25 active:scale-[0.98]',
    ghost:
      'bg-transparent text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.06] active:scale-[0.98]',
  };

  const sizes = {
    sm: 'min-h-[40px] px-3.5 py-2 text-xs rounded-xl gap-1.5',
    md: 'min-h-[44px] px-4 py-2.5 text-sm rounded-2xl gap-2',
    lg: 'min-h-[52px] px-6 py-3.5 text-base rounded-2xl gap-2.5',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center transition-[transform,opacity,background-color,border-color] duration-150 select-none disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant] || variants.glass} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

export function GlassBadge({ children, variant = 'neutral', className = '' }) {
  const styles = {
    neutral: 'bg-white/[0.07] text-[#D4D4D8] border-white/10',
    lime: 'bg-[#DFF77B]/15 text-[#DFF77B] border-[#DFF77B]/35',
    blue: 'bg-[#3981A8]/22 text-[#8ED0F0] border-[#3981A8]/45',
    danger: 'bg-[#EF4444]/15 text-[#FCA5A5] border-[#EF4444]/35',
    amber: 'bg-amber-400/15 text-amber-300 border-amber-400/30',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${styles[variant] || styles.neutral} ${className}`}
    >
      {children}
    </span>
  );
}

export function GlassInput({
  label,
  hint,
  error,
  required,
  className = '',
  inputClassName = '',
  id,
  ...props
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium text-[#A1A1AA] px-0.5"
        >
          {label}
          {required && <span className="text-[#DFF77B] mr-1">*</span>}
        </label>
      )}
      <input
        id={id}
        required={required}
        className={`glass-input w-full min-h-[44px] rounded-2xl px-4 py-2.5 text-sm ${error ? 'border-[#EF4444]/60' : ''} ${inputClassName}`}
        {...props}
      />
      {hint && !error && (
        <p className="text-[11px] text-[#A1A1AA]/80 px-0.5">{hint}</p>
      )}
      {error && <p className="text-xs text-[#FCA5A5] px-0.5">{error}</p>}
    </div>
  );
}

export function GlassTextarea({
  label,
  hint,
  error,
  required,
  className = '',
  textareaClassName = '',
  id,
  rows = 3,
  ...props
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium text-[#A1A1AA] px-0.5"
        >
          {label}
          {required && <span className="text-[#DFF77B] mr-1">*</span>}
        </label>
      )}
      <textarea
        id={id}
        rows={rows}
        required={required}
        className={`glass-input w-full rounded-2xl px-4 py-3 text-sm leading-relaxed resize-y ${error ? 'border-[#EF4444]/60' : ''} ${textareaClassName}`}
        {...props}
      />
      {hint && !error && (
        <p className="text-[11px] text-[#A1A1AA]/80 px-0.5">{hint}</p>
      )}
      {error && <p className="text-xs text-[#FCA5A5] px-0.5">{error}</p>}
    </div>
  );
}

export function GlassModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`animate-fade-in glass-elevated w-full ${maxWidth} max-h-[90dvh] flex flex-col rounded-3xl overflow-hidden`}
      >
        {(title || onClose) && (
          <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-white/[0.08]">
            <div>
              {title && (
                <h3 className="text-base font-bold text-[#F4F4F5]">{title}</h3>
              )}
              {subtitle && (
                <p className="text-xs text-[#A1A1AA] mt-0.5">{subtitle}</p>
              )}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl glass-icon-pill flex items-center justify-center text-zinc-400 hover:text-white transition-colors"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = 'تأكيد',
  cancelText = 'إلغاء',
  variant = 'danger',
  loading = false,
}) {
  return (
    <GlassModal open={open} onClose={onClose} title={title} maxWidth="max-w-sm">
      <p className="text-sm text-[#A1A1AA] leading-relaxed mb-5">
        {description}
      </p>
      <div className="flex items-center gap-2.5 justify-end">
        <GlassButton variant="glass" onClick={onClose} disabled={loading}>
          {cancelText}
        </GlassButton>
        <GlassButton
          variant={variant}
          onClick={onConfirm}
          loading={loading}
        >
          {confirmText}
        </GlassButton>
      </div>
    </GlassModal>
  );
}

export function Skeleton({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-2xl bg-white/[0.06] ${className}`}
    />
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <GlassCard className="p-8 text-center flex flex-col items-center justify-center gap-3">
      {Icon && (
        <GlassIconPill className="w-14 h-14 mb-1" tone="blue">
          <Icon className="w-6 h-6" />
        </GlassIconPill>
      )}
      <h3 className="text-base font-bold text-[#F4F4F5]">{title}</h3>
      {description && (
        <p className="text-sm text-[#A1A1AA] max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </GlassCard>
  );
}
