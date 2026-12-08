import type { PropsWithChildren, ReactNode } from "react";
import { ArrowLeft, X, Lock, Users, Globe2 } from "lucide-react";
import type { Privacy } from "../../domain/types";

export function Card({
  children,
  selected = false,
  className = "",
  onClick,
}: PropsWithChildren<{ selected?: boolean; className?: string; onClick?: () => void }>) {
  const base = `${selected ? "ff-card-selected" : "ff-card"} p-4 sm:p-5 transition-colors ${className}`;
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${base} w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3DBFB0]`}
      >
        {children}
      </button>
    );
  }
  return <section className={base}>{children}</section>;
}

export function PrimaryButton({
  label,
  onClick,
  disabled,
  icon,
  type = "button",
  className = "",
}: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  icon?: ReactNode;
  type?: "button" | "submit";
  className?: string;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`ff-btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-[#132633] shadow-lg shadow-[#2A9D8F]/20 transition hover:brightness-105 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E9C46A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${className}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export function GhostButton({
  label,
  onClick,
  disabled,
  icon,
  type = "button",
  className = "",
}: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  icon?: ReactNode;
  type?: "button" | "submit";
  className?: string;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`ff-btn-ghost inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#E9C46A] transition hover:bg-[#E9C46A]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E9C46A] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${className}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export function Chip({
  label,
  active,
  tone = "default",
  onClick,
}: {
  label: string;
  active?: boolean;
  tone?: "default" | "warning" | "coral";
  onClick?: () => void;
}) {
  const palette = active
    ? "bg-[#2A9D8F] text-[#FDF6E3] border-[#3DBFB0]"
    : tone === "coral"
      ? "bg-[#E76F51]/20 text-[#FFD5C9] border-[#E76F51]/50"
      : tone === "warning"
        ? "bg-[#E9C46A]/15 text-[#E9C46A] border-[#E9C46A]/40"
        : "bg-[#2D4F64]/70 text-[#C8D8E0] border-[#2D4F64] hover:border-[#3DBFB0]/50";

  const cls = `inline-flex items-center min-h-[36px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${palette}`;
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`${cls} cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E9C46A]`}
      >
        {label}
      </button>
    );
  }
  return <span className={cls}>{label}</span>;
}

export function Label({ children }: PropsWithChildren) {
  return (
    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
      {children}
    </span>
  );
}

export function Field({
  id,
  label,
  value,
  onChange,
  multiline,
  placeholder,
  type = "text",
  maxLength,
  readOnly,
  autoComplete,
}: {
  id?: string;
  label: string;
  value: string;
  onChange?: (val: string) => void;
  multiline?: boolean;
  placeholder?: string;
  type?: "text" | "email" | "tel" | "date";
  maxLength?: number;
  readOnly?: boolean;
  autoComplete?: string;
}) {
  const inputId = id ?? `ff-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const cls = `w-full rounded-[14px] bg-[#1A3040] border border-[#2D4F64] px-4 py-3 text-sm text-[#FDF6E3] placeholder:text-[#7AAABB] focus:outline-none focus:border-[#3DBFB0] transition ${
    readOnly ? "opacity-70 cursor-not-allowed" : ""
  }`;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label
          htmlFor={inputId}
          className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#7AAABB]"
        >
          {label}
        </label>
        {maxLength ? (
          <span className="text-[11px] text-[#7AAABB]">
            {value.length}/{maxLength}
          </span>
        ) : null}
      </div>
      {multiline ? (
        <textarea
          id={inputId}
          rows={5}
          value={value}
          maxLength={maxLength}
          readOnly={readOnly}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          className={`${cls} min-h-[124px] resize-y font-story text-base`}
        />
      ) : (
        <input
          id={inputId}
          type={type}
          value={value}
          maxLength={maxLength}
          readOnly={readOnly}
          autoComplete={autoComplete}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          className={cls}
        />
      )}
    </div>
  );
}

