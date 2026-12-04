import { useState } from "react";
import { Link } from "react-router-dom";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ClipboardList, FileText, Pill, Plus, Trash2 } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Badge, statusTone } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Pagination } from "../../components/ui/Pagination";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { Textarea } from "../../components/ui/Textarea";
import { apiRequest, ApiError } from "../../lib/api";
import { formatUtcDate, formatUtcDateTime, formatUtcTimeOnly, getInitials } from "../../lib/format";
import { useToast } from "../../lib/toast-context";
import type {
  Appointment,
  ConsultationNote,
  PaginatedResponse,
  Prescription,
} from "../../types/api";

const noteSchema = z.object({
  notes: z.string().min(3, "Consultation note must be at least 3 characters."),
});

const prescriptionSchema = z.object({
  instructions: z.string().optional(),
  items: z
    .array(
      z.object({
        medication: z.string().min(1, "Medication required."),
        dosage: z.string().min(1, "Dosage required."),
        frequency: z.string().min(1, "Frequency required."),
        duration: z.string().min(1, "Duration required."),
      })
    )
    .min(1, "At least one medication is required."),
});

type NoteFormValues = z.infer<typeof noteSchema>;
type PrescriptionFormValues = z.infer<typeof prescriptionSchema>;

export function DoctorAppointmentsPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [timeframe, setTimeframe] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(1);

  const [noteModalAppt, setNoteModalAppt] = useState<Appointment | null>(null);
  const [rxModalAppt, setRxModalAppt] = useState<Appointment | null>(null);
  const [viewModalAppt, setViewModalAppt] = useState<Appointment | null>(null);

  const query = useQuery({
    queryKey: ["doctor-appointments", page, timeframe, statusFilter],
    queryFn: () =>
      apiRequest<PaginatedResponse<Appointment>>("/api/doctors/me/appointments", {
        params: {
          page,
          page_size: 10,
          timeframe: timeframe || undefined,
          status: statusFilter || undefined,
        },
      }),
  });

  const viewNotesQuery = useQuery({
    queryKey: ["appointment-notes", viewModalAppt?.id],
    queryFn: () =>
      apiRequest<PaginatedResponse<ConsultationNote>>(
        `/api/appointments/${viewModalAppt?.id}/notes`
      ),
    enabled: Boolean(viewModalAppt),
  });

  const viewRxQuery = useQuery({
    queryKey: ["appointment-prescriptions", viewModalAppt?.id],
    queryFn: () =>
      apiRequest<PaginatedResponse<Prescription>>(
        `/api/appointments/${viewModalAppt?.id}/prescriptions`
      ),
    enabled: Boolean(viewModalAppt),
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<Appointment>(`/api/appointments/${id}/complete`, { method: "PATCH" }),
    onSuccess: () => {
      notify("Appointment marked as completed.", "success");
      void queryClient.invalidateQueries({ queryKey: ["doctor-appointments"] });
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Action failed.", "error");
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<Appointment>(`/api/appointments/${id}/cancel`, { method: "PATCH" }),
    onSuccess: () => {
      notify("Appointment cancelled.", "success");
      void queryClient.invalidateQueries({ queryKey: ["doctor-appointments"] });
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Action failed.", "error");
    },
  });

  const noteForm = useForm<NoteFormValues>({
    resolver: zodResolver(noteSchema),
    defaultValues: { notes: "" },
  });

  const noteMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: NoteFormValues }) =>
      apiRequest<ConsultationNote>(`/api/appointments/${id}/notes`, {
        method: "POST",
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      notify("Consultation note saved.", "success");
      void queryClient.invalidateQueries({ queryKey: ["consultations"] });
      void queryClient.invalidateQueries({ queryKey: ["appointment-notes"] });
      noteForm.reset();
      setNoteModalAppt(null);
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Could not save note.", "error");
    },
  });

  const rxForm = useForm<PrescriptionFormValues>({
    resolver: zodResolver(prescriptionSchema),
    defaultValues: {
      instructions: "",
      items: [{ medication: "", dosage: "", frequency: "", duration: "" }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: rxForm.control,
    name: "items",
  });

  const rxMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: PrescriptionFormValues }) =>
      apiRequest<Prescription>(`/api/appointments/${id}/prescriptions`, {
        method: "POST",
        body: JSON.stringify({
          instructions: values.instructions?.trim() || undefined,
          items: values.items,
        }),
      }),
    onSuccess: () => {
      notify("Prescription issued.", "success");
      void queryClient.invalidateQueries({ queryKey: ["consultations"] });
      void queryClient.invalidateQueries({ queryKey: ["appointment-prescriptions"] });
      rxForm.reset({
        instructions: "",
        items: [{ medication: "", dosage: "", frequency: "", duration: "" }],
      });
      setRxModalAppt(null);
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Could not issue prescription.", "error");
    },
  });

  return (
    <AppShell
      title="Appointments"
      subtitle="Manage consultations, document clinical notes, and issue prescriptions."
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
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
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
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Patient</th>
                      <th className="py-2.5 px-4">Scheduled (UTC)</th>
                      <th className="py-2.5 px-4">Reason</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-[13px]">
                    {query.data.items.map((appt) => {
                      const isActive =
                        appt.status === "confirmed" || appt.status === "pending";
                      const canDocument = appt.status !== "cancelled";
                      return (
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
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setViewModalAppt(appt)}
                              >
                                <FileText className="h-3.5 w-3.5" />
                                Records
                              </Button>
                              {canDocument && (
                                <>
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setNoteModalAppt(appt)}
                                  >
                                    <ClipboardList className="h-3.5 w-3.5" />
                                    Note
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setRxModalAppt(appt)}
                                  >
                                    <Pill className="h-3.5 w-3.5" />
                                    Rx
                                  </Button>
                                </>
                              )}
                              {isActive && (
                                <>
                                  <Button
                                    size="sm"
                                    loading={completeMutation.isPending}
                                    onClick={() => completeMutation.mutate(appt.id)}
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    Complete
                                  </Button>
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    loading={cancelMutation.isPending}
                                    onClick={() => cancelMutation.mutate(appt.id)}
                                  >
                                    Cancel
                                  </Button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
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

      {/* Add Consultation Note Modal */}
      <Modal
        open={Boolean(noteModalAppt)}
        onClose={() => setNoteModalAppt(null)}
        title="Add Consultation Note"
        description={
          noteModalAppt
            ? `${noteModalAppt.patient.full_name} · ${formatUtcDateTime(noteModalAppt.scheduled_at)}`
            : undefined
        }
      >
        <form
          onSubmit={noteForm.handleSubmit((values) => {
            if (noteModalAppt) noteMutation.mutate({ id: noteModalAppt.id, values });
          })}
          className="space-y-4"
        >
          <Textarea
            label="Clinical assessment & consultation notes"
            rows={5}
            placeholder="Document subjective history, assessment, and follow-up plan..."
            error={noteForm.formState.errors.notes?.message}
            {...noteForm.register("notes")}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setNoteModalAppt(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={noteMutation.isPending}>
              Save note
            </Button>
          </div>
        </form>
      </Modal>

      {/* Issue Prescription Modal */}
      <Modal
        open={Boolean(rxModalAppt)}
        onClose={() => setRxModalAppt(null)}
        title="Issue Prescription"
        description={
          rxModalAppt
            ? `Patient: ${rxModalAppt.patient.full_name} · ${formatUtcDateTime(rxModalAppt.scheduled_at)}`
            : undefined
        }
      >
        <form
          onSubmit={rxForm.handleSubmit((values) => {
            if (rxModalAppt) rxMutation.mutate({ id: rxModalAppt.id, values });
          })}
          className="space-y-4"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">Medications</label>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  append({ medication: "", dosage: "", frequency: "", duration: "" })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add item
              </Button>
            </div>

            {fields.map((field, index) => (
              <div
                key={field.id}
                className="p-3 border border-slate-200 rounded-md bg-slate-50/50 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">
                    Medication #{index + 1}
                  </span>
                  {fields.length > 1 && (
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      className="text-red-600 hover:text-red-700 text-xs inline-flex items-center gap-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Input
                    label="Medication"
                    placeholder="Amoxicillin"
                    error={rxForm.formState.errors.items?.[index]?.medication?.message}
                    {...rxForm.register(`items.${index}.medication`)}
                  />
                  <Input
                    label="Dosage"
                    placeholder="500 mg"
                    error={rxForm.formState.errors.items?.[index]?.dosage?.message}
                    {...rxForm.register(`items.${index}.dosage`)}
                  />
                  <Input
                    label="Frequency"
                    placeholder="Every 8 hours"
                    error={rxForm.formState.errors.items?.[index]?.frequency?.message}
                    {...rxForm.register(`items.${index}.frequency`)}
                  />
                  <Input
                    label="Duration"
                    placeholder="7 days"
                    error={rxForm.formState.errors.items?.[index]?.duration?.message}
                    {...rxForm.register(`items.${index}.duration`)}
                  />
                </div>
              </div>
            ))}
          </div>

          <Textarea
            label="Patient instructions (optional)"
            rows={2}
            placeholder="Take with food; complete the full course."
            {...rxForm.register("instructions")}
          />

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRxModalAppt(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={rxMutation.isPending}>
              Issue prescription
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Appointment Records Modal */}
      <Modal
        open={Boolean(viewModalAppt)}
        onClose={() => setViewModalAppt(null)}
        title="Appointment Clinical Records"
        description={
          viewModalAppt
            ? `${viewModalAppt.patient.full_name} · ${formatUtcDateTime(viewModalAppt.scheduled_at)}`
            : undefined
        }
      >
        <div className="space-y-4">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Consultation Notes
            </h3>
            {viewNotesQuery.isLoading ? (
              <LoadingState label="Loading notes..." />
            ) : !viewNotesQuery.data?.items.length ? (
              <p className="text-xs text-slate-500 border border-slate-200 rounded p-3 bg-slate-50">
                No notes recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {viewNotesQuery.data.items.map((n) => (
                  <div key={n.id} className="border border-slate-200 rounded p-3 text-sm">
                    <p className="text-slate-800 whitespace-pre-wrap">{n.notes}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {formatUtcDateTime(n.created_at)}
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
            {viewRxQuery.isLoading ? (
              <LoadingState label="Loading prescriptions..." />
            ) : !viewRxQuery.data?.items.length ? (
              <p className="text-xs text-slate-500 border border-slate-200 rounded p-3 bg-slate-50">
                No prescriptions issued yet.
              </p>
            ) : (
              <div className="space-y-2">
                {viewRxQuery.data.items.map((rx) => (
                  <div key={rx.id} className="border border-slate-200 rounded p-3 space-y-1.5">
                    {rx.instructions && (
                      <p className="text-xs text-slate-600">{rx.instructions}</p>
                    )}
                    <ul className="divide-y divide-slate-200 text-xs">
                      {rx.items.map((item) => (
                        <li key={item.id} className="py-1.5 flex justify-between">
                          <span className="font-medium text-slate-900">
                            {item.medication} ({item.dosage})
                          </span>
                          <span className="text-slate-600">
                            {item.frequency} · {item.duration}
                          </span>
                        </li>
                      ))}
                    </ul>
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
