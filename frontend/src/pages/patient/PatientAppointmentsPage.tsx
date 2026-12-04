import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Stethoscope } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Badge, statusTone } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Modal } from "../../components/ui/Modal";
import { Pagination } from "../../components/ui/Pagination";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest, ApiError } from "../../lib/api";
import { formatUtcDate, formatUtcDateTime, formatUtcTimeOnly, getInitials } from "../../lib/format";
import { useToast } from "../../lib/toast-context";
import type {
  Appointment,
  ConsultationNote,
  PaginatedResponse,
  Prescription,
} from "../../types/api";

export function PatientAppointmentsPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [timeframe, setTimeframe] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const [inspectAppt, setInspectAppt] = useState<Appointment | null>(null);

  const query = useQuery({
    queryKey: ["appointments", "patient", page, timeframe, statusFilter],
    queryFn: () =>
      apiRequest<PaginatedResponse<Appointment>>("/api/appointments", {
        params: {
          page,
          page_size: 10,
          timeframe: timeframe || undefined,
          status: statusFilter || undefined,
        },
      }),
  });

  const notesQuery = useQuery({
    queryKey: ["appointment-notes", inspectAppt?.id],
    queryFn: () =>
      apiRequest<PaginatedResponse<ConsultationNote>>(
        `/api/appointments/${inspectAppt?.id}/notes`
      ),
    enabled: Boolean(inspectAppt),
  });

  const rxQuery = useQuery({
    queryKey: ["appointment-prescriptions", inspectAppt?.id],
    queryFn: () =>
      apiRequest<PaginatedResponse<Prescription>>(
        `/api/appointments/${inspectAppt?.id}/prescriptions`
      ),
    enabled: Boolean(inspectAppt),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<Appointment>(`/api/appointments/${id}/cancel`, { method: "PATCH" }),
    onSuccess: () => {
      notify("Appointment cancelled.", "success");
      void queryClient.invalidateQueries({ queryKey: ["appointments"] });
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Could not cancel appointment.", "error");
    },
  });

  const isCancellable = (appt: Appointment) =>
    (appt.status === "confirmed" || appt.status === "pending") &&
    new Date(appt.scheduled_at).getTime() > Date.now();

  return (
    <AppShell
      title="My Appointments"
      subtitle="Review upcoming visits, historical consultations, and clinical documentation."
      actions={
        <Link to="/patient/doctors">
          <Button size="sm">
            <Stethoscope className="h-3.5 w-3.5" />
            Book new
          </Button>
        </Link>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
            {[
              { label: "All", value: "" },
              { label: "Upcoming", value: "upcoming" },
              { label: "Past", value: "past" },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  setTimeframe(tab.value);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded font-medium ${
                  timeframe === tab.value
                    ? "bg-brand-700 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-brand-700 focus:outline-none"
          >
            <option value="">All statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <Card>
          {query.isLoading ? (
            <LoadingState label="Loading appointments..." />
          ) : query.isError ? (
            <div className="p-4">
              <ErrorState onRetry={() => void query.refetch()} />
            </div>
          ) : !query.data?.items.length ? (
            <EmptyState
              title="No appointments found"
              description="No appointments match your current filter selection."
              action={
                <Link to="/patient/doctors">
                  <Button size="sm">Browse doctors</Button>
                </Link>
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Clinician</th>
                      <th className="py-2.5 px-4">Scheduled (UTC)</th>
                      <th className="py-2.5 px-4">Reason</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-[13px]">
                    {query.data.items.map((appt) => (
                      <tr key={appt.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="h-7 w-7 rounded bg-brand-50 border border-brand-200/70 text-brand-700 text-[11px] font-semibold flex items-center justify-center shrink-0">
                              {getInitials(appt.doctor.full_name)}
                            </div>
                            <div>
                              <p className="font-medium text-slate-900">{appt.doctor.full_name}</p>
                              <p className="text-xs text-slate-500">{appt.doctor.specialty}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 tabular-nums">
                          <p className="font-medium text-slate-800">
                            {formatUtcDate(appt.scheduled_at)}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatUtcTimeOnly(appt.scheduled_at)} UTC · {appt.duration} min
                          </p>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                          {appt.reason || "—"}
                        </td>
                        <td className="py-2.5 px-4">
                          <Badge tone={statusTone(appt.status)}>{appt.status}</Badge>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setInspectAppt(appt)}
                            >
                              <FileText className="h-3.5 w-3.5" />
                              Records
                            </Button>
                            {isCancellable(appt) && (
                              <Button
                                variant="danger"
                                size="sm"
                                loading={cancelMutation.isPending}
                                onClick={() => cancelMutation.mutate(appt.id)}
                              >
                                Cancel
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={query.data.page}
                totalPages={query.data.total_pages}
                total={query.data.total}
                onPageChange={setPage}
              />
            </>
          )}
        </Card>
      </div>

      <Modal
        open={Boolean(inspectAppt)}
        onClose={() => setInspectAppt(null)}
        title="Visit Documentation"
        description={
          inspectAppt
            ? `${inspectAppt.doctor.full_name} · ${formatUtcDateTime(inspectAppt.scheduled_at)}`
            : undefined
        }
      >
        <div className="space-y-5">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Consultation Notes
            </h3>
            {notesQuery.isLoading ? (
              <LoadingState label="Loading notes..." />
            ) : !notesQuery.data?.items.length ? (
              <p className="text-xs text-slate-500 border border-slate-200 rounded p-3 bg-slate-50">
                No consultation notes recorded for this visit yet.
              </p>
            ) : (
              <div className="space-y-2">
                {notesQuery.data.items.map((note) => (
                  <div
                    key={note.id}
                    className="border border-slate-200 rounded-md p-3 bg-slate-50/50 space-y-1"
                  >
                    <p className="text-sm text-slate-800 whitespace-pre-wrap">{note.notes}</p>
                    <p className="text-[11px] text-slate-400">
                      Recorded {formatUtcDateTime(note.created_at)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Prescriptions
            </h3>
            {rxQuery.isLoading ? (
              <LoadingState label="Loading prescriptions..." />
            ) : !rxQuery.data?.items.length ? (
              <p className="text-xs text-slate-500 border border-slate-200 rounded p-3 bg-slate-50">
                No prescriptions issued for this visit.
              </p>
            ) : (
              <div className="space-y-3">
                {rxQuery.data.items.map((rx) => (
                  <div key={rx.id} className="border border-slate-200 rounded-md p-3 space-y-2">
                    {rx.instructions && (
                      <p className="text-xs text-slate-600">
                        <span className="font-medium text-slate-800">Instructions:</span>{" "}
                        {rx.instructions}
                      </p>
                    )}
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded text-xs">
                      {rx.items.map((item) => (
                        <div key={item.id} className="px-2.5 py-2 flex justify-between gap-3">
                          <div>
                            <p className="font-medium text-slate-900">{item.medication}</p>
                            <p className="text-slate-500">{item.frequency}</p>
                          </div>
                          <div className="text-right text-slate-600 tabular-nums">
                            <p>{item.dosage}</p>
                            <p className="text-slate-400">{item.duration}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
