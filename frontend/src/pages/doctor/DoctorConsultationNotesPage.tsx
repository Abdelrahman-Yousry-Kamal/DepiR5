import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Modal } from "../../components/ui/Modal";
import { Pagination } from "../../components/ui/Pagination";
import { Select } from "../../components/ui/Select";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { Textarea } from "../../components/ui/Textarea";
import { apiRequest, ApiError } from "../../lib/api";
import { formatUtcDateTime } from "../../lib/format";
import { useToast } from "../../lib/toast-context";
import type { Appointment, ConsultationNote, PaginatedResponse } from "../../types/api";

const schema = z.object({
  appointment_id: z.string().min(1, "Select an appointment."),
  notes: z.string().min(3, "Consultation note must be at least 3 characters."),
});

type FormValues = z.infer<typeof schema>;

export function DoctorConsultationNotesPage() {
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const notesQuery = useQuery({
    queryKey: ["consultations", "notes", "doctor", page],
    queryFn: () =>
      apiRequest<PaginatedResponse<ConsultationNote>>("/api/consultations/notes", {
        params: { page, page_size: 10 },
      }),
  });

  const apptsQuery = useQuery({
    queryKey: ["doctor-appointments", "for-note-select"],
    queryFn: () =>
      apiRequest<PaginatedResponse<Appointment>>("/api/doctors/me/appointments", {
        params: { page: 1, page_size: 50 },
      }),
    enabled: modalOpen,
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { appointment_id: "", notes: "" },
  });

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiRequest<ConsultationNote>(`/api/appointments/${values.appointment_id}/notes`, {
        method: "POST",
        body: JSON.stringify({ notes: values.notes }),
      }),
    onSuccess: () => {
      notify("Consultation note added.", "success");
      void queryClient.invalidateQueries({ queryKey: ["consultations"] });
      form.reset();
      setModalOpen(false);
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Could not save note.", "error");
    },
  });

  const eligibleAppts = (apptsQuery.data?.items ?? []).filter(
    (a) => a.status !== "cancelled"
  );

  return (
    <AppShell
      title="Consultation Notes"
      subtitle="Clinical notes documented across your patient consultations."
      actions={
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          New note
        </Button>
      }
    >
      <Card>
        {notesQuery.isLoading ? (
          <LoadingState label="Loading consultation notes..." />
        ) : notesQuery.isError ? (
          <div className="p-4">
            <ErrorState onRetry={() => void notesQuery.refetch()} />
          </div>
        ) : !notesQuery.data?.items.length ? (
          <EmptyState
            title="No consultation notes yet"
            description="Record clinical notes from your appointments or click New note."
            action={
              <Link to="/doctor/appointments">
                <Button variant="secondary" size="sm">
                  View appointments
                </Button>
              </Link>
            }
          />
        ) : (
          <>
            <div className="divide-y divide-slate-200">
              {notesQuery.data.items.map((note) => (
                <div key={note.id} className="p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {note.patient_name}
                    </p>
                    <span className="text-xs text-slate-500 tabular-nums">
                      Visit: {formatUtcDateTime(note.scheduled_at)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {note.notes}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Recorded {formatUtcDateTime(note.created_at)}
                  </p>
                </div>
              ))}
            </div>
            <Pagination
              page={notesQuery.data.page}
              totalPages={notesQuery.data.total_pages}
              total={notesQuery.data.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Consultation Note"
        description="Attach a clinical note to a non-cancelled appointment."
      >
        <form
          onSubmit={form.handleSubmit((vals) => createMutation.mutate(vals))}
          className="space-y-4"
        >
          <Select
            label="Appointment"
            error={form.formState.errors.appointment_id?.message}
            {...form.register("appointment_id")}
          >
            <option value="">Select patient visit...</option>
            {eligibleAppts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.patient.full_name} — {formatUtcDateTime(a.scheduled_at)} ({a.status})
              </option>
            ))}
          </Select>

          <Textarea
            label="Clinical notes"
            rows={5}
            placeholder="Document symptoms, findings, and follow-up plan..."
            error={form.formState.errors.notes?.message}
            {...form.register("notes")}
          />

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Save note
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
