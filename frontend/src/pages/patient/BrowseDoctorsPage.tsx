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
                placeholder="Search by doctor name, specialty, or clinical focus..."
                className="w-full rounded-[8px] border border-[#AFC4C0] bg-white pl-9 pr-3 h-10 text-sm text-ink placeholder:text-[#86999D] focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
            <select
              aria-label="Filter by specialty"
              value={specialty}
              onChange={(e) => {
                setSpecialty(e.target.value);
                setPage(1);
              }}
              className="sm:w-56 rounded-[8px] border border-[#AFC4C0] bg-white px-3 h-10 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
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
              <div className="divide-y divide-brand-50">
                {doctorsQuery.data.items.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-brand-50/40 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="h-11 w-11 rounded-full bg-brand-100 text-brand-700 font-display text-sm font-bold flex items-center justify-center shrink-0">
                        {getInitials(doc.full_name)}
                      </div>
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/patient/doctors/${doc.id}`}
                            className="font-display text-base font-bold text-ink hover:text-brand-700"
                          >
                            {doc.full_name}
                          </Link>
                          <Badge tone="info" dot={false}>
                            {doc.specialty}
                          </Badge>
                          <Badge tone="success" dot={false}>
                            verified
                          </Badge>
                          <span className="text-xs text-muted font-mono">
                            {doc.license_number}
                          </span>
                        </div>
                        {doc.bio && (
                          <p className="text-[13px] text-muted line-clamp-2 max-w-2xl leading-relaxed">
                            {doc.bio}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {doc.availability_slots.length === 0 ? (
                            <span className="text-xs text-muted">
                              No weekly hours published yet
                            </span>
                          ) : (
                            doc.availability_slots.slice(0, 4).map((slot) => (
                              <span
                                key={slot.id}
                                className="inline-flex items-center rounded-md bg-brand-100/70 px-2 py-0.5 text-xs font-semibold text-brand-700 tabular-nums"
                              >
                                {formatDayOfWeek(slot.day_of_week).slice(0, 3)}{" "}
                                {formatTimeShort(slot.start_time)}–{formatTimeShort(slot.end_time)}
                              </span>
                            ))
                          )}
                          {doc.availability_slots.length > 4 && (
                            <span className="text-xs text-muted self-center">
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
