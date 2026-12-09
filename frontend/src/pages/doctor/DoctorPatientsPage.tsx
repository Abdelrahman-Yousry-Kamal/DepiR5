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
        <Card className="p-3.5">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 text-muted absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search assigned patients by name or email..."
              className="w-full rounded-[8px] border border-[#AFC4C0] bg-white pl-9 pr-3 h-10 text-sm text-ink placeholder:text-[#86999D] focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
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
                    <tr className="border-b border-sage text-xs font-semibold text-muted">
                      <th className="py-3 px-4">Patient</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4">Date of Birth</th>
                      <th className="py-3 px-4">Visits</th>
                      <th className="py-3 px-4">Last Appointment</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-50 text-sm">
                    {query.data.items.map((patient) => (
                      <tr key={patient.patient_id} className="hover:bg-brand-50/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-brand-100 text-brand-700 font-display text-xs font-bold flex items-center justify-center shrink-0">
                              {getInitials(patient.full_name)}
                            </div>
                            <div>
                              <p className="font-semibold text-ink">{patient.full_name}</p>
                              <p className="text-xs text-muted">{patient.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-muted">
                          {patient.phone || "—"}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted tabular-nums">
                          {patient.date_of_birth || "—"}
                        </td>
                        <td className="py-3 px-4 font-semibold text-brand-800 tabular-nums">
                          {patient.total_appointments}
                        </td>
                        <td className="py-3 px-4 text-xs text-muted tabular-nums">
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
