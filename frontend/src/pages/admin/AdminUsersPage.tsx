import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { AppShell } from "../../components/layout/AppShell";
import { Badge, statusTone } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Pagination } from "../../components/ui/Pagination";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/States";
import { apiRequest, ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth-context";
import { formatUtcDate, getInitials } from "../../lib/format";
import { useToast } from "../../lib/toast-context";
import type { AdminUser, PaginatedResponse } from "../../types/api";

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["admin-users", page, search, roleFilter],
    queryFn: () =>
      apiRequest<PaginatedResponse<AdminUser>>("/api/admin/users", {
        params: {
          page,
          page_size: 12,
          role: roleFilter || undefined,
          search: search.trim() || undefined,
        },
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ userId, isActive }: { userId: string; isActive: boolean }) =>
      apiRequest<AdminUser>(`/api/admin/users/${userId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: isActive }),
      }),
    onSuccess: (updated) => {
      notify(
        `Account ${updated.is_active ? "activated" : "deactivated"} for ${updated.full_name}.`,
        "success"
      );
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : "Failed to update account status.", "error");
    },
  });

  return (
    <AppShell
      title="User Management"
      subtitle="Inspect registered accounts across roles and activate or deactivate platform access."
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
                placeholder="Search by full name or email..."
                className="w-full rounded-[8px] border border-[#AFC4C0] bg-white pl-9 pr-3 h-10 text-sm text-ink placeholder:text-[#86999D] focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="sm:w-44 rounded-[8px] border border-[#AFC4C0] bg-white px-3 h-10 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            >
              <option value="">All roles</option>
              <option value="patient">Patients</option>
              <option value="doctor">Doctors</option>
              <option value="admin">Admins</option>
            </select>
          </div>
        </Card>

        <Card>
          {query.isLoading ? (
            <LoadingState label="Loading users..." />
          ) : query.isError ? (
            <div className="p-4">
              <ErrorState onRetry={() => void query.refetch()} />
            </div>
          ) : !query.data?.items.length ? (
            <EmptyState
              title="No matching users"
              description="No accounts match your search or role filters."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-sage text-xs font-semibold text-muted">
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Clinical Info</th>
                      <th className="py-3 px-4">Joined</th>
                      <th className="py-3 px-4">Account Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-50 text-sm">
                    {query.data.items.map((u) => {
                      const isSelf = currentUser?.id === u.id;
                      return (
                        <tr key={u.id} className="hover:bg-brand-50/40 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="h-8 w-8 rounded-full bg-brand-100 text-brand-700 font-display text-xs font-bold flex items-center justify-center shrink-0">
                                {getInitials(u.full_name)}
                              </div>
                              <div>
                                <p className="font-semibold text-ink">{u.full_name}</p>
                                <p className="text-xs text-muted">{u.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <Badge tone="neutral" dot={false}>
                              {u.role}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-xs text-muted">
                            {u.role === "doctor" ? (
                              <div className="flex items-center gap-1.5">
                                <span>{u.specialty}</span>
                                {u.verification_status && (
                                  <Badge tone={statusTone(u.verification_status)}>
                                    {u.verification_status}
                                  </Badge>
                                )}
                              </div>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-muted tabular-nums">
                            {formatUtcDate(u.created_at)}
                          </td>
                          <td className="py-2.5 px-4">
                            <Badge tone={u.is_active ? "success" : "danger"}>
                              {u.is_active ? "active" : "inactive"}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {isSelf ? (
                              <span className="text-[11px] text-slate-400 font-medium">
                                Current session
                              </span>
                            ) : (
                              <Button
                                variant={u.is_active ? "danger" : "secondary"}
                                size="sm"
                                loading={statusMutation.isPending}
                                onClick={() =>
                                  statusMutation.mutate({
                                    userId: u.id,
                                    isActive: !u.is_active,
                                  })
                                }
                              >
                                {u.is_active ? "Deactivate" : "Activate"}
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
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
