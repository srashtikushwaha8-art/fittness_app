import React, { useState } from "react";
import { ArrowLeft, KeyRound, Lock, Mail } from "lucide-react";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { apiResetPassword, apiSendOtp, OtpSendResult } from "../services/api";

interface ForgotPasswordScreenProps {
  resetEmail?: string | null;
  verifiedCode?: string | null;
  onBack: () => void;
  onSendOtp: (contact: string, delivery: OtpSendResult) => void;
  onResetComplete: () => void;
}

export const ForgotPasswordScreen: React.FC<ForgotPasswordScreenProps> = ({
  resetEmail,
  verifiedCode,
  onBack,
  onSendOtp,
  onResetComplete,
}) => {
  const [contact, setContact] = useState(resetEmail || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isResetStep = Boolean(resetEmail && verifiedCode);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim() || !contact.includes("@")) {
      setError("Please enter your registered email address");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await apiSendOtp(contact.trim(), "reset");
      onSendOtp(contact.trim(), res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 10) {
      setError("New password must be at least 10 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await apiResetPassword({
        email: resetEmail!,
        code: verifiedCode!,
        new_password: newPassword,
      });
      onResetComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col justify-between min-h-[680px] py-6 px-6 bg-white">
      <div className="flex flex-col gap-6">
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="w-10 h-10 rounded-full raised-surface flex items-center justify-center text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center text-center gap-3 mt-2">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isResetStep ? "Set New Password" : "Forgot Password"}
          </h1>
          <p className="text-sm text-slate-500 max-w-[270px]">
            {isResetStep
              ? `Create a new password for ${resetEmail}`
              : "Enter your registered email and we will send a 4-digit verification code."}
          </p>
        </div>

        {isResetStep ? (
          <form id="forgot-form" onSubmit={handleReset} className="flex flex-col gap-4 mt-2" noValidate>
            <Input
              label="New Password (10+ characters)"
              type="password"
              placeholder="Enter new password"
              leftIcon={<Lock className="w-4 h-4" />}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              label="Confirm Password"
              type="password"
              placeholder="Re-enter new password"
              leftIcon={<Lock className="w-4 h-4" />}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={error}
            />
          </form>
        ) : (
          <form id="forgot-form" onSubmit={handleSend} className="mt-2" noValidate>
            <Input
              label="Registered Email"
              type="email"
              placeholder="aarav@example.com"
              leftIcon={<Mail className="w-4 h-4" />}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              error={error}
            />
          </form>
        )}
      </div>

      <div className="pt-6">
        <Button type="submit" form="forgot-form" showArrow disabled={loading}>
          {loading ? "Please wait..." : isResetStep ? "Update Password" : "Send OTP"}
        </Button>
      </div>
    </div>
  );
};
