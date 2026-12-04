import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Calendar, CheckCircle2, Phone } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest } from "../../lib/api";
import { formatDayOfWeek, formatTimeShort } from "../../lib/format";
import type { DoctorPublic } from "../../types/api";

export function DoctorProfilePage() {
  const { doctorId } = useParams<{ doctorId: string }>();

  const doctorQuery = useQuery({
    queryKey: ["doctor", doctorId],
    queryFn: () => apiRequest<DoctorPublic>(`/api/doctors/${doctorId}`),
    enabled: Boolean(doctorId),
  });

  return (
    <AppShell
      title={doctorQuery.data ? doctorQuery.data.full_name : "Doctor Profile"}
      subtitle={doctorQuery.data?.specialty}
      actions={
        <div className="flex items-center gap-2">
          <Link to="/patient/doctors">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to directory
            </Button>
          </Link>
          {doctorQuery.data && (
            <Link to={`/patient/doctors/${doctorQuery.data.id}/book`}>
              <Button size="sm">
                <Calendar className="h-3.5 w-3.5" />
                Book appointment
              </Button>
            </Link>
          )}
        </div>
      }
    >
      {doctorQuery.isLoading ? (
        <LoadingState label="Loading clinician profile..." />
      ) : doctorQuery.isError || !doctorQuery.data ? (
        <ErrorState
          message="Could not find this verified doctor profile."
          onRetry={() => void doctorQuery.refetch()}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card className="lg:col-span-2">
            <CardHeader title="Clinical Overview" />
            <div className="p-4 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="info" dot={false}>
                  {doctorQuery.data.specialty}
                </Badge>
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50/90 border border-emerald-200/90 rounded px-2 py-0.5 font-medium">
                  <CheckCircle2 className="h-3 w-3" />
                  Verified Clinician
                </span>
                <span className="text-xs text-slate-500 font-mono">
                  License: {doctorQuery.data.license_number}
                </span>
              </div>

              <div>
                <h3 className="text-xs font-medium uppercase tracking-wider text-slate-500 mb-1">
                  Biography
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {doctorQuery.data.bio || "No biography provided."}
                </p>
              </div>

              {doctorQuery.data.phone && (
                <div className="pt-2 border-t border-slate-200 flex items-center gap-2 text-xs text-slate-600">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span>Clinic contact: {doctorQuery.data.phone}</span>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Weekly Availability"
              description="Standard consultation hours (UTC)."
            />
            {doctorQuery.data.availability_slots.length === 0 ? (
              <EmptyState
                title="No schedule published"
                description="This clinician has not added weekly hours yet."
              />
            ) : (
              <div className="divide-y divide-slate-200">
                {doctorQuery.data.availability_slots.map((slot) => (
                  <div
                    key={slot.id}
                    className="px-4 py-2.5 flex items-center justify-between text-sm"
                  >
                    <span className="font-medium text-slate-800">
                      {formatDayOfWeek(slot.day_of_week)}
                    </span>
                    <span className="text-xs text-slate-600 tabular-nums font-mono">
                      {formatTimeShort(slot.start_time)} – {formatTimeShort(slot.end_time)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
