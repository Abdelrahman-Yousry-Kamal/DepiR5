import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { AppShell } from "../../components/layout/AppShell";
import { Badge, statusTone } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { apiRequest, ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth-context";
import { useToast } from "../../lib/toast-context";
import type { User } from "../../types/api";

const profileSchema = z.object({
  full_name: z.string().min(2, "Full name must be at least 2 characters."),
  phone: z.string().optional(),
  date_of_birth: z.string().optional(),
  address: z.string().optional(),
  specialty: z.string().optional(),
  bio: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function ProfileSettingsPage() {
  const { user, refreshUser } = useAuth();
  const { notify } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
  });

  useEffect(() => {
    if (!user) return;
    reset({
      full_name: user.full_name,
      phone: user.patient_profile?.phone ?? user.doctor_profile?.phone ?? "",
      date_of_birth: user.patient_profile?.date_of_birth ?? "",
      address: user.patient_profile?.address ?? "",
      specialty: user.doctor_profile?.specialty ?? "",
      bio: user.doctor_profile?.bio ?? "",
    });
  }, [user, reset]);

  const mutation = useMutation({
    mutationFn: (values: ProfileFormValues) => {
      const payload: Record<string, unknown> = {
        full_name: values.full_name,
        phone: values.phone || undefined,
      };
      if (user?.role === "patient") {
        payload.date_of_birth = values.date_of_birth || undefined;
        payload.address = values.address || undefined;
      }
      if (user?.role === "doctor") {
        payload.specialty = values.specialty || undefined;
        payload.bio = values.bio || undefined;
      }
      return apiRequest<User>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: async () => {
      await refreshUser();
      notify("Profile settings updated.", "success");
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Failed to update profile.", "error");
    },
  });

  if (!user) return null;

  return (
    <AppShell
      title="Profile Settings"
      subtitle="Manage your account details and contact information."
    >
      <div className="max-w-2xl space-y-4">
        <Card>
          <CardHeader
            title="Account Identity"
            description="Your role and verification credentials."
          />
          <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Email</p>
              <p className="font-medium text-slate-900 mt-0.5 truncate">{user.email}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Role</p>
              <div className="mt-1">
                <Badge tone="info">{user.role}</Badge>
              </div>
            </div>
            {user.doctor_profile && (
              <div>
                <p className="text-xs text-slate-500">Verification Status</p>
                <div className="mt-1 flex items-center gap-2">
                  <Badge tone={statusTone(user.doctor_profile.verification_status)}>
                    {user.doctor_profile.verification_status}
                  </Badge>
                  <span className="text-xs text-slate-500 font-mono">
                    {user.doctor_profile.license_number}
                  </span>
                </div>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Personal Details" />
          <form
            onSubmit={handleSubmit((vals) => mutation.mutate(vals))}
            className="p-4 space-y-4"
          >
            <Input
              label="Full name"
              error={errors.full_name?.message}
              {...register("full_name")}
            />

            {user.role !== "admin" && (
              <Input
                label="Phone"
                placeholder="+1-555-0100"
                error={errors.phone?.message}
                {...register("phone")}
              />
            )}

            {user.role === "patient" && (
              <>
                <Input
                  label="Date of birth"
                  type="date"
                  error={errors.date_of_birth?.message}
                  {...register("date_of_birth")}
                />
                <Input
                  label="Address"
                  placeholder="Street, City, State"
                  error={errors.address?.message}
                  {...register("address")}
                />
              </>
            )}

            {user.role === "doctor" && (
              <>
                <Input
                  label="Medical specialty"
                  error={errors.specialty?.message}
                  {...register("specialty")}
                />
                <Textarea
                  label="Clinical biography"
                  rows={3}
                  error={errors.bio?.message}
                  {...register("bio")}
                />
              </>
            )}

            <div className="pt-2 flex justify-end">
              <Button type="submit" loading={mutation.isPending}>
                Save changes
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
