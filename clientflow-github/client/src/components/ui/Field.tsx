import React from 'react';
import { ChevronDown } from 'lucide-react';

export function FieldLabel({
  children,
  required,
  htmlFor,
}: {
  children: React.ReactNode;
  required?: boolean;
  htmlFor?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-[12.5px] font-medium text-sub"
    >
      {children}
      {required && <span className="ml-0.5 text-danger">*</span>}
    </label>
  );
}

const controlBase =
  'rounded-[14px] bg-muted text-[13.5px] text-ink placeholder:text-faint ring-1 ring-inset ring-line transition-colors focus:bg-surface focus:ring-brand-500 focus:outline-none';

function hasExplicitWidth(className: string): boolean {
  return /(^|\s)(sm:|md:|lg:|xl:)?w-/.test(className);
}

export function Input({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  const widthCls = hasExplicitWidth(className) ? '' : 'w-full';
  const heightCls = /(^|\s)h-/.test(className) ? '' : 'h-10';
  return (
    <input
      className={`${heightCls} ${widthCls} px-3.5 ${controlBase} ${className}`}
      {...props}
    />
  );
}

export function Select({
  className = '',
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const widthCls = hasExplicitWidth(className) ? '' : 'w-full';
  const heightCls = /(^|\s)h-/.test(className) ? '' : 'h-10';
  const widthTokens =
    className.match(/(^|\s)(sm:|md:|lg:|xl:)?w-\S+/g)?.join(' ') || '';
  const selectExtra = className.replace(/(^|\s)(sm:|md:|lg:|xl:)?w-\S+/g, '');
  return (
    <div className={`relative inline-flex items-center ${widthCls} ${widthTokens}`}>
      <select
        style={{
          WebkitAppearance: 'none',
          MozAppearance: 'none',
          appearance: 'none',
        }}
        className={`cf-select-clean ${heightCls} ${/\bh-9\b/.test(className) ? 'leading-[36px]' : /\bh-8\b/.test(className) ? 'leading-[32px]' : 'leading-[40px]'} w-full whitespace-nowrap pl-3.5 pr-9 ${controlBase} ${selectExtra}`}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 size-3.5 text-sub" />
    </div>
  );
}

export function Textarea({
  className = '',
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`min-h-[84px] w-full px-3.5 py-2.5 leading-relaxed ${controlBase} ${className}`}
      {...props}
    />
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-[12px] text-danger">{message}</p>;
}
