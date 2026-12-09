import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ApiError } from "../../lib/api";
import { getRoleHomePath, useAuth } from "../../lib/auth-context";
import { useToast } from "../../lib/toast-context";
import { BrandMark } from "../../components/ui/BrandMark";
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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-canvas">
      {/* Left Deep-Teal Editorial Aside */}
      <aside className="hidden lg:flex bg-brand-800 text-white p-14 flex-col justify-between">
        <Link to="/" className="group w-fit">
          <BrandMark variant="dark" />
        </Link>

        <div className="space-y-4">
          <h2 className="font-display text-[40px] font-bold leading-[1.08] max-w-[14ch]">
            Care starts with a clear schedule.
          </h2>
          <p className="text-[#B8D5D2] text-base max-w-[38ch] leading-relaxed">
            Register as a patient to book verified specialists, or submit your medical
            credentials to join our clinical network.
          </p>
        </div>

        <span className="text-sm text-[#9CC3C0]">
          Verified clinicians · Conflict-free UTC scheduling · Role-isolated records.
        </span>
      </aside>

      {/* Right Registration Form */}
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[440px] space-y-5">
          <Link to="/" className="lg:hidden inline-flex group">
            <BrandMark />
          </Link>

          <div className="bg-white border border-sage rounded-[12px] p-6 sm:p-7 shadow-card">
            <div className="mb-5 space-y-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-brand-800">
                  Create your account
                </h1>
                <p className="text-[13px] text-muted mt-0.5">
                  {activeRole === "patient"
                    ? "Book consultations and review medical records."
                    : "Apply as a clinician (requires admin approval)."}
                </p>
              </div>

              {/* Segmented Role Toggle */}
              <div className="grid grid-cols-2 bg-brand-50 p-1 rounded-[10px]">
                <button
                  type="button"
                  onClick={() => setValue("role", "patient")}
                  className={`py-2 rounded-[8px] text-[13px] font-semibold transition-all ${
                    activeRole === "patient"
                      ? "bg-white text-brand-700 shadow-control"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Patient
                </button>
                <button
                  type="button"
                  onClick={() => setValue("role", "doctor")}
                  className={`py-2 rounded-[8px] text-[13px] font-semibold transition-all ${
                    activeRole === "doctor"
                      ? "bg-white text-brand-700 shadow-control"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  Doctor
                </button>
              </div>
            </div>

            {serverError && (
              <div className="mb-4 rounded-[8px] border border-[#E3B1AC] bg-[#FBE0DD]/70 px-3 py-2 text-xs text-[#B3261E] font-medium">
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
                  <div className="rounded-[10px] bg-[#FCEFCB] text-[#8A5A00] px-3.5 py-2.5 text-xs font-medium leading-relaxed">
                    New doctor accounts are reviewed by an administrator. You won&apos;t
                    appear to patients until your medical license is approved.
                  </div>
                </>
              )}

              <Button type="submit" loading={isSubmitting} className="w-full mt-2">
                {activeRole === "patient" ? "Create patient account" : "Submit doctor application"}
              </Button>
            </form>

            <p className="mt-5 pt-4 border-t border-brand-50 text-center text-[13px] text-muted">
              Already registered?{" "}
              <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-800">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
