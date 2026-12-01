import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { cx } from "@/lib/cx";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    "border-transparent bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)]",
  secondary:
    "border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:bg-[var(--layer-hover)]",
  ghost:
    "border-transparent bg-transparent text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)]",
  danger:
    "border-transparent bg-[var(--destructive)] text-[var(--destructive-foreground)] hover:bg-[var(--destructive-hover)]",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "gap-1.5 rounded-lg px-3 py-1.5 text-xs",
  md: "gap-2 rounded-lg px-4 py-2 text-sm",
  lg: "gap-2 rounded-xl px-5 py-2.5 text-base",
};

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pill?: boolean;
  fullWidth?: boolean;
  className?: string;
}

/** Shared class builder so links and buttons share the exact same appearance. */
export function buttonClass({
  variant = "primary",
  size = "md",
  pill = false,
  fullWidth = false,
  className,
}: ButtonStyleOptions = {}): string {
  return cx(
    "inline-flex shrink-0 items-center justify-center border font-semibold transition-colors",
    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-focus)]",
    "disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60",
    VARIANT[variant],
    SIZE[size],
    pill && "rounded-full",
    fullWidth && "w-full",
    className,
  );
}

function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

interface CommonProps extends ButtonStyleOptions {
  loading?: boolean;
  loadingLabel?: string;
  disabled?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  children?: ReactNode;
}

type ButtonAsButton = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof CommonProps> & {
    href?: undefined;
    ref?: Ref<HTMLButtonElement>;
  };

type ButtonAsLink = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof CommonProps | "href"> & {
    href: string;
    ref?: Ref<HTMLAnchorElement>;
  };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

/**
 * Standard button primitive (NP-119). Renders a Next `<Link>` when `href` is
 * given; otherwise a `<button type="button">` by default.
 */
export function Button(props: ButtonProps) {
  const {
    variant = "primary",
    size = "md",
    pill = false,
    fullWidth = false,
    loading = false,
    loadingLabel,
    disabled = false,
    leftIcon,
    rightIcon,
    className,
    children,
    ...rest
  } = props;

  const classes = buttonClass({ variant, size, pill, fullWidth, className });
  const content = (
    <>
      {loading ? <Spinner /> : leftIcon}
      <span>{loading && loadingLabel ? loadingLabel : children}</span>
      {!loading && rightIcon}
    </>
  );

  if (typeof props.href === "string") {
    const { href, ref, ...linkRest } = rest as Omit<ButtonAsLink, keyof CommonProps>;
    if (disabled || loading) {
      return (
        <span aria-disabled="true" aria-busy={loading || undefined} className={classes}>
          {content}
        </span>
      );
    }
    return (
      <Link ref={ref} href={href} className={classes} {...linkRest}>
        {content}
      </Link>
    );
  }

  const { type = "button", ref, ...btnRest } = rest as Omit<ButtonAsButton, keyof CommonProps>;
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes}
      {...btnRest}
    >
      {content}
    </button>
  );
}
