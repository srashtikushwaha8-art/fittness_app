import React, { useState } from "react";
import { Lock, Mail, Phone } from "lucide-react";
import { AuthToggle } from "../components/AuthToggle";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { apiLogin, apiSendOtp, BackendUser, OtpSendResult } from "../services/api";

interface LoginScreenProps {
  onSwitchToRegister: () => void;
  onForgotPassword: () => void;
  onSuccess: (user: BackendUser, hasProfile: boolean) => void;
  onOtpSent: (mobileNumber: string, delivery: OtpSendResult) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onSwitchToRegister,
  onForgotPassword,
  onSuccess,
  onOtpSent,
}) => {
  const [loginMethod, setLoginMethod] = useState<"otp" | "password">("otp");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [errors, setErrors] = useState<{
    mobile?: string;
    email?: string;
    password?: string;
  }>({});

  const handleOtpLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError("");
    const digits = mobile.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) {
      setErrors({ mobile: "Enter a valid 10-to-15 digit mobile number" });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const res = await apiSendOtp(mobile.trim(), "login");
      onOtpSent(mobile.trim(), res);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Could not send OTP");
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError("");
    const nextErrors: typeof errors = {};
    if (!email.trim() || !email.includes("@"))
      nextErrors.email = "Valid email is required";
    if (!password) nextErrors.password = "Password is required";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      const res = await apiLogin({ email: email.trim(), password });
      onSuccess(res.user, res.has_profile);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col justify-between min-h-[680px] py-6 px-6 bg-white">
      <div className="flex flex-col gap-5">
        <AuthToggle
          mode="login"
          onChange={(tab) => {
            if (tab === "register") onSwitchToRegister();
          }}
        />

        <div className="text-center space-y-1.5 mt-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back
          </h1>
          <p className="text-sm text-slate-500">
            {loginMethod === "otp"
              ? "Enter your registered mobile number to receive an OTP on SMS & Email"
              : "Log in with your email and password"}
          </p>
        </div>

        {/* Method Switcher */}
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setLoginMethod("otp");
              setApiError("");
              setErrors({});
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-all ${loginMethod === "otp"
              ? "bg-white text-blue-600 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
              }`}
          >
            Mobile OTP
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMethod("password");
              setApiError("");
              setErrors({});
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-all ${loginMethod === "password"
              ? "bg-white text-blue-600 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
              }`}
          >
            Email &amp; Password
          </button>
        </div>

        {loginMethod === "otp" ? (
          <form
            id="login-form"
            onSubmit={handleOtpLogin}
            className="flex flex-col gap-4 mt-2"
            noValidate
          >
            <Input
              label="Registered Mobile Number"
              type="tel"
              placeholder="+91 98765 43210"
              leftIcon={<Phone className="w-4 h-4" />}
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              error={errors.mobile}
            />

            <p className="text-[11px] text-slate-500 leading-relaxed">
              We&apos;ll send the same 4-digit verification code to both your mobile number (SMS) and your linked email address.
            </p>

            {apiError && (
              <p
                role="alert"
                className="text-xs text-red-600 font-medium bg-red-50 border border-red-200 rounded-xl px-3 py-2"
              >
                {apiError}
              </p>
            )}
          </form>
        ) : (
          <form
            id="login-form"
            onSubmit={handlePasswordLogin}
            className="flex flex-col gap-4 mt-2"
            noValidate
          >
            <Input
              label="Email"
              type="email"
              placeholder="aarav@example.com"
              leftIcon={<Mail className="w-4 h-4" />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
            />

            <Input
              label="Password"
              type="password"
              placeholder="Enter your password"
              leftIcon={<Lock className="w-4 h-4" />}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onForgotPassword}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors py-1"
              >
                Forgot password?
              </button>
            </div>

            {apiError && (
              <p
                role="alert"
                className="text-xs text-red-600 font-medium bg-red-50 border border-red-200 rounded-xl px-3 py-2"
              >
                {apiError}
              </p>
            )}
          </form>
        )}
      </div>

      <div className="flex flex-col gap-3 pt-6">
        <Button type="submit" form="login-form" showArrow disabled={loading}>
          {loading
            ? loginMethod === "otp"
              ? "Sending OTP..."
              : "Signing in..."
            : loginMethod === "otp"
              ? "Send OTP"
              : "Login"}
        </Button>
        <button
          type="button"
          onClick={onSwitchToRegister}
          className="py-2 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          New to DOJO? <span className="text-blue-600 font-semibold">Create account</span>
        </button>
      </div>
    </div>
  );
};
