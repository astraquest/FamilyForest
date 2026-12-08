import { useEffect, useState } from "react";
import { ArrowLeft, KeyRound, Phone, Sprout } from "lucide-react";
import { apiFetch } from "../api/client";
import { normalizePhone, validatePhone } from "../domain/phone";
import { useSessionStore } from "../stores/session";
import {
  Card,
  ErrorBanner,
  Field,
  GhostButton,
  PrimaryButton,
} from "../components/ui";

export function AuthFlow({
  invitePreview,
}: {
  invitePreview?: { tree_name: string; role: string; invited_by: string } | null;
}) {
  const setAccessToken = useSessionStore((s) => s.setAccessToken);
  const [step, setStep] = useState<"welcome" | "phone" | "otp">("welcome");
  const [phone, setPhone] = useState("+254");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [code, setCode] = useState("");
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldown]);

  async function requestOtp(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    const validationErr = validatePhone(phone);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ phone: string; dev_code: string; cooldown_sec: number }>(
        "/api/auth/send-otp",
        {
          method: "POST",
          body: JSON.stringify({ phone: normalizePhone(phone) }),
        },
      );
      setNormalizedPhone(res.phone);
      setDevCodeHint(res.dev_code);
      setCooldown(res.cooldown_sec);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send code.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (code.trim().length !== 6) {
      setError("Enter the 6-digit verification code.");
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ access: string }>("/api/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          phone: normalizedPhone,
          code: code.trim(),
        }),
      });
      setAccessToken(res.access);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  }

  if (step === "welcome") {
    return (
      <main className="min-h-screen flex items-center justify-center px-5 py-12 animate-screen-enter">
        <div className="w-full max-w-md text-center space-y-8">
          {/* Pulsing Seed Orb */}
          <div className="mx-auto relative flex h-32 w-32 items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-[#2A9D8F]/20 animate-orb-pulse" />
            <div className="absolute inset-4 rounded-full bg-[#3DBFB0]/30 animate-orb-pulse" />
            <div
              className="relative flex h-16 w-16 items-center justify-center rounded-full shadow-2xl shadow-[#2A9D8F]/40"
              style={{
                background:
                  "radial-gradient(circle at 32% 32%, #FDF6E3 0%, #E9C46A 48%, #2A9D8F 100%)",
              }}
            >
              <Sprout className="h-7 w-7 text-[#1A3040]" />
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#E9C46A]">
              Cryogenics for stories
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold leading-tight bg-gradient-to-r from-[#FDF6E3] via-[#E9C46A] to-[#3DBFB0] bg-clip-text text-transparent">
              Family Forest
            </h1>
            <p className="font-story text-lg text-[#C8D8E0]">
              Capture the life stories of someone you love as a living tree that grows with every memory.
            </p>
          </div>

          {invitePreview ? (
            <Card selected className="text-left space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
                Family Invitation
              </div>
              <p className="text-sm text-[#FDF6E3]">
                <strong>{invitePreview.invited_by}</strong> invited you to join{" "}
                <strong>{invitePreview.tree_name}&apos;s Tree</strong> as a{" "}
                <span className="capitalize">{invitePreview.role}</span>.
              </p>
            </Card>
          ) : null}

          <div className="flex flex-col gap-3">
            <PrimaryButton
              label="Plant your first tree"
              onClick={() => {
                setError(null);
                setStep("phone");
              }}
            />
            <GhostButton
              label="Sign in"
              onClick={() => {
                setError(null);
                setStep("phone");
              }}
            />
          </div>
        </div>
      </main>
    );
  }

  if (step === "phone") {
    return (
      <main className="min-h-screen flex items-center justify-center px-5 py-10 animate-screen-enter">
        <div className="w-full max-w-md space-y-4">
          <button
            type="button"
            onClick={() => setStep("welcome")}
            className="inline-flex h-11 items-center gap-1.5 text-xs font-semibold text-[#7AAABB] hover:text-[#FDF6E3] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <Card className="space-y-5">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
                Phone verification
              </div>
              <h1 className="font-display text-[26px] font-bold text-[#FDF6E3]">
                Enter your phone number
              </h1>
              <p className="text-sm text-[#7AAABB]">
                Kenya numbers like 0712345678 are automatically formatted to +254.
              </p>
            </div>

            {error ? <ErrorBanner message={error} /> : null}

            <form onSubmit={requestOtp} className="space-y-4">
              <Field
                label="Phone number"
                type="tel"
                value={phone}
                onChange={setPhone}
                placeholder="+254712345678"
                autoComplete="tel"
              />
              <PrimaryButton
                type="submit"
                label={loading ? "Sending code..." : "Send verification code"}
                disabled={loading}
                icon={<Phone className="h-4 w-4" />}
                className="w-full"
              />
            </form>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-5 py-10 animate-screen-enter">
      <div className="w-full max-w-md space-y-4">
        <button
          type="button"
          onClick={() => {
            setError(null);
            setCode("");
            setStep("phone");
          }}
          className="inline-flex h-11 items-center gap-1.5 text-xs font-semibold text-[#7AAABB] hover:text-[#FDF6E3] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Change number</span>
        </button>

        <Card className="space-y-5">
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
              6-digit code
            </div>
            <h1 className="font-display text-[26px] font-bold text-[#FDF6E3]">
              Verify {normalizedPhone}
            </h1>
            <p className="text-sm text-[#7AAABB]">
              Enter the 6-digit verification code sent to your phone.
            </p>
          </div>

          {devCodeHint ? (
            <div
              role="note"
              className="rounded-[14px] border border-[#3DBFB0]/35 bg-[#2A9D8F]/15 px-4 py-3 text-xs text-[#FDF6E3] flex items-center justify-between gap-3"
            >
              <span>
                Preview SMS code: <strong className="text-[#E9C46A] tracking-widest">{devCodeHint}</strong>
              </span>
              <button
                type="button"
                onClick={() => setCode(devCodeHint)}
                className="rounded-lg bg-[#2A9D8F]/30 px-2.5 py-1 font-semibold text-[#FDF6E3] hover:bg-[#2A9D8F]/50 cursor-pointer"
              >
                Fill code
              </button>
            </div>
          ) : null}

          {error ? <ErrorBanner message={error} /> : null}

          <form onSubmit={verifyOtp} className="space-y-4">
            <Field
              label="Verification code"
              value={code}
              onChange={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
              maxLength={6}
              autoComplete="one-time-code"
            />
            <PrimaryButton
              type="submit"
              label={loading ? "Verifying..." : "Verify & continue"}
              disabled={loading || code.length !== 6}
              icon={<KeyRound className="h-4 w-4" />}
              className="w-full"
            />
            <GhostButton
              label={cooldown > 0 ? `Resend code (${cooldown}s)` : "Resend code"}
              disabled={cooldown > 0 || loading}
              onClick={() => void requestOtp()}
              className="w-full"
            />
          </form>
        </Card>
      </div>
    </main>
  );
}