export function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-[#FDF6E3]">{label}</div>
        {description ? <p className="text-xs text-[#7AAABB] mt-0.5">{description}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E9C46A] ${
          checked ? "bg-[#2A9D8F]" : "bg-[#2D4F64]"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-[#FDF6E3] shadow transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

export function AvatarOrb({
  name,
  photoUrl,
  size = "md",
  pulsing = false,
}: {
  name: string;
  photoUrl?: string | null;
  size?: "sm" | "md" | "lg";
  pulsing?: boolean;
}) {
  const dims =
    size === "sm"
      ? "h-10 w-10 text-sm"
      : size === "lg"
        ? "h-20 w-20 text-2xl"
        : "h-12 w-12 text-base";

  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        className={`${dims} rounded-full object-cover border-2 border-[#3DBFB0]/60 shrink-0`}
      />
    );
  }

  const initials =
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "FF";

  return (
    <div
      aria-hidden="true"
      className={`${dims} ${
        pulsing ? "animate-orb-pulse" : ""
      } rounded-full shrink-0 flex items-center justify-center font-display font-bold text-[#132633] shadow-lg shadow-[#2A9D8F]/30 border border-[#3DBFB0]/50`}
      style={{
        background: "radial-gradient(circle at 30% 30%, #E9C46A 0%, #3DBFB0 52%, #1E7A6E 100%)",
      }}
    >
      {initials}
    </div>
  );
}

export function ProgressBar({ step, total }: { step: number; total: number }) {
  const pct = Math.min(100, Math.max(0, (step / total) * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-[11px] font-bold uppercase tracking-[0.08em] text-[#7AAABB]">
        <span>Step {step} of {total}</span>
        <span>{Math.round(pct)}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2D4F64]">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#2A9D8F] to-[#3DBFB0] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function PrivacyPicker({
  value,
  onChange,
}: {
  value: Privacy;
  onChange: (next: Privacy) => void;
}) {
  const options: Array<{ id: Privacy; label: string; desc: string; icon: typeof Lock }> = [
    { id: "private", label: "Private", desc: "Just me", icon: Lock },
    { id: "family", label: "Family", desc: "Owner & members", icon: Users },
    { id: "public", label: "Public", desc: "Public tree page", icon: Globe2 },
  ];

  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Creation privacy">
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.id)}
            className={`flex flex-col items-center gap-1 rounded-[14px] border px-2 py-2.5 text-center transition cursor-pointer ${
              active
                ? "bg-[#2A9D8F]/20 border-[#3DBFB0] text-[#FDF6E3]"
                : "bg-[#1A3040] border-[#2D4F64] text-[#7AAABB] hover:border-[#3DBFB0]/40"
            }`}
          >
            <Icon className="h-4 w-4" />
            <span className="text-xs font-semibold">{opt.label}</span>
            <span className="text-[10px] opacity-80">{opt.desc}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Waveform({ active }: { active: boolean }) {
  const heights = [30, 65, 95, 50, 80, 100, 45, 75, 90, 40, 70, 55];
  return (
    <div className="flex items-center justify-center gap-1.5 h-10" aria-hidden="true">
      {heights.map((h, idx) => (
        <span
          key={idx}
          className={`w-1.5 rounded-full transition-all duration-300 ${
            active ? "bg-[#3DBFB0] animate-pulse" : "bg-[#5A8090]"
          }`}
          style={{
            height: `${active ? h : Math.max(20, Math.round(h * 0.35))}%`,
            animationDelay: `${idx * 70}ms`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * PRD v2.0 §3 — Glass Sheet modal: radius 28 top, grabber 36x4, back/close top-left.
 */
export function GlassSheet({
  open,
  title,
  showBack,
  onBack,
  onClose,
  children,
}: PropsWithChildren<{
  open: boolean;
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  onClose: () => void;
}>) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 sm:p-4"
      onClick={onClose}
    >
      <div
        className="ff-glass-sheet w-full max-w-lg max-h-[90vh] overflow-y-auto px-5 pb-7 pt-3 shadow-2xl shadow-black/50 animate-screen-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 36x4 grabber */}
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-white/25" />

        {/* Header with top-left back or close */}
        <div className="flex items-center gap-3 pb-4 border-b border-white/10">
          <button
            type="button"
            onClick={showBack && onBack ? onBack : onClose}
            aria-label={showBack ? `Back from ${title}` : `Close ${title}`}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] text-[#FDF6E3] hover:bg-white/[0.12] cursor-pointer"
          >
            {showBack ? <ArrowLeft className="h-5 w-5" /> : <X className="h-5 w-5" />}
          </button>
          <h2 className="font-display text-2xl font-bold text-[#FDF6E3]">{title}</h2>
        </div>

        <div className="pt-4 space-y-4">{children}</div>
      </div>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-[14px] border border-[#E76F51]/50 bg-[#E76F51]/15 px-4 py-3 text-sm text-[#FFD8CE]"
    >
      <span>{message}</span>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-xl bg-[#E76F51]/30 px-3 py-1.5 text-xs font-bold text-white hover:bg-[#E76F51]/50 cursor-pointer"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}
