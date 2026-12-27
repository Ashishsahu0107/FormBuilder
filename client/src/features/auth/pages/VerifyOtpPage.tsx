import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { Button } from "@/shared/components/ui/button";

const ADMIN_ROLES = ["SUPER_ADMIN", "ADMIN", "SUPPORT_ADMIN", "FINANCE_ADMIN"];
const OTP_LENGTH = 6;

export function VerifyOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { verifyRegistrationOtp, resendRegistrationOtp } = useAuth();

  const state = location.state as {
    email?: string;
    cooldownSeconds?: number;
  } | null;

  const email =
    state?.email || sessionStorage.getItem("pending_otp_email") || "";

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [cooldown, setCooldown] = useState<number>(
    state?.cooldownSeconds ?? 60,
  );
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (!email) {
      navigate("/register", { replace: true });
      return;
    }
    inputRefs.current[0]?.focus();
  }, [email, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const otpValue = digits.join("");

  const handleDigitChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...digits];
      next[index] = "";
      setDigits(next);
      setError("");
      return;
    }

    if (cleaned.length > 1) {
      const next = [...digits];
      for (let i = 0; i < OTP_LENGTH; i++) {
        next[i] = cleaned[i] || "";
      }
      setDigits(next);
      setError("");
      const focusIdx = Math.min(cleaned.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    setError("");
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        setDigits(next);
        return;
      }
      if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    if (!pasted) return;
    const next = Array(OTP_LENGTH).fill("");
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setDigits(next);
    setError("");
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifying || otpValue.length !== OTP_LENGTH) return;

    setIsVerifying(true);
    setError("");
    setSuccessMsg("");
    try {
      const user = await verifyRegistrationOtp(email, otpValue);
      sessionStorage.removeItem("pending_otp_email");
      setSuccessMsg("Email verified! Redirecting to your workspace...");
      const target = ADMIN_ROLES.includes(user.role) ? "/admin" : "/dashboard";
      setTimeout(() => {
        navigate(target, { replace: true });
      }, 450);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          "Verification failed. Please check your code.",
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (isResending || cooldown > 0 || !email) return;
    setIsResending(true);
    setError("");
    setSuccessMsg("");
    try {
      const res = await resendRegistrationOtp(email);
      setCooldown(res.cooldownSeconds || 60);
      setDigits(Array(OTP_LENGTH).fill(""));
      setSuccessMsg("A new 6-digit code has been sent to your email.");
      inputRefs.current[0]?.focus();
    } catch (err: any) {
      const retry = err.response?.data?.retryAfterSeconds;
      if (typeof retry === "number") {
        setCooldown(retry);
      }
      setError(
        err.response?.data?.message || "Failed to resend verification code.",
      );
    } finally {
      setIsResending(false);
    }
  };

  const handleChangeEmail = () => {
    sessionStorage.removeItem("pending_otp_email");
    navigate("/register", { replace: true });
  };

  return (
    <AuthShell
      title="Verify your email"
      subtitle="Enter the 6-digit verification code sent to your inbox."
      footer={
        <>
          Already verified?{" "}
          <Link
            to="/login"
            className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <MailCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-blue-700">
              Code sent to
            </p>
            <p className="text-xs font-semibold text-gray-900 truncate">
              {email}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleChangeEmail}
          className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline shrink-0 flex items-center gap-1"
        >
          <ArrowLeft className="w-3 h-3" /> Change
        </button>
      </div>

      <form onSubmit={handleVerify} className="space-y-4" noValidate>
        <div className="space-y-2">
          <label className="block text-xs font-medium text-gray-700 text-center">
            Enter 6-digit code (expires in 5 minutes)
          </label>
          <div
            className="flex items-center justify-center gap-2 sm:gap-2.5"
            aria-label="One-time verification code"
          >
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                maxLength={1}
                value={digit}
                disabled={isVerifying}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                aria-label={`Digit ${index + 1}`}
                className="w-10 h-12 sm:w-11 sm:h-12 text-center text-lg font-bold rounded-lg border border-gray-200 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all disabled:opacity-50"
              />
            ))}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <span>{error}</span>
            </div>
            {error.toLowerCase().includes("register again") && (
              <button
                type="button"
                onClick={handleChangeEmail}
                className="shrink-0 font-semibold text-red-700 underline hover:text-red-800"
              >
                Register again
              </button>
            )}
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        <Button
          type="submit"
          disabled={isVerifying || otpValue.length !== OTP_LENGTH}
          className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium shadow-xs disabled:opacity-50"
        >
          {isVerifying ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Verifying code...
            </>
          ) : (
            "Verify & Create Account"
          )}
        </Button>

        <div className="flex items-center justify-between pt-1 text-xs">
          <span className="text-gray-500">Did not receive the code?</span>
          <button
            type="button"
            disabled={cooldown > 0 || isResending}
            onClick={handleResend}
            className="inline-flex items-center gap-1.5 font-semibold text-blue-600 hover:text-blue-700 disabled:text-gray-400 disabled:cursor-not-allowed"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isResending ? "animate-spin" : ""}`}
            />
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
          </button>
        </div>
      </form>
    </AuthShell>
  );
}
