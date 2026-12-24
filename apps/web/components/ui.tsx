import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "quiet" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-brand text-on-brand shadow-[0_1px_0_rgb(255_255_255/0.35)_inset,0_8px_24px_-8px_rgb(255_154_107/0.55)] hover:bg-brand-ink",
  secondary: "bg-surface text-ink ring-1 ring-ink-4 shadow-sm hover:ring-ink/30",
  quiet: "text-ink-2 hover:text-ink hover:bg-ink/5",
  danger: "bg-gap text-on-brand hover:brightness-105",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] rounded-lg",
  md: "h-10 px-4 text-sm rounded-xl",
  lg: "h-12 px-6 text-[15px] rounded-xl",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&>svg]:h-4 [&>svg]:w-4 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    />
  );
}

export function Card({
  children,
  className = "",
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div
      id={id}
      className={`rounded-3xl bg-surface p-5 shadow-[var(--shadow-card)] ring-1 ring-line sm:p-7 ${className}`}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  icon,
  children,
  aside,
}: {
  icon?: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
        {icon && (
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-cream text-ink-2 [&>svg]:h-4 [&>svg]:w-4">
            {icon}
          </span>
        )}
        {children}
      </h3>
      {aside}
    </div>
  );
}

export function Badge({
  tone,
  children,
}: {
  tone: "gap" | "short" | "ok" | "ink" | "brand";
  children: ReactNode;
}) {
  const tones = {
    gap: "bg-gap-soft text-gap",
    short: "bg-short-soft text-short",
    ok: "bg-ok-soft text-ok",
    ink: "bg-cream text-ink-2",
    brand: "bg-brand-soft text-brand-ink",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium [&>svg]:h-3 [&>svg]:w-3 ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function SectionHeading({
  kicker,
  title,
  children,
  center = false,
}: {
  kicker: string;
  title: ReactNode;
  children?: ReactNode;
  center?: boolean;
}) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <p className="text-sm font-medium text-brand">{kicker}</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-[42px] sm:leading-[1.08]">
        {title}
      </h2>
      {children && <p className="mt-4 text-lg text-pretty text-ink-2">{children}</p>}
    </div>
  );
}

export const inputClass =
  "w-full rounded-xl border-0 bg-surface px-3.5 py-2.5 text-sm ring-1 ring-ink-4 placeholder:text-ink-3 focus:ring-2 focus:ring-brand focus:outline-none";
