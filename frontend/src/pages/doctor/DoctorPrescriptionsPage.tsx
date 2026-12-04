import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Pagination } from "../../components/ui/Pagination";
import { Select } from "../../components/ui/Select";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { Textarea } from "../../components/ui/Textarea";
import { apiRequest, ApiError } from "../../lib/api";
import { formatUtcDateTime } from "../../lib/format";
import { useToast } from "../../lib/toast-context";
import type { Appointment, PaginatedResponse, Prescription } from "../../types/api";

const schema = z.object({
  appointment_id: z.string().min(1, "Select an appointment."),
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
    .min(1),
});

type FormValues = z.infer<typeof schema>;

export function DoctorPrescriptionsPage() {
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const rxQuery = useQuery({
    queryKey: ["consultations", "prescriptions", "doctor", page],
    queryFn: () =>
      apiRequest<PaginatedResponse<Prescription>>("/api/consultations/prescriptions", {
        params: { page, page_size: 10 },
      }),
  });

  const apptsQuery = useQuery({
    queryKey: ["doctor-appointments", "for-rx-select"],
    queryFn: () =>
      apiRequest<PaginatedResponse<Appointment>>("/api/doctors/me/appointments", {
        params: { page: 1, page_size: 50 },
      }),
    enabled: modalOpen,
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      appointment_id: "",
      instructions: "",
      items: [{ medication: "", dosage: "", frequency: "", duration: "" }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiRequest<Prescription>(`/api/appointments/${values.appointment_id}/prescriptions`, {
        method: "POST",
        body: JSON.stringify({
          instructions: values.instructions?.trim() || undefined,
          items: values.items,
        }),
      }),
    onSuccess: () => {
      notify("Prescription issued.", "success");
      void queryClient.invalidateQueries({ queryKey: ["consultations"] });
      form.reset({
        appointment_id: "",
        instructions: "",
        items: [{ medication: "", dosage: "", frequency: "", duration: "" }],
      });
      setModalOpen(false);
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Failed to issue prescription.", "error");
    },
  });

  const eligibleAppts = (apptsQuery.data?.items ?? []).filter(
    (a) => a.status !== "cancelled"
  );

  return (
    <AppShell
      title="Prescriptions"
      subtitle="Review and issue medication prescriptions for patient consultations."
      actions={
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Issue prescription
        </Button>
      }
    >
      <Card>
        {rxQuery.isLoading ? (
          <LoadingState label="Loading prescriptions..." />
        ) : rxQuery.isError ? (
          <div className="p-4">
            <ErrorState onRetry={() => void rxQuery.refetch()} />
          </div>
        ) : !rxQuery.data?.items.length ? (
          <EmptyState
            title="No prescriptions issued"
            description="Issue prescriptions from any active or completed appointment."
            action={
              <Button size="sm" onClick={() => setModalOpen(true)}>
                Issue prescription
              </Button>
            }
          />
        ) : (
          <>
            <div className="divide-y divide-slate-200">
              {rxQuery.data.items.map((rx) => (
                <div key={rx.id} className="p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {rx.patient_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        Visit: {formatUtcDateTime(rx.scheduled_at)}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400 tabular-nums">
                      Issued {formatUtcDateTime(rx.created_at)}
                    </span>
                  </div>

                  {rx.instructions && (
                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded px-3 py-1.5">
                      {rx.instructions}
                    </p>
                  )}

                  <div className="overflow-x-auto border border-slate-200 rounded-md">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                          <th className="py-2 px-3">Medication</th>
                          <th className="py-2 px-3">Dosage</th>
                          <th className="py-2 px-3">Frequency</th>
                          <th className="py-2 px-3">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {rx.items.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2 px-3 font-medium text-slate-900">
                              {item.medication}
                            </td>
                            <td className="py-2 px-3 text-slate-700">{item.dosage}</td>
                            <td className="py-2 px-3 text-slate-700">{item.frequency}</td>
                            <td className="py-2 px-3 text-slate-700">{item.duration}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
            <Pagination
              page={rxQuery.data.page}
              totalPages={rxQuery.data.total_pages}
              total={rxQuery.data.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Issue New Prescription"
        description="Select a consultation and add one or more prescribed medications."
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
                    placeholder="Lisinopril"
                    error={form.formState.errors.items?.[index]?.medication?.message}
                    {...form.register(`items.${index}.medication`)}
                  />
                  <Input
                    label="Dosage"
                    placeholder="10 mg"
                    error={form.formState.errors.items?.[index]?.dosage?.message}
                    {...form.register(`items.${index}.dosage`)}
                  />
                  <Input
                    label="Frequency"
                    placeholder="Once daily"
                    error={form.formState.errors.items?.[index]?.frequency?.message}
                    {...form.register(`items.${index}.frequency`)}
                  />
                  <Input
                    label="Duration"
                    placeholder="30 days"
                    error={form.formState.errors.items?.[index]?.duration?.message}
                    {...form.register(`items.${index}.duration`)}
                  />
                </div>
              </div>
            ))}
          </div>

          <Textarea
            label="Instructions (optional)"
            rows={2}
            placeholder="Take with water in the morning."
            {...form.register("instructions")}
          />

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Issue prescription
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
