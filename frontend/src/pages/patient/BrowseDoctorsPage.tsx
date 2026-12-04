import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Calendar, Search } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Pagination } from "../../components/ui/Pagination";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest } from "../../lib/api";
import { formatDayOfWeek, formatTimeShort, getInitials } from "../../lib/format";
import type { DoctorPublic, PaginatedResponse } from "../../types/api";

export function BrowseDoctorsPage() {
  const [search, setSearch] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [page, setPage] = useState(1);

  const specialtiesQuery = useQuery({
    queryKey: ["doctor-specialties"],
    queryFn: () => apiRequest<string[]>("/api/doctors/specialties"),
  });

  const doctorsQuery = useQuery({
    queryKey: ["doctors", page, search, specialty],
    queryFn: () =>
      apiRequest<PaginatedResponse<DoctorPublic>>("/api/doctors", {
        params: {
          page,
          page_size: 10,
          search: search.trim() || undefined,
          specialty: specialty || undefined,
        },
      }),
  });

  return (
    <AppShell
      title="Find Doctors"
      subtitle="Browse verified clinicians by specialty and view weekly UTC availability."
    >
      <div className="space-y-4">
        <Card className="p-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by doctor name, specialty, or clinical focus..."
                className="w-full rounded-md border border-slate-300/90 bg-white pl-9 pr-3 h-9 text-[13px] text-slate-900 placeholder:text-slate-400 shadow-[0_1px_2px_rgba(16,24,40,0.03)] focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15"
              />
            </div>
            <select
              aria-label="Filter by specialty"
              value={specialty}
              onChange={(e) => {
                setSpecialty(e.target.value);
                setPage(1);
              }}
              className="sm:w-56 rounded-md border border-slate-300/90 bg-white px-3 h-9 text-[13px] text-slate-900 shadow-[0_1px_2px_rgba(16,24,40,0.03)] focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15"
            >
              <option value="">All specialties</option>
              {(specialtiesQuery.data ?? []).map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </div>
        </Card>

        <Card>
          {doctorsQuery.isLoading ? (
            <LoadingState label="Searching verified doctors..." />
          ) : doctorsQuery.isError ? (
            <div className="p-4">
              <ErrorState
                message="Failed to load doctors directory."
                onRetry={() => void doctorsQuery.refetch()}
              />
            </div>
          ) : !doctorsQuery.data?.items.length ? (
            <EmptyState
              title="No matching doctors found"
              description="Try clearing your search query or choosing another specialty."
              action={
                (search || specialty) && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearch("");
                      setSpecialty("");
                      setPage(1);
                    }}
                  >
                    Clear filters
                  </Button>
                )
              }
            />
          ) : (
            <>
              <div className="divide-y divide-slate-200/80">
                {doctorsQuery.data.items.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-md bg-brand-50 border border-brand-200/80 text-brand-700 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                        {getInitials(doc.full_name)}
                      </div>
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/patient/doctors/${doc.id}`}
                            className="text-sm font-semibold text-slate-900 hover:text-brand-700"
                          >
                            {doc.full_name}
                          </Link>
                          <Badge tone="info" dot={false}>
                            {doc.specialty}
                          </Badge>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {doc.license_number}
                          </span>
                        </div>
                        {doc.bio && (
                          <p className="text-xs text-slate-600 line-clamp-2 max-w-2xl leading-relaxed">
                            {doc.bio}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {doc.availability_slots.length === 0 ? (
                            <span className="text-xs text-slate-400">
                              No weekly hours published yet
                            </span>
                          ) : (
                            doc.availability_slots.slice(0, 4).map((slot) => (
                              <span
                                key={slot.id}
                                className="inline-flex items-center rounded border border-slate-200/90 bg-slate-50 px-2 py-0.5 text-[11px] font-mono text-slate-600 tabular-nums"
                              >
                                {formatDayOfWeek(slot.day_of_week).slice(0, 3)}{" "}
                                {formatTimeShort(slot.start_time)}–{formatTimeShort(slot.end_time)}
                              </span>
                            ))
                          )}
                          {doc.availability_slots.length > 4 && (
                            <span className="text-[11px] text-slate-500 self-center">
                              +{doc.availability_slots.length - 4} more
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pl-12 md:pl-0">
                      <Link to={`/patient/doctors/${doc.id}`}>
                        <Button variant="secondary" size="sm">
                          Profile
                          <ArrowRight className="h-3 w-3" />
                        </Button>
                      </Link>
                      <Link to={`/patient/doctors/${doc.id}/book`}>
                        <Button size="sm">
                          <Calendar className="h-3.5 w-3.5" />
                          Book
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
              <Pagination
                page={doctorsQuery.data.page}
                totalPages={doctorsQuery.data.total_pages}
                total={doctorsQuery.data.total}
                onPageChange={setPage}
              />
            </>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
