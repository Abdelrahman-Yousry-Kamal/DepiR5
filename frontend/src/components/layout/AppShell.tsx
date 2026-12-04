import { useState, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  Calendar,
  CalendarClock,
  ClipboardList,
  Clock,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Settings,
  ShieldCheck,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../../lib/auth-context";
import { getInitials } from "../../lib/format";
import type { UserRole } from "../../types/api";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const ROLE_NAV: Record<UserRole, NavItem[]> = {
  patient: [
    { to: "/patient/dashboard", label: "Overview", icon: LayoutDashboard },
    { to: "/patient/doctors", label: "Find Doctors", icon: Stethoscope },
    { to: "/patient/appointments", label: "Appointments", icon: Calendar },
    { to: "/patient/records", label: "Medical Records", icon: FileText },
  ],
  doctor: [
    { to: "/doctor/dashboard", label: "Overview", icon: LayoutDashboard },
    { to: "/doctor/appointments", label: "Appointments", icon: Calendar },
    { to: "/doctor/availability", label: "Availability", icon: CalendarClock },
    { to: "/doctor/patients", label: "Patients", icon: Users },
    { to: "/doctor/notes", label: "Consultation Notes", icon: ClipboardList },
    { to: "/doctor/prescriptions", label: "Prescriptions", icon: Pill },
  ],
  admin: [
    { to: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
    { to: "/admin/verifications", label: "Verifications", icon: ShieldCheck },
    { to: "/admin/users", label: "Users", icon: Users },
    { to: "/admin/appointments", label: "Appointments", icon: Calendar },
  ],
};

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const navItems = ROLE_NAV[user.role];

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-sidebar border-r border-slate-200/90 w-[232px]">
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200/80">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-md bg-brand-700 text-white flex items-center justify-center shadow-control">
            <Activity className="h-3.5 w-3.5" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-semibold tracking-[-0.02em] text-slate-900">
              Carepoint
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              {user.role}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-slate-500 hover:text-slate-900 p-1"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto" aria-label="Sidebar">
        <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">
          Workspace
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `group flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] font-medium transition-colors border ${
                  isActive
                    ? "bg-white text-slate-900 border-slate-200/90 shadow-control"
                    : "border-transparent text-slate-600 hover:bg-slate-200/50 hover:text-slate-900"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-brand-700" : "text-slate-400 group-hover:text-slate-600"
                    }`}
                  />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}

        <div className="pt-3 mt-3 border-t border-slate-200/80">
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">
            Account
          </div>
          <NavLink
            to="/settings"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `group flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] font-medium transition-colors border ${
                isActive
                  ? "bg-white text-slate-900 border-slate-200/90 shadow-control"
                  : "border-transparent text-slate-600 hover:bg-slate-200/50 hover:text-slate-900"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Settings
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-brand-700" : "text-slate-400 group-hover:text-slate-600"
                  }`}
                />
                <span>Profile Settings</span>
              </>
            )}
          </NavLink>
        </div>
      </nav>

      <div className="p-3 border-t border-slate-200/80 bg-white/70 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-md bg-slate-100 border border-slate-200/90 text-slate-700 text-[11px] font-semibold flex items-center justify-center shrink-0">
            {getInitials(user.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-900 truncate">{user.full_name}</p>
            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-1.5 px-2.5 h-7 rounded-md border border-slate-200/90 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 shadow-control transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  const utcNow = new Date().toISOString().slice(11, 16);

  return (
    <div className="min-h-screen flex bg-canvas">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50">{sidebarContent}</aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200/90 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden text-slate-600 hover:text-slate-900 p-1.5 rounded-md border border-slate-200 bg-white"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-[15px] font-semibold text-slate-900 tracking-[-0.015em] truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-500 truncate hidden sm:block">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className="hidden md:inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-mono text-slate-500 tabular-nums"
              title="All consultation schedules operate in Coordinated Universal Time"
            >
              <Clock className="h-3 w-3 text-slate-400" />
              {utcNow} UTC
            </span>
            {actions}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 py-5 max-w-6xl w-full mx-auto animate-panel-swap">
          {children}
        </main>
      </div>
    </div>
  );
}
