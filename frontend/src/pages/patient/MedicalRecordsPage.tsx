import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "../../components/layout/AppShell";
import { Card } from "../../components/ui/Card";
import { Pagination } from "../../components/ui/Pagination";
import { PillTabs } from "../../components/ui/PillTabs";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest } from "../../lib/api";
import { formatUtcDateTime } from "../../lib/format";
import type { ConsultationNote, PaginatedResponse, Prescription } from "../../types/api";

export function MedicalRecordsPage() {
  const [tab, setTab] = useState<"prescriptions" | "notes">("prescriptions");
  const [rxPage, setRxPage] = useState(1);
  const [notesPage, setNotesPage] = useState(1);

  const rxQuery = useQuery({
    queryKey: ["consultations", "prescriptions", rxPage],
    queryFn: () =>
      apiRequest<PaginatedResponse<Prescription>>("/api/consultations/prescriptions", {
        params: { page: rxPage, page_size: 10 },
      }),
    enabled: tab === "prescriptions",
  });

  const notesQuery = useQuery({
    queryKey: ["consultations", "notes", notesPage],
    queryFn: () =>
      apiRequest<PaginatedResponse<ConsultationNote>>("/api/consultations/notes", {
        params: { page: notesPage, page_size: 10 },
      }),
    enabled: tab === "notes",
  });

  return (
    <AppShell
      title="Medical Records"
      subtitle="View your personal consultation notes and active or past prescriptions."
    >
      <div className="space-y-4">
        <PillTabs
          options={[
            { label: "Prescriptions", value: "prescriptions" },
            { label: "Consultation Notes", value: "notes" },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === "prescriptions" ? (
          <Card>
            {rxQuery.isLoading ? (
              <LoadingState label="Loading prescriptions..." />
            ) : rxQuery.isError ? (
              <div className="p-4">
                <ErrorState onRetry={() => void rxQuery.refetch()} />
              </div>
            ) : !rxQuery.data?.items.length ? (
              <EmptyState
                title="No prescriptions found"
                description="Prescriptions issued after completed consultations will appear here."
              />
            ) : (
              <>
                <div className="divide-y divide-brand-50">
                  {rxQuery.data.items.map((rx) => (
                    <div key={rx.id} className="p-4 sm:p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-display text-sm font-bold text-ink">
                            Prescribed by {rx.doctor_name}
                          </p>
                          <p className="text-xs text-muted">
                            Visit: {formatUtcDateTime(rx.scheduled_at)}
                          </p>
                        </div>
                        <span className="text-xs text-muted tabular-nums">
                          Issued {formatUtcDateTime(rx.created_at)}
                        </span>
                      </div>

                      {rx.instructions && (
                        <p className="text-[13px] text-ink bg-brand-50 border border-sage rounded-[8px] px-3.5 py-2.5">
                          <span className="font-semibold text-brand-700">Instructions:</span>{" "}
                          {rx.instructions}
                        </p>
                      )}

                      <div className="overflow-x-auto border border-sage rounded-[8px]">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-brand-50 border-b border-sage text-muted font-semibold">
                              <th className="py-2 px-3">Medication</th>
                              <th className="py-2 px-3">Dosage</th>
                              <th className="py-2 px-3">Frequency</th>
                              <th className="py-2 px-3">Duration</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-brand-50">
                            {rx.items.map((item) => (
                              <tr key={item.id}>
                                <td className="py-2.5 px-3 font-semibold text-ink">
                                  {item.medication}
                                </td>
                                <td className="py-2.5 px-3 text-ink">{item.dosage}</td>
                                <td className="py-2.5 px-3 text-muted">{item.frequency}</td>
                                <td className="py-2.5 px-3 text-muted">{item.duration}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
                <Pagination
                  page={rxQuery.data.page}
                  totalPages={rxQuery.data.total_pages}
                  total={rxQuery.data.total}
                  onPageChange={setRxPage}
                />
              </>
            )}
          </Card>
        ) : (
          <Card>
            {notesQuery.isLoading ? (
              <LoadingState label="Loading consultation notes..." />
            ) : notesQuery.isError ? (
              <div className="p-4">
                <ErrorState onRetry={() => void notesQuery.refetch()} />
              </div>
            ) : !notesQuery.data?.items.length ? (
              <EmptyState
                title="No consultation notes"
                description="Clinical notes documented by your physicians will appear here."
              />
            ) : (
              <>
                <div className="divide-y divide-brand-50">
                  {notesQuery.data.items.map((note) => (
                    <div key={note.id} className="p-4 sm:p-5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-display text-sm font-bold text-ink">
                          {note.doctor_name}
                        </p>
                        <span className="text-xs text-muted tabular-nums">
                          {formatUtcDateTime(note.scheduled_at)}
                        </span>
                      </div>
                      <p className="text-sm text-ink whitespace-pre-wrap leading-relaxed">
                        {note.notes}
                      </p>
                    </div>
                  ))}
                </div>
                <Pagination
                  page={notesQuery.data.page}
                  totalPages={notesQuery.data.total_pages}
                  total={notesQuery.data.total}
                  onPageChange={setNotesPage}
                />
              </>
            )}
          </Card>
        )}
      </div>
    </AppShell>
  );
}
