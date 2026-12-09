import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ShieldCheck } from "lucide-react";
import { ApiError } from "../../lib/api";
import { getRoleHomePath, useAuth } from "../../lib/auth-context";
import { useToast } from "../../lib/toast-context";
import { BrandMark } from "../../components/ui/BrandMark";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { label: "Patient", email: "claire.bennett@carepoint.health", password: "PatientPass123!" },
  { label: "Doctor", email: "dr.chen@carepoint.health", password: "DoctorPass123!" },
  { label: "Admin", email: "admin@carepoint.health", password: "AdminPass123!" },
] as const;

export function LoginPage() {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      notify(`Welcome back, ${user.full_name}`, "success");
      navigate(getRoleHomePath(user.role), { replace: true });
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Unable to sign in. Please try again.";
      setServerError(message);
    }
  };

  const fillDemo = (email: string, password: string) => {
    setValue("email", email, { shouldValidate: true });
    setValue("password", password, { shouldValidate: true });
    setServerError(null);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-canvas">
      {/* Left Deep-Teal Brand Aside */}
      <aside className="hidden lg:flex bg-brand-800 text-white p-14 flex-col justify-between">
        <Link to="/" className="group w-fit">
          <BrandMark variant="dark" />
        </Link>

        <div className="space-y-4">
          <h2 className="font-display text-[40px] font-bold leading-[1.08] max-w-[14ch]">
            Welcome back to your workspace.
          </h2>
          <p className="text-[#B8D5D2] text-base max-w-[38ch] leading-relaxed">
            Scheduled consultations, structured notes, prescriptions, and license
            credentialing in one calm clinical system.
          </p>
          <svg
            className="w-64 h-8 pt-2 opacity-80"
            viewBox="0 0 260 32"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M0 16h72l7-10 8 22 8-20 6 8h159"
              fill="none"
              stroke="#3FD0A5"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <span className="text-sm text-[#9CC3C0]">
          Appointments, records and verification in one place.
        </span>
      </aside>

      {/* Right Sign-in Form */}
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[400px] space-y-6">
          <Link to="/" className="lg:hidden inline-flex group">
            <BrandMark />
          </Link>

          <div className="bg-white border border-sage rounded-[12px] p-6 sm:p-7 shadow-card">
            <div className="mb-5">
              <h1 className="font-display text-2xl font-bold text-brand-800">
                Sign in to your account
              </h1>
              <p className="text-[13px] text-muted mt-1">
                Access patient scheduling, clinical consultations, and administration.
              </p>
            </div>

            {serverError && (
              <div className="mb-4 rounded-[8px] border border-[#E3B1AC] bg-[#FBE0DD]/70 px-3 py-2 text-xs text-[#B3261E] font-medium">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <Input
                label="Email address"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                error={errors.email?.message}
                {...register("email")}
              />
              <Input
                label="Password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                error={errors.password?.message}
                {...register("password")}
              />

              <Button type="submit" loading={isSubmitting} className="w-full">
                Sign in
              </Button>
            </form>

            <div className="mt-5 pt-4 border-t border-brand-50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
                  Demo accounts
                </span>
                <span className="text-[11px] text-muted">Click to autofill</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.label}
                    type="button"
                    onClick={() => fillDemo(acct.email, acct.password)}
                    className="rounded-[8px] border border-sage bg-canvas px-2 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50 transition-colors"
                  >
                    {acct.label} demo
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-5 pt-4 border-t border-brand-50 text-center text-[13px] text-muted">
              New here?{" "}
              <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-800">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
