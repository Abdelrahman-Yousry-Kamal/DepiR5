import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest, ApiError } from "../../lib/api";
import { formatDayOfWeek, formatTimeShort } from "../../lib/format";
import { useToast } from "../../lib/toast-context";
import type { AvailabilitySlot } from "../../types/api";

const availabilitySchema = z
  .object({
    day_of_week: z.coerce.number().int().min(0).max(6),
    start_time: z.string().min(4, "Start time is required."),
    end_time: z.string().min(4, "End time is required."),
  })
  .refine((data) => data.end_time > data.start_time, {
    message: "End time must be after start time.",
    path: ["end_time"],
  });

type AvailabilityFormValues = z.infer<typeof availabilitySchema>;

export function DoctorAvailabilityPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const availabilityQuery = useQuery({
    queryKey: ["doctor-availability", "me"],
    queryFn: () => apiRequest<AvailabilitySlot[]>("/api/doctors/me/availability"),
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AvailabilityFormValues>({
    resolver: zodResolver(availabilitySchema),
    defaultValues: {
      day_of_week: 0,
      start_time: "09:00",
      end_time: "17:00",
    },
  });

  const addMutation = useMutation({
    mutationFn: (values: AvailabilityFormValues) =>
      apiRequest<AvailabilitySlot>("/api/doctors/availability", {
        method: "POST",
        body: JSON.stringify({
          day_of_week: values.day_of_week,
          start_time: `${values.start_time}:00`,
          end_time: `${values.end_time}:00`,
        }),
      }),
    onSuccess: () => {
      notify("Availability window added.", "success");
      void queryClient.invalidateQueries({ queryKey: ["doctor-availability"] });
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Could not add slot.", "error");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ detail: string }>(`/api/doctors/availability/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      notify("Availability window removed.", "success");
      void queryClient.invalidateQueries({ queryKey: ["doctor-availability"] });
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Could not remove slot.", "error");
    },
  });

  const slots = availabilityQuery.data ?? [];

  return (
    <AppShell
      title="Weekly Availability"
      subtitle="Define recurring UTC consultation hours. Patients book 30–60 minute slots within these windows."
    >
      <div className="space-y-5">
        {/* Compact 7-day coverage matrix */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 bg-white border border-slate-200/90 rounded-md shadow-card divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
          {[0, 1, 2, 3, 4, 5, 6].map((day) => {
            const daySlots = slots.filter((s) => s.day_of_week === day);
            return (
              <div key={day} className="px-3 py-2.5">
                <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
                  {formatDayOfWeek(day).slice(0, 3)}
                </p>
                {daySlots.length === 0 ? (
                  <p className="text-xs text-slate-400 mt-1">Off</p>
                ) : (
                  <div className="mt-1 space-y-0.5">
                    {daySlots.map((s) => (
                      <p
                        key={s.id}
                        className="text-[11px] font-mono font-medium text-brand-700 tabular-nums"
                      >
                        {formatTimeShort(s.start_time)}–{formatTimeShort(s.end_time)}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card className="h-fit">
            <CardHeader
              title="Add Weekly Window"
              description="Times are stored and booked in UTC."
            />
            <form
              onSubmit={handleSubmit((vals) => addMutation.mutate(vals))}
              className="p-4 space-y-3.5"
            >
              <Select
                label="Day of week"
                error={errors.day_of_week?.message}
                {...register("day_of_week")}
              >
                {[0, 1, 2, 3, 4, 5, 6].map((day) => (
                  <option key={day} value={day}>
                    {formatDayOfWeek(day)}
                  </option>
                ))}
              </Select>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Start (UTC)"
                  type="time"
                  error={errors.start_time?.message}
                  {...register("start_time")}
                />
                <Input
                  label="End (UTC)"
                  type="time"
                  error={errors.end_time?.message}
                  {...register("end_time")}
                />
              </div>

              <Button type="submit" loading={addMutation.isPending} className="w-full">
                <Plus className="h-3.5 w-3.5" />
                Add availability slot
              </Button>
            </form>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader
              title="Configured Schedule"
              description="Active recurring consultation hours."
            />
            {availabilityQuery.isLoading ? (
              <LoadingState label="Loading weekly schedule..." />
            ) : availabilityQuery.isError ? (
              <div className="p-4">
                <ErrorState onRetry={() => void availabilityQuery.refetch()} />
              </div>
            ) : !slots.length ? (
              <EmptyState
                title="No availability configured"
                description="Add at least one weekly window so patients can discover and book open appointment slots."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
                      <th className="py-2.5 px-4">Day</th>
                      <th className="py-2.5 px-4">Start Time</th>
                      <th className="py-2.5 px-4">End Time</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-[13px]">
                    {slots.map((slot) => (
                      <tr key={slot.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {formatDayOfWeek(slot.day_of_week)}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-700 tabular-nums">
                          {formatTimeShort(slot.start_time)} UTC
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-700 tabular-nums">
                          {formatTimeShort(slot.end_time)} UTC
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <Button
                            variant="danger"
                            size="sm"
                            loading={deleteMutation.isPending}
                            onClick={() => deleteMutation.mutate(slot.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
