import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Check, X } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Badge, statusTone } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest, ApiError } from "../../lib/api";
import { formatUtcDate, formatUtcTimeOnly, getInitials } from "../../lib/format";
import { useToast } from "../../lib/toast-context";
import type { AdminDashboard, AdminUser } from "../../types/api";

export function AdminDashboardPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => apiRequest<AdminDashboard>("/api/admin/dashboard"),
  });

  const verifyMutation = useMutation({
    mutationFn: ({
      doctorId,
      status,
    }: {
      doctorId: string;
      status: "approved" | "rejected";
    }) =>
      apiRequest<AdminUser>(`/api/admin/doctors/${doctorId}/verification`, {
        method: "PATCH",
        body: JSON.stringify({ verification_status: status }),
      }),
    onSuccess: (_data, vars) => {
      notify(`Doctor registration ${vars.status}.`, "success");
      void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Verification update failed.", "error");
    },
  });

  return (
    <AppShell
      title="Platform Overview"
      subtitle="Live operational metrics, doctor credentialing queue, and recent appointments."
    >
      {query.isLoading ? (
        <LoadingState label="Loading platform overview..." />
      ) : query.isError || !query.data ? (
        <ErrorState
          message="Could not load admin dashboard."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div className="space-y-5">
          {/* Compact 4-column metric bar */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200/90 rounded-md shadow-card divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
            <div className="px-4 py-3.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
                Total Accounts
              </p>
              <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
                {query.data.total_users}
              </p>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {query.data.total_patients} patients · {query.data.total_doctors} doctors
              </p>
            </div>

            <div className="px-4 py-3.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
                Verified Doctors
              </p>
              <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
                {query.data.approved_doctors}
              </p>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {query.data.pending_doctor_verifications} pending review
              </p>
            </div>

            <div className="px-4 py-3.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
                Total Appointments
              </p>
              <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
                {query.data.total_appointments}
              </p>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {query.data.upcoming_appointments} upcoming
              </p>
            </div>

            <div className="px-4 py-3.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
                Completed / Cancelled
              </p>
              <p className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
                {query.data.completed_appointments} / {query.data.cancelled_appointments}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Historical visits</p>
            </div>
          </div>

          {/* Pending Doctor Verifications */}
          <Card>
            <CardHeader
              title="Pending Doctor Verifications"
              description="Review clinician license credentials before enabling patient bookings."
              action={
                <Link
                  to="/admin/verifications"
                  className="text-xs font-medium text-brand-700 hover:text-brand-800 inline-flex items-center gap-1"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            {query.data.pending_verifications.length === 0 ? (
              <EmptyState
                title="Verification queue clear"
                description="No pending doctor applications require action right now."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Clinician</th>
                      <th className="py-2.5 px-4">Specialty</th>
                      <th className="py-2.5 px-4">License</th>
                      <th className="py-2.5 px-4 text-right">Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-[13px]">
                    {query.data.pending_verifications.map((doc) => (
                      <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="h-7 w-7 rounded bg-brand-50 border border-brand-200/70 text-brand-700 text-[11px] font-semibold flex items-center justify-center shrink-0">
                              {getInitials(doc.full_name)}
                            </div>
                            <div>
                              <p className="font-medium text-slate-900">{doc.full_name}</p>
                              <p className="text-xs text-slate-500">{doc.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{doc.specialty}</td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                          {doc.license_number}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {doc.doctor_id && (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="sm"
                                loading={verifyMutation.isPending}
                                onClick={() =>
                                  verifyMutation.mutate({
                                    doctorId: doc.doctor_id!,
                                    status: "approved",
                                  })
                                }
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                loading={verifyMutation.isPending}
                                onClick={() =>
                                  verifyMutation.mutate({
                                    doctorId: doc.doctor_id!,
                                    status: "rejected",
                                  })
                                }
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Recent Appointments */}
          <Card>
            <CardHeader
              title="Recent Appointments"
              action={
                <Link
                  to="/admin/appointments"
                  className="text-xs font-medium text-brand-700 hover:text-brand-800 inline-flex items-center gap-1"
                >
                  All appointments <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            {query.data.recent_appointments.length === 0 ? (
              <EmptyState
                title="No appointments recorded"
                description="Booked appointments will appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Patient</th>
                      <th className="py-2.5 px-4">Clinician</th>
                      <th className="py-2.5 px-4">Scheduled (UTC)</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-[13px]">
                    {query.data.recent_appointments.map((appt) => (
                      <tr key={appt.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {appt.patient.full_name}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="text-slate-900">{appt.doctor.full_name}</span>
                          <span className="text-xs text-slate-500 ml-1.5">
                            ({appt.doctor.specialty})
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-700 tabular-nums">
                          <span className="font-medium">{formatUtcDate(appt.scheduled_at)}</span>{" "}
                          <span className="text-slate-500">
                            {formatUtcTimeOnly(appt.scheduled_at)} UTC
                          </span>
                        </td>
                        <td className="py-2.5 px-4">
                          <Badge tone={statusTone(appt.status)}>{appt.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
