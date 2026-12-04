import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Badge, statusTone } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Pagination } from "../../components/ui/Pagination";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest, ApiError } from "../../lib/api";
import { formatUtcDate, getInitials } from "../../lib/format";
import { useToast } from "../../lib/toast-context";
import type { AdminUser, PaginatedResponse } from "../../types/api";

export function AdminVerificationPage() {
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [page, setPage] = useState(1);
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["admin-users", "doctors", page, statusFilter],
    queryFn: () =>
      apiRequest<PaginatedResponse<AdminUser>>("/api/admin/users", {
        params: {
          role: "doctor",
          verification_status: statusFilter || undefined,
          page,
          page_size: 10,
        },
      }),
  });

  const verifyMutation = useMutation({
    mutationFn: ({
      doctorId,
      status,
    }: {
      doctorId: string;
      status: "approved" | "rejected";
    }) =>
      apiRequest<AdminUser>(`/api/admin/doctors/${doctorId}/verification`, {
        method: "PATCH",
        body: JSON.stringify({ verification_status: status }),
      }),
    onSuccess: (_data, vars) => {
      notify(`Doctor status updated to ${vars.status}.`, "success");
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Could not update verification.", "error");
    },
  });

  return (
    <AppShell
      title="Doctor Verification"
      subtitle="Approve or reject clinician registrations based on medical license verification."
    >
      <div className="space-y-4">
        <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
          {[
            { label: "Pending", value: "pending" },
            { label: "Approved", value: "approved" },
            { label: "Rejected", value: "rejected" },
            { label: "All Doctors", value: "" },
          ].map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={`px-3 py-1 rounded font-medium ${
                statusFilter === tab.value
                  ? "bg-brand-700 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Card>
          {query.isLoading ? (
            <LoadingState label="Loading clinician applications..." />
          ) : query.isError ? (
            <div className="p-4">
              <ErrorState onRetry={() => void query.refetch()} />
            </div>
          ) : !query.data?.items.length ? (
            <EmptyState
              title="No clinicians match this filter"
              description="Switch filters to inspect other verification statuses."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-medium uppercase tracking-[0.04em] text-slate-500">
                      <th className="py-2.5 px-4">Clinician</th>
                      <th className="py-2.5 px-4">Specialty</th>
                      <th className="py-2.5 px-4">License Number</th>
                      <th className="py-2.5 px-4">Registered</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-[13px]">
                    {query.data.items.map((doc) => (
                      <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="h-7 w-7 rounded bg-brand-50 border border-brand-200/70 text-brand-700 text-[11px] font-semibold flex items-center justify-center shrink-0">
                              {getInitials(doc.full_name)}
                            </div>
                            <div>
                              <p className="font-medium text-slate-900">{doc.full_name}</p>
                              <p className="text-xs text-slate-500">{doc.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{doc.specialty}</td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                          {doc.license_number}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-500 tabular-nums">
                          {formatUtcDate(doc.created_at)}
                        </td>
                        <td className="py-2.5 px-4">
                          {doc.verification_status && (
                            <Badge tone={statusTone(doc.verification_status)}>
                              {doc.verification_status}
                            </Badge>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {doc.doctor_id && (
                            <div className="inline-flex items-center gap-1.5">
                              {doc.verification_status !== "approved" && (
                                <Button
                                  size="sm"
                                  loading={verifyMutation.isPending}
                                  onClick={() =>
                                    verifyMutation.mutate({
                                      doctorId: doc.doctor_id!,
                                      status: "approved",
                                    })
                                  }
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Approve
                                </Button>
                              )}
                              {doc.verification_status !== "rejected" && (
                                <Button
                                  variant="danger"
                                  size="sm"
                                  loading={verifyMutation.isPending}
                                  onClick={() =>
                                    verifyMutation.mutate({
                                      doctorId: doc.doctor_id!,
                                      status: "rejected",
                                    })
                                  }
                                >
                                  <X className="h-3.5 w-3.5" />
                                  Reject
                                </Button>
                              )}
                            </div>
                          )}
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
