import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowRight, CalendarClock } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Badge, statusTone } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest, ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth-context";
import { formatUtcDate, formatUtcTimeOnly, getInitials } from "../../lib/format";
import { useToast } from "../../lib/toast-context";
import type { Appointment, AvailabilitySlot, PaginatedResponse } from "../../types/api";

export function DoctorDashboardPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const upcomingQuery = useQuery({
    queryKey: ["doctor-appointments", "upcoming"],
    queryFn: () =>
      apiRequest<PaginatedResponse<Appointment>>("/api/doctors/me/appointments", {
        params: { timeframe: "upcoming", page: 1, page_size: 8 },
      }),
  });

  const completedQuery = useQuery({
    queryKey: ["doctor-appointments", "completed-count"],
    queryFn: () =>
      apiRequest<PaginatedResponse<Appointment>>("/api/doctors/me/appointments", {
        params: { status: "completed", page: 1, page_size: 1 },
      }),
  });

  const availabilityQuery = useQuery({
    queryKey: ["doctor-availability", "me"],
    queryFn: () => apiRequest<AvailabilitySlot[]>("/api/doctors/me/availability"),
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<Appointment>(`/api/appointments/${id}/complete`, { method: "PATCH" }),
    onSuccess: () => {
      notify("Appointment marked as completed.", "success");
      void queryClient.invalidateQueries({ queryKey: ["doctor-appointments"] });
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Failed to complete appointment.", "error");
    },
  });

  const verificationStatus = user?.doctor_profile?.verification_status ?? "pending";

  return (
    <AppShell
      title={`Welcome, ${user?.full_name ?? "Doctor"}`}
      subtitle={
        user?.doctor_profile
          ? `${user.doctor_profile.specialty} · License ${user.doctor_profile.license_number}`
          : undefined
      }
      actions={
        <Link to="/doctor/availability">
          <Button size="sm">
            <CalendarClock className="h-3.5 w-3.5" />
            Manage availability
          </Button>
        </Link>
      }
    >
      <div className="space-y-5">
        {verificationStatus !== "approved" && (
          <div
            className={`rounded-md border px-4 py-3 flex items-start gap-2.5 text-sm ${
              verificationStatus === "pending"
                ? "border-amber-200 bg-amber-50/90 text-amber-900"
                : "border-red-200 bg-red-50/90 text-red-900"
            }`}
          >
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-medium text-[13px]">
                Account Verification:{" "}
                <span className="capitalize">{verificationStatus}</span>
              </p>
              <p className="text-xs mt-0.5 opacity-90">
                {verificationStatus === "pending"
                  ? "Your credentials are under administrator review. You can configure your weekly availability now; patients can book once approved."
                  : "Your clinician verification was rejected. Please review your profile credentials or contact an administrator."}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200/90 rounded-md shadow-card divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
          <div className="px-4 py-3.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
              Upcoming Consultations
            </p>
            <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
              {upcomingQuery.data?.total ?? "—"}
            </p>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
              Completed Consultations
            </p>
            <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
              {completedQuery.data?.total ?? "—"}
            </p>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
              Weekly Availability Blocks
            </p>
            <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
              {availabilityQuery.data?.length ?? "—"}
            </p>
          </div>
        </div>

        <Card>
          <CardHeader
            title="Upcoming Appointments"
            description="Scheduled patient consultations assigned to you."
            action={
              <Link
                to="/doctor/appointments"
                className="text-xs font-medium text-brand-700 hover:text-brand-800 inline-flex items-center gap-1"
              >
                Manage all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {upcomingQuery.isLoading ? (
            <LoadingState label="Loading upcoming schedule..." />
          ) : upcomingQuery.isError ? (
            <div className="p-4">
              <ErrorState onRetry={() => void upcomingQuery.refetch()} />
            </div>
          ) : !upcomingQuery.data?.items.length ? (
            <EmptyState
              title="No upcoming appointments"
              description="Ensure your weekly availability slots are configured so patients can book consultations."
              action={
                <Link to="/doctor/availability">
                  <Button variant="secondary" size="sm">
                    Configure availability
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
                    <th className="py-2.5 px-4">Patient</th>
                    <th className="py-2.5 px-4">Date &amp; Time (UTC)</th>
                    <th className="py-2.5 px-4">Reason</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 text-[13px]">
                  {upcomingQuery.data.items.map((appt) => (
                    <tr key={appt.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-7 w-7 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-semibold flex items-center justify-center shrink-0">
                            {getInitials(appt.patient.full_name)}
                          </div>
                          <div>
                            <Link
                              to={`/doctor/patients/${appt.patient_id}`}
                              className="font-medium text-slate-900 hover:text-brand-700"
                            >
                              {appt.patient.full_name}
                            </Link>
                            <p className="text-xs text-slate-500">{appt.patient.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <p className="font-medium text-slate-800">{formatUtcDate(appt.scheduled_at)}</p>
                        <p className="text-xs text-slate-500">
                          {formatUtcTimeOnly(appt.scheduled_at)} UTC · {appt.duration} min
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">
                        {appt.reason || "—"}
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone={statusTone(appt.status)}>{appt.status}</Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link to={`/doctor/patients/${appt.patient_id}`}>
                            <Button variant="secondary" size="sm">
                              Patient file
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            loading={completeMutation.isPending}
                            onClick={() => completeMutation.mutate(appt.id)}
                          >
                            Complete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
