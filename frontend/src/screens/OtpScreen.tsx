import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Mail, MessageSquare, ShieldCheck } from "lucide-react";
import { Button } from "../components/Button";
import { apiVerifyOtp, OtpVerifyResult } from "../services/api";

interface OtpScreenProps {
  contactValue: string;
  maskedPhone?: string | null;
  maskedEmail?: string | null;
  smsSent?: boolean;
  emailSent?: boolean;
  purpose: "login" | "register" | "reset";
  expiresInSeconds?: number;
  cooldownSeconds?: number;
  devOtp?: string | null;
  onResendOtp: () => Promise<void>;
  onBack: () => void;
  onVerifySuccess: (verifiedCode: string, result: OtpVerifyResult) => void;
}

export const OtpScreen: React.FC<OtpScreenProps> = ({
  contactValue,
  maskedPhone,
  maskedEmail,
  smsSent = false,
  emailSent = false,
  purpose,
  expiresInSeconds = 300,
  cooldownSeconds = 30,
  devOtp = null,
  onResendOtp,
  onBack,
  onVerifySuccess,
}) => {
  const [digits, setDigits] = useState(["", "", "", ""]);
  const [resendTimer, setResendTimer] = useState(cooldownSeconds);
  const [expiryTimer, setExpiryTimer] = useState(expiresInSeconds);
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = setTimeout(() => setResendTimer((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [resendTimer]);

  useEffect(() => {
    if (expiryTimer <= 0) return;
    const id = setTimeout(() => setExpiryTimer((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [expiryTimer]);

  // WebOTP API auto-fill where supported by the browser/device
  useEffect(() => {
    if (!("OTPCredential" in window)) return;
    const ac = new AbortController();
    (navigator.credentials as any)
      .get({ otp: { transport: ["sms"] }, signal: ac.signal })
      .then((otp: { code?: string } | null) => {
        if (otp?.code) {
          const clean = otp.code.replace(/\D/g, "").slice(0, 4);
          if (clean.length === 4) {
            setDigits(clean.split(""));
          }
        }
      })
      .catch(() => {});
    return () => ac.abort();
  }, []);

  const handleChange = (index: number, val: string) => {
    const clean = val.replace(/\D/g, "");
    if (clean.length > 1) {
      const sliced = clean.slice(0, 4).split("");
      const next = ["", "", "", ""];
      sliced.forEach((d, idx) => {
        next[idx] = d;
      });
      setDigits(next);
      setError("");
      inputRefs.current[Math.min(3, sliced.length)]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    setError("");
    if (clean && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4);
    if (!pasted) return;
    const next = ["", "", "", ""];
    pasted.split("").forEach((d, i) => {
      next[i] = d;
    });
    setDigits(next);
    setError("");
    inputRefs.current[Math.min(3, pasted.length - 1)]?.focus();
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (expiryTimer <= 0) {
      setError("OTP has expired. Please tap Resend OTP.");
      return;
    }
    const entered = digits.join("");
    if (entered.length < 4) {
      setError("Please enter all 4 digits");
      return;
    }

    setVerifying(true);
    setError("");
    try {
      const result = await apiVerifyOtp(contactValue, entered, purpose);
      onVerifySuccess(entered, result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Incorrect or expired OTP.");
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError("");
    try {
      await onResendOtp();
      setDigits(["", "", "", ""]);
      setResendTimer(cooldownSeconds);
      setExpiryTimer(expiresInSeconds);
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resend OTP.");
    } finally {
      setResending(false);
    }
  };

  const expMin = Math.floor(expiryTimer / 60);
  const expSec = String(expiryTimer % 60).padStart(2, "0");

  return (
    <div className="flex flex-col justify-between min-h-[680px] py-6 px-6 bg-white">
      <div className="flex flex-col gap-5">
        <div className="flex items-center">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="w-10 h-10 rounded-full raised-surface flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center text-center gap-3 mt-1">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            OTP Verification
          </h1>
          <p className="text-xs text-slate-500">
            Enter the 4-digit verification code sent to:
          </p>

          {/* Dual-channel masked confirmation */}
          <div className="w-full space-y-1.5 bg-slate-50 border border-slate-200 rounded-2xl p-3 text-left text-xs">
            {maskedPhone && (
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                  SMS: <strong className="text-slate-900">{maskedPhone}</strong>
                </span>
                <span className={`inline-flex items-center gap-1 font-semibold ${smsSent ? "text-emerald-600" : "text-amber-600"}`}>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {smsSent ? "Sent" : "Pending"}
                </span>
              </div>
            )}
            {maskedEmail && (
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <Mail className="w-3.5 h-3.5 text-blue-600" />
                  Email: <strong className="text-slate-900">{maskedEmail}</strong>
                </span>
                <span className={`inline-flex items-center gap-1 font-semibold ${emailSent ? "text-emerald-600" : "text-amber-600"}`}>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {emailSent ? "Sent" : "Pending"}
                </span>
              </div>
            )}
          </div>

          {devOtp && (
            <div className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800">
              <span>
                Local Dev OTP: <strong className="tracking-widest font-extrabold">{devOtp}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setDigits(devOtp.slice(0, 4).split(""));
                  setError("");
                }}
                className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
              >
                Auto-fill
              </button>
            </div>
          )}
        </div>

        <form id="otp-form" onSubmit={handleVerify} className="flex flex-col items-center gap-4 mt-1" noValidate>
          <div className="flex gap-3 justify-center">
            {digits.map((digit, i) => (
              <input
                key={i}
                ref={(el) => {
                  inputRefs.current[i] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={i === 0 ? "one-time-code" : "off"}
                maxLength={4}
                value={digit}
                onChange={(e) => handleChange(i, e.target.value)}
                onPaste={handlePaste}
                onKeyDown={(e) => handleKeyDown(i, e)}
                aria-label={`OTP digit ${i + 1}`}
                className="w-14 h-14 rounded-2xl inset-field text-center text-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            ))}
          </div>

          <p className="text-[11px] text-slate-500">
            {expiryTimer > 0 ? (
              <span>
                Code expires in <strong className="text-slate-700">{expMin}:{expSec}</strong>
              </span>
            ) : (
              <span className="text-red-600 font-semibold">Code expired</span>
            )}
          </p>

          {error && <p role="alert" className="text-xs text-red-600 font-medium text-center">{error}</p>}

          <div className="text-xs text-slate-500">
            {resendTimer > 0 ? (
              <span>Resend OTP in {resendTimer}s</span>
            ) : (
              <button
                type="button"
                disabled={resending}
                onClick={handleResend}
                className="text-blue-600 font-semibold hover:underline disabled:opacity-50"
              >
                {resending ? "Sending..." : "Resend OTP"}
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="pt-6">
        <Button type="submit" form="otp-form" showArrow disabled={verifying || expiryTimer <= 0}>
          {verifying ? "Verifying..." : "Verify & Continue"}
        </Button>
      </div>
    </div>
  );
};
