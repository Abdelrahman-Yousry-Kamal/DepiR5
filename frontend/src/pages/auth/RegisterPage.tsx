import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Activity } from "lucide-react";
import { ApiError } from "../../lib/api";
import { getRoleHomePath, useAuth } from "../../lib/auth-context";
import { useToast } from "../../lib/toast-context";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";

const registerSchema = z
  .object({
    role: z.enum(["patient", "doctor"]),
    full_name: z.string().min(2, "Full name must be at least 2 characters."),
    email: z.string().email("Enter a valid email address."),
    password: z.string().min(8, "Password must be at least 8 characters."),
    phone: z.string().optional(),
    date_of_birth: z.string().optional(),
    address: z.string().optional(),
    specialty: z.string().optional(),
    license_number: z.string().optional(),
    bio: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === "doctor") {
      if (!data.specialty?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["specialty"],
          message: "Medical specialty is required for doctor registration.",
        });
      }
      if (!data.license_number?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["license_number"],
          message: "Medical license number is required.",
        });
      }
    }
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: "patient",
    },
  });

  const activeRole = watch("role");

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const payload: Record<string, unknown> = {
        role: values.role,
        full_name: values.full_name,
        email: values.email,
        password: values.password,
        phone: values.phone || undefined,
      };
      if (values.role === "patient") {
        payload.date_of_birth = values.date_of_birth || undefined;
        payload.address = values.address || undefined;
      } else {
        payload.specialty = values.specialty;
        payload.license_number = values.license_number;
        payload.bio = values.bio || undefined;
      }

      const user = await registerUser(payload);
      notify(
        values.role === "doctor"
          ? "Clinician account created. Pending administrator verification."
          : "Account created successfully.",
        "success"
      );
      navigate(getRoleHomePath(user.role), { replace: true });
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Registration failed. Please try again.";
      setServerError(message);
    }
  };

  return (
    <div className="min-h-screen auth-grid-bg flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="sm:mx-auto sm:w-full sm:max-w-[440px]">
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
          <div className="px-6 py-4 border-b border-slate-200/80 bg-slate-50/50 flex items-center justify-between gap-3">
            <div>
              <h1 className="text-[15px] font-semibold text-slate-900 tracking-[-0.01em]">
                Create account
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeRole === "patient"
                  ? "Book consultations and review medical records."
                  : "Apply as a clinician (requires admin approval)."}
              </p>
            </div>
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-100/80 p-0.5 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setValue("role", "patient")}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  activeRole === "patient"
                    ? "bg-white text-slate-900 shadow-control"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Patient
              </button>
              <button
                type="button"
                onClick={() => setValue("role", "doctor")}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  activeRole === "doctor"
                    ? "bg-white text-slate-900 shadow-control"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Doctor
              </button>
            </div>
          </div>

          <div className="p-6">
            {serverError && (
              <div className="mb-4 rounded-md border border-red-200 bg-red-50/90 px-3 py-2 text-xs text-red-700 font-medium">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
              <Input
                label="Full name"
                placeholder={activeRole === "doctor" ? "Dr. Jordan Lee" : "Alex Morgan"}
                error={errors.full_name?.message}
                {...register("full_name")}
              />
              <Input
                label="Email address"
                type="email"
                placeholder="alex@example.com"
                error={errors.email?.message}
                {...register("email")}
              />
              <Input
                label="Password"
                type="password"
                placeholder="Minimum 8 characters"
                error={errors.password?.message}
                {...register("password")}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Phone (optional)"
                  placeholder="+1-555-0140"
                  error={errors.phone?.message}
                  {...register("phone")}
                />
                {activeRole === "patient" ? (
                  <Input
                    label="Date of birth (optional)"
                    type="date"
                    error={errors.date_of_birth?.message}
                    {...register("date_of_birth")}
                  />
                ) : (
                  <Input
                    label="Specialty"
                    placeholder="Cardiology"
                    error={errors.specialty?.message}
                    {...register("specialty")}
                  />
                )}
              </div>

              {activeRole === "patient" ? (
                <Input
                  label="Address (optional)"
                  placeholder="123 Main Street, City"
                  error={errors.address?.message}
                  {...register("address")}
                />
              ) : (
                <>
                  <Input
                    label="Medical license number"
                    placeholder="MD-CA-12345"
                    error={errors.license_number?.message}
                    {...register("license_number")}
                  />
                  <Textarea
                    label="Clinical bio (optional)"
                    rows={2}
                    placeholder="Brief summary of clinical background and focus areas..."
                    error={errors.bio?.message}
                    {...register("bio")}
                  />
                </>
              )}

              <Button type="submit" loading={isSubmitting} className="w-full mt-2">
                {activeRole === "patient" ? "Create patient account" : "Submit doctor application"}
              </Button>
            </form>

            <p className="mt-5 pt-4 border-t border-slate-200/80 text-center text-xs text-slate-600">
              Already have an account?{" "}
              <Link to="/login" className="font-medium text-brand-700 hover:text-brand-800">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
