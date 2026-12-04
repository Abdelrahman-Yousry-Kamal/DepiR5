import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Activity, ShieldCheck } from "lucide-react";
import { ApiError } from "../../lib/api";
import { getRoleHomePath, useAuth } from "../../lib/auth-context";
import { useToast } from "../../lib/toast-context";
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
    <div className="min-h-screen auth-grid-bg flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="sm:mx-auto sm:w-full sm:max-w-[390px]">
        <Link to="/" className="flex items-center justify-center gap-2.5 mb-6 group">
          <div className="h-8 w-8 rounded-md bg-brand-700 text-white flex items-center justify-center shadow-control">
            <Activity className="h-4 w-4" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-semibold tracking-[-0.025em] text-slate-900 group-hover:text-brand-700 transition-colors">
              Carepoint
            </span>
            <span className="text-[11px] font-medium text-slate-400">Clinical Portal</span>
          </div>
        </Link>

        <div className="bg-white border border-slate-200/90 rounded-md shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200/80 bg-slate-50/50">
            <h1 className="text-[15px] font-semibold text-slate-900 tracking-[-0.01em]">
              Sign in to your account
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Access patient scheduling, clinical consultations, and administration.
            </p>
          </div>

          <div className="p-6">
            {serverError && (
              <div className="mb-4 rounded-md border border-red-200 bg-red-50/90 px-3 py-2 text-xs text-red-700 font-medium">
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

            {/* Compact dev quick-fill strip */}
            <div className="mt-5 pt-4 border-t border-slate-200/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                  Demo accounts
                </span>
                <span className="text-[10px] text-slate-400">Click to autofill</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.label}
                    type="button"
                    onClick={() => fillDemo(acct.email, acct.password)}
                    className="rounded border border-slate-200 bg-slate-50/80 px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition-colors"
                  >
                    {acct.label} demo
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-4 pt-4 border-t border-slate-200/80 text-center text-xs text-slate-600">
              New patient?{" "}
              <Link to="/register" className="font-medium text-brand-700 hover:text-brand-800">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
