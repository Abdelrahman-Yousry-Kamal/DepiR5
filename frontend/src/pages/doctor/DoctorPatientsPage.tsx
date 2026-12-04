import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Pagination } from "../../components/ui/Pagination";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest } from "../../lib/api";
import { formatUtcDateTime, getInitials } from "../../lib/format";
import type { DoctorPatientSummary, PaginatedResponse } from "../../types/api";

export function DoctorPatientsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["doctor-patients", page, search],
    queryFn: () =>
      apiRequest<PaginatedResponse<DoctorPatientSummary>>("/api/doctors/me/patients", {
        params: {
          page,
          page_size: 10,
          search: search.trim() || undefined,
        },
      }),
  });

  return (
    <AppShell
      title="Assigned Patients"
      subtitle="Patients who have booked consultations with you."
    >
      <div className="space-y-4">
        <Card className="p-3">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search assigned patients by name or email..."
              className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-700 focus:outline-none"
            />
          </div>
        </Card>

        <Card>
          {query.isLoading ? (
            <LoadingState label="Loading assigned patients..." />
          ) : query.isError ? (
            <div className="p-4">
              <ErrorState onRetry={() => void query.refetch()} />
            </div>
          ) : !query.data?.items.length ? (
            <EmptyState
              title="No assigned patients"
              description="Patients appear here once they book an appointment with you."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Patient</th>
                      <th className="py-2.5 px-4">Contact</th>
                      <th className="py-2.5 px-4">Date of Birth</th>
                      <th className="py-2.5 px-4">Visits</th>
                      <th className="py-2.5 px-4">Last Appointment</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-[13px]">
                    {query.data.items.map((patient) => (
                      <tr key={patient.patient_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="h-7 w-7 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-semibold flex items-center justify-center shrink-0">
                              {getInitials(patient.full_name)}
                            </div>
                            <div>
                              <p className="font-medium text-slate-900">{patient.full_name}</p>
                              <p className="text-xs text-slate-500">{patient.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">
                          {patient.phone || "—"}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 tabular-nums">
                          {patient.date_of_birth || "—"}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700 tabular-nums">
                          {patient.total_appointments}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 tabular-nums">
                          {patient.last_appointment_at
                            ? formatUtcDateTime(patient.last_appointment_at)
                            : "—"}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <Link to={`/doctor/patients/${patient.patient_id}`}>
                            <Button variant="secondary" size="sm">
                              View details
                            </Button>
                          </Link>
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
    </AppShell>
  );
}
