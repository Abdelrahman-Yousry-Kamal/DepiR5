import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Calendar, Check, Clock } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Textarea } from "../../components/ui/Textarea";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest, ApiError } from "../../lib/api";
import {
  formatDayOfWeek,
  formatTimeShort,
  formatUtcDate,
  formatUtcTimeOnly,
  getInitials,
  getTodayUtcDateInput,
  getTomorrowUtcDateInput,
} from "../../lib/format";
import { useToast } from "../../lib/toast-context";
import type { Appointment, DoctorPublic, DoctorSlot } from "../../types/api";

export function BookAppointmentPage() {
  const { doctorId } = useParams<{ doctorId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [selectedDate, setSelectedDate] = useState<string>(getTomorrowUtcDateInput);
  const [duration, setDuration] = useState<number>(30);
  const [selectedSlot, setSelectedSlot] = useState<string>("");
  const [reason, setReason] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);

  const doctorQuery = useQuery({
    queryKey: ["doctor", doctorId],
    queryFn: () => apiRequest<DoctorPublic>(`/api/doctors/${doctorId}`),
    enabled: Boolean(doctorId),
  });

  const slotsQuery = useQuery({
    queryKey: ["doctor-slots", doctorId, selectedDate, duration],
    queryFn: () =>
      apiRequest<DoctorSlot[]>(`/api/doctors/${doctorId}/slots`, {
        params: { date: selectedDate, duration },
      }),
    enabled: Boolean(doctorId && selectedDate),
  });

  const bookMutation = useMutation({
    mutationFn: () =>
      apiRequest<Appointment>("/api/appointments", {
        method: "POST",
        body: JSON.stringify({
          doctor_id: doctorId,
          scheduled_at: selectedSlot,
          duration,
          reason: reason.trim() || undefined,
        }),
      }),
    onSuccess: () => {
      notify("Appointment confirmed.", "success");
      void queryClient.invalidateQueries({ queryKey: ["appointments"] });
      void queryClient.invalidateQueries({ queryKey: ["doctor-slots", doctorId] });
      navigate("/patient/appointments");
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : "Booking failed.";
      setFormError(msg);
      notify(msg, "error");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedSlot) {
      setFormError("Please select an available time slot.");
      return;
    }
    bookMutation.mutate();
  };

  const slots = slotsQuery.data ?? [];
  const morningSlots = slots.filter(
    (s) => Number(formatUtcTimeOnly(s.start_time).slice(0, 2)) < 12
  );
  const afternoonSlots = slots.filter(
    (s) => Number(formatUtcTimeOnly(s.start_time).slice(0, 2)) >= 12
  );

  const renderSlotGroup = (label: string, groupSlots: DoctorSlot[]) => {
    if (groupSlots.length === 0) return null;
    return (
      <div className="space-y-1.5">
        <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-slate-400">
          {label}
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
          {groupSlots.map((slot) => {
            const isSelected = selectedSlot === slot.start_time;
            return (
              <button
                key={slot.start_time}
                type="button"
                disabled={!slot.available}
                onClick={() => setSelectedSlot(slot.start_time)}
                className={`flex items-center justify-center gap-1 rounded-md border px-2.5 h-8 text-xs font-medium font-mono tabular-nums transition-colors ${
                  !slot.available
                    ? "border-slate-200 bg-slate-100/80 text-slate-400 cursor-not-allowed line-through"
                    : isSelected
                      ? "border-brand-700 bg-brand-700 text-white shadow-control"
                      : "border-slate-300/90 bg-white text-slate-700 hover:border-brand-700 hover:text-brand-700 shadow-[0_1px_2px_rgba(16,24,40,0.03)]"
                }`}
              >
                {isSelected ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                {formatUtcTimeOnly(slot.start_time)}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <AppShell
      title="Book Appointment"
      subtitle="Select a date and available UTC consultation slot."
      actions={
        <Link to={doctorId ? `/patient/doctors/${doctorId}` : "/patient/doctors"}>
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
        </Link>
      }
    >
      {doctorQuery.isLoading ? (
        <LoadingState label="Loading clinician schedule..." />
      ) : doctorQuery.isError || !doctorQuery.data ? (
        <ErrorState
          message="Could not load clinician details."
          onRetry={() => void doctorQuery.refetch()}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader
                title={`Schedule with ${doctorQuery.data.full_name}`}
                description={`${doctorQuery.data.specialty} · All appointment slots operate in UTC.`}
              />
              <form onSubmit={handleSubmit} className="p-4 space-y-5">
                {formError && (
                  <div className="rounded-md border border-red-200 bg-red-50/90 px-3 py-2 text-xs text-red-700 font-medium">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Consultation Date (UTC)"
                    type="date"
                    min={getTodayUtcDateInput()}
                    value={selectedDate}
                    onChange={(e) => {
                      setSelectedDate(e.target.value);
                      setSelectedSlot("");
                    }}
                  />
                  <Select
                    label="Duration"
                    value={String(duration)}
                    onChange={(e) => {
                      setDuration(Number(e.target.value));
                      setSelectedSlot("");
                    }}
                  >
                    <option value="30">30 minutes</option>
                    <option value="45">45 minutes</option>
                    <option value="60">60 minutes</option>
                  </Select>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-slate-700">
                      Available Time Slots (UTC)
                    </label>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {slots.filter((s) => s.available).length} open
                    </span>
                  </div>

                  {slotsQuery.isLoading ? (
                    <LoadingState label="Checking availability..." />
                  ) : slotsQuery.isError ? (
                    <ErrorState
                      message="Failed to fetch slots for this date."
                      onRetry={() => void slotsQuery.refetch()}
                    />
                  ) : slots.length === 0 ? (
                    <div className="border border-dashed border-slate-300 rounded-md p-6 text-center bg-slate-50/50">
                      <p className="text-xs text-slate-600">
                        No availability hours configured for this weekday. Choose another date from the weekly schedule.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {renderSlotGroup("Morning (UTC)", morningSlots)}
                      {renderSlotGroup("Afternoon (UTC)", afternoonSlots)}
                    </div>
                  )}
                </div>

                <Textarea
                  label="Reason for visit (optional)"
                  rows={3}
                  placeholder="Briefly describe symptoms, questions, or follow-up details..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />

                <div className="pt-3 border-t border-slate-200/80 flex items-center justify-end gap-2">
                  <Link to={`/patient/doctors/${doctorQuery.data.id}`}>
                    <Button type="button" variant="secondary">
                      Cancel
                    </Button>
                  </Link>
                  <Button type="submit" loading={bookMutation.isPending} disabled={!selectedSlot}>
                    <Calendar className="h-3.5 w-3.5" />
                    Confirm appointment
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader title="Booking Summary" />
              <div className="p-4 space-y-3 text-xs">
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200/80">
                  <div className="h-8 w-8 rounded-md bg-brand-50 border border-brand-200/80 text-brand-700 text-xs font-semibold flex items-center justify-center shrink-0">
                    {getInitials(doctorQuery.data.full_name)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-slate-900 truncate">
                      {doctorQuery.data.full_name}
                    </p>
                    <Badge tone="info" dot={false}>
                      {doctorQuery.data.specialty}
                    </Badge>
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {selectedDate ? formatUtcDate(`${selectedDate}T00:00:00Z`) : "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Time (UTC)</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {selectedSlot ? `${formatUtcTimeOnly(selectedSlot)} UTC` : "Not selected"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Duration</span>
                  <span className="font-medium text-slate-900 tabular-nums">{duration} min</span>
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader title="Weekly Schedule" />
              <div className="p-4">
                {doctorQuery.data.availability_slots.length === 0 ? (
                  <EmptyState
                    title="No availability"
                    description="No weekly hours configured."
                  />
                ) : (
                  <div className="divide-y divide-slate-200/80 border border-slate-200/90 rounded-md">
                    {doctorQuery.data.availability_slots.map((slot) => (
                      <div
                        key={slot.id}
                        className="px-3 py-2 flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-slate-800">
                          {formatDayOfWeek(slot.day_of_week)}
                        </span>
                        <span className="text-slate-600 tabular-nums font-mono">
                          {formatTimeShort(slot.start_time)}–{formatTimeShort(slot.end_time)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
}
