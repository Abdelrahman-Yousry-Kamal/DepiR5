import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Badge, statusTone } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import { Pagination } from "../../components/ui/Pagination";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest } from "../../lib/api";
import { formatUtcDate, formatUtcTimeOnly } from "../../lib/format";
import type { Appointment, PaginatedResponse } from "../../types/api";

export function AdminAppointmentsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["admin-appointments", page, search, statusFilter],
    queryFn: () =>
      apiRequest<PaginatedResponse<Appointment>>("/api/admin/appointments", {
        params: {
          page,
          page_size: 12,
          status: statusFilter || undefined,
          search: search.trim() || undefined,
        },
      }),
  });

  return (
    <AppShell
      title="Appointment Management"
      subtitle="Platform-wide visibility into all scheduled, completed, and cancelled consultations."
    >
      <div className="space-y-4">
        <Card className="p-3.5">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-muted absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by patient name, doctor name, or specialty..."
                className="w-full rounded-[8px] border border-[#AFC4C0] bg-white pl-9 pr-3 h-10 text-sm text-ink placeholder:text-[#86999D] focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
            <select
              aria-label="Filter by appointment status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="sm:w-48 rounded-[8px] border border-[#AFC4C0] bg-white px-3 h-10 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            >
              <option value="">All statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </Card>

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
              description="No appointments match the current filter criteria."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-sage text-xs font-semibold text-muted">
                      <th className="py-3 px-4">Patient</th>
                      <th className="py-3 px-4">Clinician</th>
                      <th className="py-3 px-4">Date &amp; Time (UTC)</th>
                      <th className="py-3 px-4">Duration</th>
                      <th className="py-3 px-4">Reason</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-50 text-sm">
                    {query.data.items.map((appt) => (
                      <tr key={appt.id} className="hover:bg-brand-50/40 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-ink">{appt.patient.full_name}</p>
                          <p className="text-xs text-muted">{appt.patient.email}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-ink">{appt.doctor.full_name}</p>
                          <p className="text-xs text-muted">{appt.doctor.specialty}</p>
                        </td>
                        <td className="py-3 px-4 tabular-nums">
                          <p className="font-medium text-ink">
                            {formatUtcDate(appt.scheduled_at)}
                          </p>
                          <p className="text-xs text-muted">
                            {formatUtcTimeOnly(appt.scheduled_at)} UTC
                          </p>
                        </td>
                        <td className="py-3 px-4 text-muted tabular-nums">
                          {appt.duration} min
                        </td>
                        <td className="py-3 px-4 text-[13px] text-muted max-w-xs truncate">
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
