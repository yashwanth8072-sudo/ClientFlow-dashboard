import React from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'brand';
type Size = 'sm' | 'md' | 'lg' | 'pill';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const variantClasses: Record<Variant, string> = {
  primary:
    'bg-inverse text-on-inverse hover:opacity-90 active:scale-[0.99]',
  secondary:
    'bg-muted text-ink ring-1 ring-inset ring-line hover:bg-line/70',
  ghost: 'bg-transparent text-sub hover:bg-muted hover:text-ink',
  danger: 'bg-danger/12 text-danger hover:bg-danger/20',
  brand:
    'bg-brand-600 text-white hover:bg-brand-500 active:scale-[0.99]',
};

const sizeClasses: Record<Size, string> = {
  sm: 'h-9 px-3 rounded-[12px] text-[13px]',
  md: 'h-10 px-4 rounded-[14px] text-[13.5px]',
  lg: 'h-11 px-5 rounded-2xl text-[14px]',
  pill: 'h-9 px-4 rounded-full text-[13px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-all disabled:cursor-not-allowed disabled:opacity-55 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...rest}
    >
      {loading && (
        <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}
