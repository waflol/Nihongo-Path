"use client";

import {
  createContext,
  useContext,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cx } from "@/lib/cx";

export type FieldSize = "sm" | "md" | "lg";

interface FieldContextValue {
  id: string;
  describedBy?: string;
  invalid: boolean;
  required: boolean;
}

const FieldContext = createContext<FieldContextValue | null>(null);

const SIZE: Record<FieldSize, string> = {
  sm: "px-2.5 py-1.5 text-xs",
  md: "px-3 py-2 text-sm",
  lg: "px-3.5 py-2.5 text-base",
};

/** Base classes shared by Input, Select and Textarea. */
export function inputBaseClass({
  size = "md",
  invalid = false,
  className,
}: {
  size?: FieldSize;
  invalid?: boolean;
  className?: string;
} = {}): string {
  return cx(
    "block w-full rounded-lg border bg-[var(--background)] text-[var(--foreground)]",
    "placeholder:text-[var(--muted-foreground)] transition-colors",
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)]",
    "disabled:cursor-not-allowed disabled:bg-[var(--background-2)] disabled:opacity-70",
    "read-only:bg-[var(--background-1)]",
    invalid ? "border-[var(--destructive)]" : "border-[var(--border)]",
    SIZE[size],
    className,
  );
}

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  size?: FieldSize;
  invalid?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  wrapperClassName?: string;
  ref?: Ref<HTMLInputElement>;
}

/** Standard text input with optional leading/trailing adornments (NP-119). */
export function Input({
  size = "md",
  invalid: invalidProp,
  leading,
  trailing,
  className,
  wrapperClassName,
  id: idProp,
  "aria-describedby": describedByProp,
  required: requiredProp,
  ref,
  ...rest
}: InputProps) {
  const ctx = useContext(FieldContext);
  const id = idProp ?? ctx?.id;
  const invalid = invalidProp ?? ctx?.invalid ?? false;
  const describedBy = describedByProp ?? ctx?.describedBy;
  const required = requiredProp ?? ctx?.required;

  if (leading || trailing) {
    return (
      <div
        className={cx(
          "flex w-full items-center gap-2 rounded-lg border bg-[var(--background)] px-3 transition-colors",
          "focus-within:outline focus-within:outline-2 focus-within:outline-[var(--primary-focus)]",
          rest.disabled && "cursor-not-allowed bg-[var(--background-2)] opacity-70",
          invalid ? "border-[var(--destructive)]" : "border-[var(--border)]",
          wrapperClassName,
        )}
      >
        {leading && <span className="shrink-0 text-[var(--muted-foreground)]">{leading}</span>}
        <input
          ref={ref}
          id={id}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cx(
            "min-w-0 flex-1 bg-transparent text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none disabled:cursor-not-allowed",
            size === "sm" ? "py-1.5 text-xs" : size === "lg" ? "py-2.5 text-base" : "py-2 text-sm",
            className,
          )}
          {...rest}
        />
        {trailing && <span className="shrink-0 text-[var(--muted-foreground)]">{trailing}</span>}
      </div>
    );
  }

  return (
    <input
      ref={ref}
      id={id}
      required={required}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={inputBaseClass({ size, invalid, className })}
      {...rest}
    />
  );
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  size?: FieldSize;
  invalid?: boolean;
  ref?: Ref<HTMLSelectElement>;
}

/** Standard select control (NP-119). */
export function Select({
  size = "md",
  invalid: invalidProp,
  className,
  id: idProp,
  "aria-describedby": describedByProp,
  required: requiredProp,
  ref,
  children,
  ...rest
}: SelectProps) {
  const ctx = useContext(FieldContext);
  return (
    <select
      ref={ref}
      id={idProp ?? ctx?.id}
      required={requiredProp ?? ctx?.required}
      aria-invalid={(invalidProp ?? ctx?.invalid) || undefined}
      aria-describedby={describedByProp ?? ctx?.describedBy}
      className={inputBaseClass({ size, invalid: invalidProp ?? ctx?.invalid, className })}
      {...rest}
    >
      {children}
    </select>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}

/** Standard multiline textarea (NP-119). */
export function Textarea({
  invalid: invalidProp,
  rows = 3,
  className,
  id: idProp,
  "aria-describedby": describedByProp,
  required: requiredProp,
  ref,
  ...rest
}: TextareaProps) {
  const ctx = useContext(FieldContext);
  return (
    <textarea
      ref={ref}
      id={idProp ?? ctx?.id}
      rows={rows}
      required={requiredProp ?? ctx?.required}
      aria-invalid={(invalidProp ?? ctx?.invalid) || undefined}
      aria-describedby={describedByProp ?? ctx?.describedBy}
      className={inputBaseClass({ size: "md", invalid: invalidProp ?? ctx?.invalid, className })}
      {...rest}
    />
  );
}

export interface FieldProps {
  label: ReactNode;
  labelRight?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Form field wrapper: wires label `htmlFor`, `aria-describedby` (hint + error)
 * and `aria-invalid` automatically to any child `Input` / `Select` / `Textarea`.
 */
export function Field({
  label,
  labelRight,
  hint,
  error,
  required = false,
  id: idProp,
  className,
  children,
}: FieldProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cx("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium text-[var(--foreground)]">
          {label}
          {required && (
            <span aria-hidden="true" className="ml-0.5 text-[var(--destructive)]">
              *
            </span>
          )}
        </label>
        {labelRight && <span className="text-xs text-[var(--muted-foreground)]">{labelRight}</span>}
      </div>
      <FieldContext.Provider value={{ id, describedBy, invalid: Boolean(error), required }}>
        {children}
      </FieldContext.Provider>
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[var(--destructive)]">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="text-xs text-[var(--muted-foreground)]">
          {hint}
        </p>
      )}
    </div>
  );
}
