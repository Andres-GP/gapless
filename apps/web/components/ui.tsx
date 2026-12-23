import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "solid" | "ghost" | "alert";

const VARIANTS: Record<Variant, string> = {
  solid: "bg-ink text-paper hover:bg-ink/85",
  ghost: "border border-ink-4 text-ink hover:border-ink hover:bg-paper-2",
  alert: "bg-gap text-paper hover:bg-gap/90",
};

export function Button({
  variant = "solid",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-2xl border border-line bg-paper/70 p-5 shadow-[0_1px_0_rgb(255_255_255/0.6)_inset] backdrop-blur-sm sm:p-6 ${className}`}
    >
      {children}
    </div>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="font-mono text-[11px] tracking-[0.18em] text-ink-3 uppercase">{children}</p>;
}

export function Badge({
  tone,
  children,
}: {
  tone: "gap" | "short" | "ok" | "ink";
  children: ReactNode;
}) {
  const tones = {
    gap: "bg-gap-soft text-gap",
    short: "bg-short-soft text-short",
    ok: "bg-ok/10 text-ok",
    ink: "bg-ink/5 text-ink-2",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
