import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Badge, statusTone } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest } from "../../lib/api";
import { formatUtcDateTime } from "../../lib/format";
import type { DoctorPatientDetail } from "../../types/api";

export function DoctorPatientDetailPage() {
  const { patientId } = useParams<{ patientId: string }>();

  const query = useQuery({
    queryKey: ["doctor-patient-detail", patientId],
    queryFn: () => apiRequest<DoctorPatientDetail>(`/api/doctors/me/patients/${patientId}`),
    enabled: Boolean(patientId),
  });

  return (
    <AppShell
      title={query.data ? query.data.full_name : "Patient Details"}
      subtitle={query.data?.email}
      actions={
        <Link to="/doctor/patients">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            All patients
          </Button>
        </Link>
      }
    >
      {query.isLoading ? (
        <LoadingState label="Loading patient chart..." />
      ) : query.isError || !query.data ? (
        <ErrorState
          message="You do not have access to this patient record or it was not found."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div className="space-y-5">
          <Card>
            <CardHeader title="Patient Demographics" />
            <div className="p-4 grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Full Name</p>
                <p className="font-medium text-slate-900 mt-0.5">{query.data.full_name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Date of Birth</p>
                <p className="font-medium text-slate-900 mt-0.5 tabular-nums">
                  {query.data.date_of_birth || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Phone</p>
                <p className="font-medium text-slate-900 mt-0.5">{query.data.phone || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Address</p>
                <p className="font-medium text-slate-900 mt-0.5">{query.data.address || "—"}</p>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Appointments with You"
              action={
                <Link to="/doctor/appointments">
                  <Button variant="secondary" size="sm">
                    Manage visits
                  </Button>
                </Link>
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    <th className="py-2 px-4">Scheduled (UTC)</th>
                    <th className="py-2 px-4">Duration</th>
                    <th className="py-2 px-4">Reason</th>
                    <th className="py-2 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {query.data.appointments.map((appt) => (
                    <tr key={appt.id}>
                      <td className="py-2.5 px-4 tabular-nums text-xs sm:text-sm">
                        {formatUtcDateTime(appt.scheduled_at)}
                      </td>
                      <td className="py-2.5 px-4 tabular-nums">{appt.duration} min</td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {appt.reason || "—"}
                      </td>
                      <td className="py-2.5 px-4">
                        <Badge tone={statusTone(appt.status)}>{appt.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader title="Consultation Notes" />
              <div className="divide-y divide-slate-200">
                {query.data.consultation_notes.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">No consultation notes recorded.</p>
                ) : (
                  query.data.consultation_notes.map((n) => (
                    <div key={n.id} className="p-4 space-y-1.5">
                      <p className="text-xs text-slate-400 tabular-nums">
                        {formatUtcDateTime(n.scheduled_at)}
                      </p>
                      <p className="text-sm text-slate-800 whitespace-pre-wrap">{n.notes}</p>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card>
              <CardHeader title="Prescriptions" />
              <div className="divide-y divide-slate-200">
                {query.data.prescriptions.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">No prescriptions issued.</p>
                ) : (
                  query.data.prescriptions.map((rx) => (
                    <div key={rx.id} className="p-4 space-y-2">
                      <p className="text-xs text-slate-400 tabular-nums">
                        Issued {formatUtcDateTime(rx.created_at)}
                      </p>
                      {rx.instructions && (
                        <p className="text-xs text-slate-600">{rx.instructions}</p>
                      )}
                      <ul className="divide-y divide-slate-200 border border-slate-200 rounded text-xs">
                        {rx.items.map((item) => (
                          <li key={item.id} className="px-2.5 py-1.5 flex justify-between">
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
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </AppShell>
  );
}
