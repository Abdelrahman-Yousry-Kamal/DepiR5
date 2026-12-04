import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "../../components/layout/AppShell";
import { Card } from "../../components/ui/Card";
import { Pagination } from "../../components/ui/Pagination";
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
        <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTab("prescriptions")}
            className={`px-3 py-1.5 rounded font-medium ${
              tab === "prescriptions"
                ? "bg-brand-700 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Prescriptions
          </button>
          <button
            type="button"
            onClick={() => setTab("notes")}
            className={`px-3 py-1.5 rounded font-medium ${
              tab === "notes"
                ? "bg-brand-700 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Consultation Notes
          </button>
        </div>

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
                <div className="divide-y divide-slate-200">
                  {rxQuery.data.items.map((rx) => (
                    <div key={rx.id} className="p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            Prescribed by {rx.doctor_name}
                          </p>
                          <p className="text-xs text-slate-500">
                            Visit: {formatUtcDateTime(rx.scheduled_at)}
                          </p>
                        </div>
                        <span className="text-xs text-slate-400 tabular-nums">
                          Issued {formatUtcDateTime(rx.created_at)}
                        </span>
                      </div>

                      {rx.instructions && (
                        <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded px-3 py-2">
                          <span className="font-medium">Instructions:</span> {rx.instructions}
                        </p>
                      )}

                      <div className="overflow-x-auto border border-slate-200 rounded-md">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                              <th className="py-2 px-3">Medication</th>
                              <th className="py-2 px-3">Dosage</th>
                              <th className="py-2 px-3">Frequency</th>
                              <th className="py-2 px-3">Duration</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {rx.items.map((item) => (
                              <tr key={item.id}>
                                <td className="py-2 px-3 font-medium text-slate-900">
                                  {item.medication}
                                </td>
                                <td className="py-2 px-3 text-slate-700">{item.dosage}</td>
                                <td className="py-2 px-3 text-slate-700">{item.frequency}</td>
                                <td className="py-2 px-3 text-slate-700">{item.duration}</td>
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
                <div className="divide-y divide-slate-200">
                  {notesQuery.data.items.map((note) => (
                    <div key={note.id} className="p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {note.doctor_name}
                        </p>
                        <span className="text-xs text-slate-500 tabular-nums">
                          {formatUtcDateTime(note.scheduled_at)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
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
