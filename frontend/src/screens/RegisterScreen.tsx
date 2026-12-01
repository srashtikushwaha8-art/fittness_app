import React, { useState } from "react";
import { Lock, Mail, Phone, User } from "lucide-react";
import { AuthToggle } from "../components/AuthToggle";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { apiRegister } from "../services/api";

interface RegisterScreenProps {
  onSwitchToLogin: () => void;
  onSuccess: (phoneOrEmail: string, name: string) => void;
}

export const RegisterScreen: React.FC<RegisterScreenProps> = ({
  onSwitchToLogin,
  onSuccess,
}) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    phone?: string;
    password?: string;
  }>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError("");
    const nextErrors: typeof errors = {};
    if (!name.trim()) nextErrors.name = "Please enter your name";
    if (!email.trim() || !email.includes("@")) nextErrors.email = "Enter a valid email";
    if (!phone.trim() || phone.trim().length < 8)
      nextErrors.phone = "Enter a valid phone number";
    if (password.length < 10)
      nextErrors.password = "Password must be at least 10 characters";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      await apiRegister({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
      onSuccess(phone.trim(), name.trim());
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col justify-between min-h-[680px] py-5 px-6 bg-white">
      <div className="flex flex-col gap-4">
        <AuthToggle
          mode="register"
          onChange={(tab) => {
            if (tab === "login") onSwitchToLogin();
          }}
        />

        <div className="text-center space-y-1 mt-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Create Account
          </h1>
          <p className="text-xs text-slate-500">
            Start your fitness transformation today
          </p>
        </div>

        <form id="register-form" onSubmit={handleSubmit} className="flex flex-col gap-3 mt-1" noValidate>
          <Input
            label="Full Name"
            placeholder="e.g. Aarav Sharma"
            leftIcon={<User className="w-4 h-4" />}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
          />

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
            label="Phone Number"
            type="tel"
            placeholder="+91 98765 43210"
            leftIcon={<Phone className="w-4 h-4" />}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            error={errors.phone}
          />

          <Input
            label="Password (10+ characters)"
            type="password"
            placeholder="Create a strong password"
            leftIcon={<Lock className="w-4 h-4" />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />

          {apiError && (
            <div role="alert" className="text-xs text-red-700 font-medium bg-red-50 border border-red-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
              <span>{apiError}</span>
              {apiError.toLowerCase().includes("email") && (
                <button
                  type="button"
                  onClick={onSwitchToLogin}
                  className="shrink-0 font-bold text-blue-600 hover:underline"
                >
                  Log in →
                </button>
              )}
            </div>
          )}
        </form>
      </div>

      <div className="flex flex-col gap-2.5 pt-4">
        <Button type="submit" form="register-form" showArrow disabled={loading}>
          {loading ? "Creating account..." : "Get Started"}
        </Button>
        <button
          type="button"
          onClick={onSwitchToLogin}
          className="py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          Already registered? <span className="text-blue-600 font-semibold">Login</span>
        </button>
      </div>
    </div>
  );
};
