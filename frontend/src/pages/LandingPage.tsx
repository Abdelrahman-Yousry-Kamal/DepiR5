import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Lock,
  Pill,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Reveal } from "../components/ui/Reveal";
import { API_BASE_URL, apiRequest } from "../lib/api";
import { getRoleHomePath, useAuth } from "../lib/auth-context";
import { formatDayOfWeek, formatTimeShort, getInitials } from "../lib/format";
import type { DoctorPublic, PaginatedResponse } from "../types/api";

type PreviewTab = "booking" | "clinical" | "admin";

const DEMO_SLOTS = [
  { time: "09:00", open: true },
  { time: "09:30", open: false },
  { time: "10:00", open: true },
  { time: "10:30", open: true },
  { time: "11:00", open: true },
  { time: "11:30", open: false },
  { time: "13:00", open: true },
  { time: "13:30", open: true },
] as const;

export function LandingPage() {
  const { user, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<PreviewTab>("booking");
  const [selectedDemoSlot, setSelectedDemoSlot] = useState<string>("10:00");
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>("");

  const doctorsQuery = useQuery({
    queryKey: ["landing-doctors", selectedSpecialty],
    queryFn: () =>
      apiRequest<PaginatedResponse<DoctorPublic>>("/api/doctors", {
        params: {
          page: 1,
          page_size: 4,
          specialty: selectedSpecialty || undefined,
        },
      }),
    retry: false,
  });

  const specialtiesQuery = useQuery({
    queryKey: ["landing-specialties"],
    queryFn: () => apiRequest<string[]>("/api/doctors/specialties"),
    retry: false,
  });

  const doctors = doctorsQuery.data?.items ?? [];
  const specialties = specialtiesQuery.data ?? [];
  const docsUrl = `${API_BASE_URL}/docs`;

  return (
    <div className="min-h-screen bg-[#FBFDFC] text-slate-900 flex flex-col">
      {/* Top navigation */}
      <header className="sticky top-0 z-40 h-14 bg-[#FBFDFC]/90 backdrop-blur-md border-b border-calm-200/70 transition-colors">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="h-7 w-7 rounded-md bg-brand-700 text-white flex items-center justify-center shadow-control transition-transform duration-200 group-hover:scale-105">
              <Activity className="h-3.5 w-3.5" />
            </div>
            <span className="text-sm font-semibold tracking-[-0.02em] text-slate-900">
              Carepoint
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-slate-600">
            <a href="#workflow" className="hover:text-brand-700 transition-colors duration-150">
              Workflow
            </a>
            <a href="#specialists" className="hover:text-brand-700 transition-colors duration-150">
              Specialists
            </a>
            <a href="#security" className="hover:text-brand-700 transition-colors duration-150">
              Safeguards
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {isAuthenticated && user ? (
              <Link to={getRoleHomePath(user.role)}>
                <Button size="sm" className="group">
                  Open workspace
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm" className="group">
                    Get started
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero section */}
      <section className="relative border-b border-calm-200/70 hero-calm-bg overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            <div className="lg:col-span-6 space-y-6 animate-fade-up">
              <div className="inline-flex items-center gap-2 rounded-full border border-calm-200 bg-white/90 px-3 py-1 text-xs font-medium text-calm-700 shadow-card">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-soft-pulse" />
                Verified clinical scheduling · UTC-standardized
              </div>

              <h1 className="text-3xl sm:text-[42px] font-semibold text-slate-900 tracking-[-0.03em] leading-[1.12]">
                Calm, structured telemedicine for modern care teams.
              </h1>

              <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-xl">
                Connect patients with verified physicians through conflict-free appointment
                booking, weekly UTC availability management, clinical consultation notes,
                and digital prescriptions.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isAuthenticated && user ? (
                  <Link to={getRoleHomePath(user.role)}>
                    <Button className="px-4 h-10 text-sm group">
                      Go to {user.role} dashboard
                      <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </Button>
                  </Link>
                ) : (
                  <>
                    <Link to="/register">
                      <Button className="px-4 h-10 text-sm group">
                        Create patient account
                        <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                      </Button>
                    </Link>
                    <Link to="/login">
                      <Button variant="secondary" className="px-4 h-10 text-sm">
                        Sign in to portal
                      </Button>
                    </Link>
                  </>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-calm-700">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-brand-700" />
                  License-verified clinicians
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-brand-700" />
                  Atomic slot reservations
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-brand-700" />
                  Role-isolated patient records
                </span>
              </div>
            </div>

            {/* Interactive UI Preview */}
            <div className="lg:col-span-6 animate-fade-up-delay">
              <div className="rounded-lg border border-calm-200 bg-white shadow-calm overflow-hidden transition-shadow duration-300 hover:shadow-[0_14px_34px_-12px_rgba(18,78,87,0.16)]">
                <div className="px-4 py-2.5 border-b border-calm-200/70 bg-calm-50/90 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-calm-200" />
                    <span className="h-2.5 w-2.5 rounded-full bg-calm-200" />
                    <span className="h-2.5 w-2.5 rounded-full bg-calm-200" />
                  </div>
                  <div className="inline-flex rounded border border-calm-200 bg-white p-0.5 text-[11px]">
                    {(
                      [
                        { id: "booking", label: "Booking" },
                        { id: "clinical", label: "Consultation" },
                        { id: "admin", label: "Verification" },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-2.5 py-1 rounded font-medium transition-all duration-150 ${
                          activeTab === tab.id
                            ? "bg-brand-700 text-white shadow-control"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 min-h-[290px] flex flex-col justify-between bg-white">
                  {activeTab === "booking" && (
                    <div key="booking" className="space-y-4 animate-panel-swap">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-md bg-brand-50 border border-brand-200/80 text-brand-700 text-xs font-semibold flex items-center justify-center">
                            MC
                          </div>
                          <div>
                            <p className="text-[13px] font-semibold text-slate-900">
                              Dr. Marcus Chen
                            </p>
                            <p className="text-xs text-slate-500">
                              Cardiology · License MD-CA-48291
                            </p>
                          </div>
                        </div>
                        <Badge tone="success">Verified</Badge>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700">
                            Interactive Slot Preview · Monday (UTC)
                          </span>
                          <span className="text-slate-400 font-mono">30 min</span>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {DEMO_SLOTS.map((slot) => {
                            const isSelected = selectedDemoSlot === slot.time;
                            return (
                              <button
                                key={slot.time}
                                type="button"
                                disabled={!slot.open}
                                onClick={() => setSelectedDemoSlot(slot.time)}
                                className={`h-8 rounded border text-xs font-mono flex items-center justify-center gap-1 tabular-nums transition-all duration-150 ${
                                  !slot.open
                                    ? "bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed"
                                    : isSelected
                                      ? "bg-brand-700 border-brand-700 text-white shadow-control scale-[1.02]"
                                      : "bg-white border-slate-200 text-slate-700 hover:border-brand-600 hover:bg-calm-50"
                                }`}
                              >
                                {isSelected ? (
                                  <Check className="h-3 w-3" />
                                ) : (
                                  <Clock className="h-3 w-3 opacity-60" />
                                )}
                                {slot.time}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="rounded-md border border-calm-200/80 bg-calm-50 px-3 py-2 flex items-center justify-between text-xs transition-colors">
                        <span className="text-slate-600">
                          Selected:{" "}
                          <strong className="text-slate-900 font-mono">
                            {selectedDemoSlot} UTC
                          </strong>{" "}
                          · Follow-up review
                        </span>
                        <span className="font-medium text-brand-700">Conflict-checked</span>
                      </div>
                    </div>
                  )}

                  {activeTab === "clinical" && (
                    <div key="clinical" className="space-y-3.5 animate-panel-swap">
                      <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/80">
                        <div>
                          <p className="text-[13px] font-semibold text-slate-900">
                            Claire Bennett · Clinical Record
                          </p>
                          <p className="text-xs text-slate-500">
                            Consultation completed · Dr. Marcus Chen
                          </p>
                        </div>
                        <Badge tone="info">Completed</Badge>
                      </div>

                      <div className="rounded border border-calm-200/80 bg-calm-50/70 p-3 space-y-1">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-calm-700">
                          Consultation Note
                        </p>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          Home BP readings stable at 124/78 mmHg. Continue current regimen and
                          re-evaluate metabolic panel in 8 weeks.
                        </p>
                      </div>

                      <div className="border border-slate-200 rounded overflow-hidden text-xs">
                        <div className="bg-calm-50 px-3 py-1.5 border-b border-slate-200 flex items-center justify-between font-medium text-slate-600">
                          <span>Issued Prescription</span>
                          <Pill className="h-3.5 w-3.5 text-brand-700" />
                        </div>
                        <div className="px-3 py-2 flex items-center justify-between">
                          <div>
                            <p className="font-medium text-slate-900">Lisinopril</p>
                            <p className="text-slate-500">Once daily</p>
                          </div>
                          <div className="text-right tabular-nums text-slate-600">
                            <p>10 mg</p>
                            <p className="text-slate-400">90 days</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === "admin" && (
                    <div key="admin" className="space-y-3.5 animate-panel-swap">
                      <div className="grid grid-cols-3 border border-slate-200 rounded divide-x divide-slate-200 text-xs">
                        <div className="p-2.5 bg-calm-50/40">
                          <p className="text-[10px] uppercase tracking-wider text-slate-500">
                            Verified Doctors
                          </p>
                          <p className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums">
                            4
                          </p>
                        </div>
                        <div className="p-2.5 bg-calm-50/40">
                          <p className="text-[10px] uppercase tracking-wider text-slate-500">
                            Pending Review
                          </p>
                          <p className="text-base font-semibold text-amber-700 mt-0.5 tabular-nums">
                            1
                          </p>
                        </div>
                        <div className="p-2.5 bg-calm-50/40">
                          <p className="text-[10px] uppercase tracking-wider text-slate-500">
                            Booking Guard
                          </p>
                          <p className="text-base font-semibold text-emerald-700 mt-0.5">
                            Enforced
                          </p>
                        </div>
                      </div>

                      <div className="border border-slate-200 rounded divide-y divide-slate-200 text-xs">
                        <div className="px-3 py-2 bg-calm-50 font-medium text-slate-500 uppercase tracking-wider text-[10px]">
                          Credential Queue
                        </div>
                        <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-medium text-slate-900">Dr. Elena Rostova</p>
                            <p className="text-slate-500">Endocrinology · MD-WA-99312</p>
                          </div>
                          <Badge tone="warning">pending</Badge>
                        </div>
                        <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-medium text-slate-900">Dr. Priya Patel</p>
                            <p className="text-slate-500">General Practice · MD-NY-73910</p>
                          </div>
                          <Badge tone="success">approved</Badge>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-3 mt-3 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-400">
                    <span>Carepoint Workspace Preview</span>
                    <Link
                      to="/login"
                      className="font-medium text-brand-700 hover:text-brand-800 inline-flex items-center gap-1 group"
                    >
                      Try live portal
                      <ArrowRight className="h-3 w-3 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Role Workflows */}
      <section id="workflow" className="py-16 bg-calm-50 border-b border-calm-200/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Reveal>
            <div className="max-w-xl mb-8">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-brand-700">
                Three Dedicated Workspaces
              </p>
              <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-[-0.02em] mt-1">
                Purpose-built tools for every participant in care.
              </h2>
            </div>
          </Reveal>

          <Reveal delayMs={80}>
            <div className="grid grid-cols-1 md:grid-cols-3 bg-white border border-calm-200/90 rounded-md shadow-card divide-y md:divide-y-0 md:divide-x divide-calm-200/70">
              <div className="p-6 space-y-3 transition-colors duration-200 hover:bg-calm-50/40">
                <div className="h-8 w-8 rounded-md bg-brand-50 border border-brand-200/80 text-brand-700 flex items-center justify-center">
                  <Calendar className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">For Patients</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Search verified specialists, inspect weekly UTC schedules, book real-time
                  slots without conflicts, and review your consultation notes and prescriptions.
                </p>
                <ul className="space-y-1.5 pt-1 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-brand-700 shrink-0" />
                    Specialty filtering &amp; doctor profiles
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-brand-700 shrink-0" />
                    One-click booking &amp; eligible cancellation
                  </li>
                </ul>
              </div>

              <div className="p-6 space-y-3 transition-colors duration-200 hover:bg-calm-50/40">
                <div className="h-8 w-8 rounded-md bg-brand-50 border border-brand-200/80 text-brand-700 flex items-center justify-center">
                  <ClipboardList className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">For Doctors</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Configure recurring weekly hours, manage assigned consultations, document
                  clinical notes, and issue multi-item prescriptions cleanly.
                </p>
                <ul className="space-y-1.5 pt-1 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-brand-700 shrink-0" />
                    Weekly UTC availability matrix
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-brand-700 shrink-0" />
                    Assigned patient charts &amp; Rx issuance
                  </li>
                </ul>
              </div>

              <div className="p-6 space-y-3 transition-colors duration-200 hover:bg-calm-50/40">
                <div className="h-8 w-8 rounded-md bg-brand-50 border border-brand-200/80 text-brand-700 flex items-center justify-center">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">For Administrators</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Verify physician medical licenses prior to opening booking access, monitor
                  appointments, and manage user account activation status.
                </p>
                <ul className="space-y-1.5 pt-1 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-brand-700 shrink-0" />
                    Doctor verification queue
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-brand-700 shrink-0" />
                    Account status &amp; appointment oversight
                  </li>
                </ul>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Live Verified Clinicians Directory Preview */}
      <section id="specialists" className="py-16 bg-white border-b border-calm-200/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Reveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-brand-700">
                  Verified Directory
                </p>
                <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-[-0.02em] mt-1">
                  Active specialists accepting consultations
                </h2>
              </div>

              {specialties.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedSpecialty("")}
                    className={`px-2.5 py-1 rounded border text-xs font-medium transition-all duration-150 ${
                      selectedSpecialty === ""
                        ? "border-brand-700 bg-brand-700 text-white shadow-control"
                        : "border-calm-200 bg-white text-slate-600 hover:bg-calm-50"
                    }`}
                  >
                    All
                  </button>
                  {specialties.map((spec) => (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => setSelectedSpecialty(spec)}
                      className={`px-2.5 py-1 rounded border text-xs font-medium transition-all duration-150 ${
                        selectedSpecialty === spec
                          ? "border-brand-700 bg-brand-700 text-white shadow-control"
                          : "border-calm-200 bg-white text-slate-600 hover:bg-calm-50"
                      }`}
                    >
                      {spec}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Reveal>

          {doctorsQuery.isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-28 rounded-md border border-calm-200/80 bg-calm-50/70 animate-pulse"
                />
              ))}
            </div>
          ) : doctors.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {doctors.map((doc, idx) => (
                <Reveal key={doc.id} delayMs={idx * 55}>
                  <div className="p-4 rounded-md border border-calm-200/90 bg-white shadow-card hover:-translate-y-0.5 hover:shadow-calm hover:border-brand-200 transition-all duration-200 flex flex-col justify-between gap-3 h-full">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="h-9 w-9 rounded-md bg-brand-50 border border-brand-200/80 text-brand-700 text-xs font-semibold flex items-center justify-center shrink-0">
                          {getInitials(doc.full_name)}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {doc.full_name}
                            </h3>
                            <Badge tone="info" dot={false}>
                              {doc.specialty}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 font-mono">
                            License {doc.license_number}
                          </p>
                        </div>
                      </div>
                      <Link
                        to={
                          isAuthenticated && user?.role === "patient"
                            ? `/patient/doctors/${doc.id}/book`
                            : "/register"
                        }
                      >
                        <Button variant="secondary" size="sm">
                          Book
                        </Button>
                      </Link>
                    </div>

                    {doc.bio && (
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {doc.bio}
                      </p>
                    )}

                    {doc.availability_slots.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-calm-100">
                        {doc.availability_slots.slice(0, 3).map((slot) => (
                          <span
                            key={slot.id}
                            className="inline-flex items-center rounded border border-calm-200/80 bg-calm-50 px-2 py-0.5 text-[11px] font-mono text-calm-700 tabular-nums"
                          >
                            {formatDayOfWeek(slot.day_of_week).slice(0, 3)}{" "}
                            {formatTimeShort(slot.start_time)}–{formatTimeShort(slot.end_time)}
                          </span>
                        ))}
                        {doc.availability_slots.length > 3 && (
                          <span className="text-[11px] text-slate-400 self-center">
                            +{doc.availability_slots.length - 3} days
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="rounded-md border border-calm-200 bg-calm-50 p-6 text-center text-xs text-slate-600">
              Sign in or register to explore available clinicians and schedule an appointment.
            </div>
          )}
        </div>
      </section>

      {/* Clinical Safeguards */}
      <section id="security" className="py-14 bg-calm-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: Lock,
                title: "Strict Record Isolation",
                desc: "Patients only view their own records; clinicians only view assigned patients.",
              },
              {
                icon: Calendar,
                title: "Conflict-Free Booking",
                desc: "Row-locked transactions prevent overlapping appointments and past dates.",
              },
              {
                icon: Stethoscope,
                title: "Credential Gating",
                desc: "Only administrator-verified physicians appear in the public booking directory.",
              },
              {
                icon: Users,
                title: "UTC Audit Consistency",
                desc: "Schedules, notes, and prescriptions are timestamped consistently in UTC.",
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delayMs={idx * 55}>
                  <div className="p-4 rounded-md border border-calm-200/90 bg-white shadow-card hover:-translate-y-0.5 hover:shadow-calm transition-all duration-200 space-y-2 h-full">
                    <div className="h-7 w-7 rounded bg-calm-100/70 text-brand-700 flex items-center justify-center">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <h3 className="text-[13px] font-semibold text-slate-900">{item.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-calm-200/70 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded bg-brand-700 text-white flex items-center justify-center">
              <Activity className="h-3 w-3" />
            </div>
            <span className="font-medium text-slate-800">Carepoint</span>
            <span>· Calm Clinical Telemedicine</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-brand-700 transition-colors">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-brand-700 transition-colors">
              Register
            </Link>
            <a
              href={docsUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-brand-700 transition-colors"
            >
              API Docs
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
