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
        <Card className="p-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by patient name, doctor name, or specialty..."
                className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-700 focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter by appointment status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="sm:w-48 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700"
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
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
                      <th className="py-2.5 px-4">Patient</th>
                      <th className="py-2.5 px-4">Clinician</th>
                      <th className="py-2.5 px-4">Date &amp; Time (UTC)</th>
                      <th className="py-2.5 px-4">Duration</th>
                      <th className="py-2.5 px-4">Reason</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-[13px]">
                    {query.data.items.map((appt) => (
                      <tr key={appt.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4">
                          <p className="font-medium text-slate-900">{appt.patient.full_name}</p>
                          <p className="text-xs text-slate-500">{appt.patient.email}</p>
                        </td>
                        <td className="py-2.5 px-4">
                          <p className="font-medium text-slate-900">{appt.doctor.full_name}</p>
                          <p className="text-xs text-slate-500">{appt.doctor.specialty}</p>
                        </td>
                        <td className="py-2.5 px-4 tabular-nums">
                          <p className="font-medium text-slate-800">
                            {formatUtcDate(appt.scheduled_at)}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatUtcTimeOnly(appt.scheduled_at)} UTC
                          </p>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 tabular-nums">
                          {appt.duration} min
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600 max-w-xs truncate">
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
