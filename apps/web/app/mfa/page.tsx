"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";
import { bootstrapSupabaseSession } from "@/lib/devscope-auth";

export default function MfaPage() {
  const router = useRouter();
  const started = useRef(false);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function prepareMfa() {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data: sessionData, error: sessionError } =
          await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!sessionData.session) {
          router.replace("/signin");
          return;
        }

        const { data: assurance, error: assuranceError } =
          await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (assuranceError) throw assuranceError;
        if (assurance.currentLevel === "aal2") {
          await bootstrapSupabaseSession(sessionData.session.access_token);
          router.replace("/dashboard");
          return;
        }

        const { data: factors, error: factorsError } =
          await supabase.auth.mfa.listFactors();
        if (factorsError) throw factorsError;

        const verifiedTotp = factors.totp[0];
        if (verifiedTotp) {
          const { data: challenge, error: challengeError } =
            await supabase.auth.mfa.challenge({ factorId: verifiedTotp.id });
          if (challengeError) throw challengeError;
          setFactorId(verifiedTotp.id);
          setChallengeId(challenge.id);
          return;
        }

        for (const factor of factors.all) {
          if (factor.factor_type === "totp" && factor.status === "unverified") {
            const { error: unenrollError } = await supabase.auth.mfa.unenroll({
              factorId: factor.id,
            });
            if (unenrollError) throw unenrollError;
          }
        }

        const { data: enrollment, error: enrollmentError } =
          await supabase.auth.mfa.enroll({
            factorType: "totp",
            friendlyName: "DevScope",
          });
        if (enrollmentError) throw enrollmentError;
        const { data: challenge, error: challengeError } =
          await supabase.auth.mfa.challenge({ factorId: enrollment.id });
        if (challengeError) throw challengeError;
        setFactorId(enrollment.id);
        setChallengeId(challenge.id);
        setQrCode(enrollment.totp.qr_code);
        setSecret(enrollment.totp.secret);
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "Unable to prepare multi-factor authentication",
        );
      } finally {
        setLoading(false);
      }
    }

    void prepareMfa();
  }, [router]);

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!factorId || !challengeId) return;
    setVerifying(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId,
        code: code.trim(),
      });
      if (verifyError) throw verifyError;
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) {
        throw new Error("Authentication session unavailable after verification");
      }
      await bootstrapSupabaseSession(sessionData.session.access_token);
      router.replace("/dashboard");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to verify code");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[rgb(var(--canvas))] px-4 text-[rgb(var(--ink))]">
      <section className="w-full max-w-[420px] rounded-2xl border border-[rgb(var(--line))] bg-[rgb(var(--surface))] p-6 shadow-xl shadow-black/5">
        <h1 className="text-2xl font-semibold tracking-tight">Secure your sign-in</h1>
        <p className="mt-2 text-xs text-[rgb(var(--muted))]">
          Verify with an authenticator app to access your DevScope workspace.
        </p>
        {loading ? (
          <p className="mt-6 text-sm text-[rgb(var(--muted))]">Preparing verification…</p>
        ) : (
          <form onSubmit={verifyCode} className="mt-6 space-y-4">
            {qrCode ? (
              <div className="space-y-3 text-center">
                <p className="text-xs">Scan this QR code with an authenticator app.</p>
                <img src={qrCode} alt="Authenticator enrollment QR code" className="mx-auto h-44 w-44" />
                {secret ? (
                  <p className="break-all text-xs text-[rgb(var(--muted))]">
                    Manual setup key: <span className="font-mono">{secret}</span>
                  </p>
                ) : null}
              </div>
            ) : null}
            {factorId && challengeId ? (
              <>
                <label className="block text-xs font-medium">
                  Authentication code
                  <input
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{6,8}"
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    className="mt-2 h-10 w-full rounded-lg border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 text-sm outline-none focus:border-[rgb(var(--accent))]"
                  />
                </label>
                <button
                  type="submit"
                  disabled={verifying}
                  className="h-10 w-full rounded-lg bg-[rgb(var(--accent))] text-xs font-semibold text-white disabled:opacity-60"
                >
                  {verifying ? "Verifying…" : "Verify and continue"}
                </button>
              </>
            ) : null}
            {error ? <p role="alert" className="text-xs text-rose-600">{error}</p> : null}
          </form>
        )}
        <p className="mt-5 text-center text-xs text-[rgb(var(--muted))]">
          <Link href="/signin" className="font-medium text-[rgb(var(--accent))]">
            Return to sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
