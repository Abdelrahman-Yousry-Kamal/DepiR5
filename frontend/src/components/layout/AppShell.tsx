import { useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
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
import { BrandMark } from "../ui/BrandMark";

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
    <div className="flex flex-col h-full bg-sidebar border-r border-sage w-[236px]">
      <div className="h-16 px-4 flex items-center justify-between border-b border-sage">
        <Link to="/" className="group">
          <BrandMark size="sm" roleTag={user.role} />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-muted hover:text-ink p-1 rounded-[8px] hover:bg-brand-50"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Sidebar">
        <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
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
                `group flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-[14px] font-medium transition-colors ${
                  isActive
                    ? "bg-brand-700 text-white shadow-control"
                    : "text-muted hover:bg-brand-50 hover:text-ink"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-white" : "text-muted group-hover:text-brand-700"
                    }`}
                  />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}

        <div className="pt-4 mt-4 border-t border-sage">
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
            Account
          </div>
          <NavLink
            to="/settings"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `group flex items-center gap-2.5 px-3 py-2 rounded-[8px] text-[14px] font-medium transition-colors ${
                isActive
                  ? "bg-brand-700 text-white shadow-control"
                  : "text-muted hover:bg-brand-50 hover:text-ink"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Settings
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-white" : "text-muted group-hover:text-brand-700"
                  }`}
                />
                <span>Profile Settings</span>
              </>
            )}
          </NavLink>
        </div>
      </nav>

      <div className="p-3.5 border-t border-sage bg-white space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-full bg-brand-100 text-brand-700 font-display text-xs font-bold flex items-center justify-center shrink-0">
            {getInitials(user.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-ink truncate">{user.full_name}</p>
            <p className="text-[11px] text-muted truncate">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-1.5 px-2.5 h-8 rounded-[8px] border border-sage bg-white text-xs font-semibold text-muted hover:bg-brand-50 hover:text-ink transition-colors"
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
            className="fixed inset-0 bg-[#0D3C43]/30 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50">{sidebarContent}</aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-canvas/92 backdrop-blur-md border-b border-sage px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden text-ink p-1.5 rounded-[8px] border border-sage bg-white hover:bg-brand-50"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-[22px] font-bold text-brand-800 tracking-[-0.02em] truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-muted truncate hidden sm:block">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-sage bg-white px-2.5 py-1 text-xs font-medium text-brand-700 tabular-nums"
              title="All consultation schedules operate in Coordinated Universal Time"
            >
              <Clock className="h-3 w-3 text-brand-600" />
              {utcNow} UTC
            </span>
            {actions}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1100px] w-full mx-auto animate-panel-swap">
          {children}
        </main>
      </div>
    </div>
  );
}
