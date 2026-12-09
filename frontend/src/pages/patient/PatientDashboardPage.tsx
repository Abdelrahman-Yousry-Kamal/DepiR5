import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Calendar, FileText, Pill, Stethoscope } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Badge, statusTone } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { KpiStrip } from "../../components/ui/KpiStrip";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest, ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth-context";
import { formatUtcDate, formatUtcDateTime, formatUtcTimeOnly, getInitials } from "../../lib/format";
import { useToast } from "../../lib/toast-context";
import type { Appointment, PaginatedResponse, Prescription } from "../../types/api";

export function PatientDashboardPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const upcomingQuery = useQuery({
    queryKey: ["appointments", "patient", "upcoming"],
    queryFn: () =>
      apiRequest<PaginatedResponse<Appointment>>("/api/appointments", {
        params: { timeframe: "upcoming", page: 1, page_size: 5 },
      }),
  });

  const pastQuery = useQuery({
    queryKey: ["appointments", "patient", "past-count"],
    queryFn: () =>
      apiRequest<PaginatedResponse<Appointment>>("/api/appointments", {
        params: { status: "completed", page: 1, page_size: 1 },
      }),
  });

  const rxQuery = useQuery({
    queryKey: ["consultations", "prescriptions", "patient-summary"],
    queryFn: () =>
      apiRequest<PaginatedResponse<Prescription>>("/api/consultations/prescriptions", {
        params: { page: 1, page_size: 4 },
      }),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<Appointment>(`/api/appointments/${id}/cancel`, { method: "PATCH" }),
    onSuccess: () => {
      notify("Appointment cancelled.", "success");
      void queryClient.invalidateQueries({ queryKey: ["appointments"] });
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Failed to cancel appointment.", "error");
    },
  });

  return (
    <AppShell
      title={`Welcome, ${user?.full_name ?? "Patient"}`}
      subtitle="Manage upcoming consultations, browse verified specialists, and review your clinical records."
      actions={
        <Link to="/patient/doctors">
          <Button size="sm">
            <Stethoscope className="h-3.5 w-3.5" />
            Book appointment
          </Button>
        </Link>
      }
    >
      <div className="space-y-5">
        <KpiStrip
          items={[
            { label: "Upcoming Appointments", value: upcomingQuery.data?.total ?? "—" },
            { label: "Completed Visits", value: pastQuery.data?.total ?? "—" },
            { label: "Prescriptions on File", value: rxQuery.data?.total ?? "—" },
          ]}
        />

        <Card>
          <CardHeader
            title="Upcoming Appointments"
            description="Confirmed consultations scheduled in UTC."
            action={
              <Link
                to="/patient/appointments"
                className="text-xs font-semibold text-brand-600 hover:text-brand-800 inline-flex items-center gap-1"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {upcomingQuery.isLoading ? (
            <LoadingState label="Loading upcoming appointments..." />
          ) : upcomingQuery.isError ? (
            <div className="p-4">
              <ErrorState
                message="Could not load your appointments."
                onRetry={() => void upcomingQuery.refetch()}
              />
            </div>
          ) : !upcomingQuery.data?.items.length ? (
            <EmptyState
              title="No upcoming appointments"
              description="Browse verified physicians by specialty and book your next consultation."
              action={
                <Link to="/patient/doctors">
                  <Button size="sm">
                    <Calendar className="h-3.5 w-3.5" />
                    Browse doctors
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-sage text-xs font-semibold text-muted">
                    <th className="py-3 px-4">Clinician</th>
                    <th className="py-3 px-4">Date &amp; Time (UTC)</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-50 text-sm">
                  {upcomingQuery.data.items.map((appt) => (
                    <tr key={appt.id} className="hover:bg-brand-50/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-brand-100 text-brand-700 font-display text-xs font-bold flex items-center justify-center shrink-0">
                            {getInitials(appt.doctor.full_name)}
                          </div>
                          <div>
                            <p className="font-semibold text-ink">{appt.doctor.full_name}</p>
                            <p className="text-xs text-muted">{appt.doctor.specialty}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <p className="font-medium text-ink">{formatUtcDate(appt.scheduled_at)}</p>
                        <p className="text-xs text-muted">
                          {formatUtcTimeOnly(appt.scheduled_at)} UTC · {appt.duration} min
                        </p>
                      </td>
                      <td className="py-3 px-4 text-[13px] text-muted max-w-xs truncate">
                        {appt.reason || "—"}
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone={statusTone(appt.status)}>{appt.status}</Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="danger"
                          size="sm"
                          loading={cancelMutation.isPending}
                          onClick={() => cancelMutation.mutate(appt.id)}
                        >
                          Cancel
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Recent Prescriptions"
            description="Latest medications prescribed during consultations."
            action={
              <Link
                to="/patient/records"
                className="text-xs font-semibold text-brand-600 hover:text-brand-800 inline-flex items-center gap-1"
              >
                Medical records <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {rxQuery.isLoading ? (
            <LoadingState label="Loading prescriptions..." />
          ) : rxQuery.isError ? (
            <div className="p-4">
              <ErrorState onRetry={() => void rxQuery.refetch()} />
            </div>
          ) : !rxQuery.data?.items.length ? (
            <EmptyState
              title="No prescriptions on file"
              description="Prescriptions issued by your clinician will appear here after consultations."
              action={
                <Link to="/patient/records">
                  <Button variant="secondary" size="sm">
                    <FileText className="h-3.5 w-3.5" />
                    View medical records
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-brand-50">
              {rxQuery.data.items.map((rx) => (
                <div
                  key={rx.id}
                  className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-brand-50/40"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="h-8 w-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center shrink-0 mt-0.5">
                      <Pill className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {rx.items.map((i) => `${i.medication} (${i.dosage})`).join(", ")}
                      </p>
                      <p className="text-xs text-muted mt-0.5">
                        Prescribed by {rx.doctor_name} · {formatUtcDateTime(rx.created_at)}
                      </p>
                    </div>
                  </div>
                  <Link to="/patient/records">
                    <Button variant="secondary" size="sm">
                      View details
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
