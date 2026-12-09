import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, Clock, Pill } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { BrandMark } from "../components/ui/BrandMark";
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
  { time: "13:30", open: false },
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
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-canvas/92 backdrop-blur-md border-b border-sage">
        <div className="max-w-[1120px] mx-auto h-full px-6 flex items-center gap-6">
          <Link to="/" className="group">
            <BrandMark />
          </Link>

          <nav className="hidden md:flex items-center gap-6 ml-auto text-[14px] font-medium text-muted">
            <a href="#workflow" className="hover:text-ink transition-colors">
              How it works
            </a>
            <a href="#specialists" className="hover:text-ink transition-colors">
              Specialists
            </a>
            <a href="#security" className="hover:text-ink transition-colors">
              Safeguards
            </a>
          </nav>

          <div className="flex items-center gap-2 ml-auto md:ml-0">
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

      {/* Hero Section */}
      <section className="hero-calm-bg">
        <div className="max-w-[1120px] mx-auto px-6 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-14 items-center">
          <div className="space-y-5 animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-sage bg-white/90 px-3 py-1 text-xs font-medium text-brand-700 shadow-card">
              <span className="h-2 w-2 rounded-full bg-pulse animate-soft-pulse" />
              Calm, structured telemedicine for modern care teams.
            </div>

            <h1 className="font-display text-[38px] sm:text-[52px] font-bold text-brand-800 tracking-[-0.03em] leading-[1.06]">
              See a verified specialist. Never a double-booked slot.
            </h1>

            <p className="text-[17px] text-muted leading-relaxed max-w-[46ch]">
              Carepoint brings patients, doctors, and clinic admins into one calm workspace:
              live UTC availability, conflict-proof scheduling, structured notes and
              prescriptions, and credentials checked before anyone is listed.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isAuthenticated && user ? (
                <Link to={getRoleHomePath(user.role)}>
                  <Button className="group">
                    Go to {user.role} dashboard
                    <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link to="/register">
                    <Button className="group">
                      Book a specialist
                      <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </Button>
                  </Link>
                  <Link to="/register">
                    <Button variant="ghost">Join as a doctor</Button>
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Elevated Interactive Workspace Board */}
          <div className="animate-fade-up-delay">
            <div className="bg-white border border-sage rounded-[16px] p-5 sm:p-6 shadow-board">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <p className="font-display text-[15px] font-bold text-ink">
                    Dr. Marcus Chen · Cardiology
                  </p>
                  <p className="text-xs text-muted">License MD-CA-48291 · Tomorrow UTC</p>
                </div>

                <div className="inline-flex gap-1 bg-brand-50 p-1 rounded-full">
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
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-all duration-150 ${
                        activeTab === tab.id
                          ? "bg-white text-brand-700 shadow-control"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="min-h-[210px] flex flex-col justify-between">
                {activeTab === "booking" && (
                  <div key="booking" className="space-y-4 animate-panel-swap">
                    <div className="flex items-center justify-between text-[13px] text-muted">
                      <span>Pick an available slot (all times in UTC)</span>
                      <span className="font-semibold text-brand-700 tabular-nums">30 min</span>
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
                            className={`py-2.5 px-1 rounded-[8px] border text-[13px] font-semibold flex items-center justify-center gap-1 tabular-nums transition-all duration-150 ${
                              !slot.open
                                ? "bg-canvas border-dashed border-sage text-[#9AAAAD] line-through cursor-not-allowed"
                                : isSelected
                                  ? "bg-brand-700 border-brand-700 text-white shadow-control"
                                  : "bg-white border-sage text-ink hover:border-brand-600"
                            }`}
                          >
                            {isSelected ? (
                              <Check className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <Clock className="h-3 w-3 opacity-55 shrink-0" />
                            )}
                            {slot.time}
                          </button>
                        );
                      })}
                    </div>

                    <div className="rounded-[10px] bg-brand-50 border border-sage px-3.5 py-2.5 flex items-center justify-between text-[13px]">
                      <span className="text-muted">
                        Selected slot:{" "}
                        <strong className="text-ink font-semibold tabular-nums">
                          {selectedDemoSlot} UTC
                        </strong>
                      </span>
                      <Badge tone="success" dot={false}>
                        Conflict-checked
                      </Badge>
                    </div>
                  </div>
                )}

                {activeTab === "clinical" && (
                  <div key="clinical" className="space-y-3.5 animate-panel-swap">
                    <div className="flex items-center justify-between pb-2.5 border-b border-brand-50">
                      <div>
                        <p className="font-display text-sm font-bold text-ink">
                          Claire Bennett · Follow-up Record
                        </p>
                        <p className="text-xs text-muted">Documented by Dr. Marcus Chen</p>
                      </div>
                      <Badge tone="info">completed</Badge>
                    </div>

                    <div className="rounded-[10px] bg-brand-50 border border-sage p-3 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-brand-700">
                        Consultation Note
                      </p>
                      <p className="text-[13px] text-ink leading-relaxed">
                        Home BP readings stable at 124/78 mmHg. Continue current regimen and
                        re-evaluate metabolic panel in 8 weeks.
                      </p>
                    </div>

                    <div className="border border-sage rounded-[10px] overflow-hidden text-[13px]">
                      <div className="bg-brand-50 px-3 py-1.5 border-b border-sage flex items-center justify-between font-semibold text-brand-700">
                        <span>Issued Prescription</span>
                        <Pill className="h-3.5 w-3.5" />
                      </div>
                      <div className="px-3 py-2.5 flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-ink">Lisinopril</p>
                          <p className="text-xs text-muted">Once daily</p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="font-medium text-ink">10 mg</p>
                          <p className="text-xs text-muted">90 days</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === "admin" && (
                  <div key="admin" className="space-y-3.5 animate-panel-swap">
                    <div className="grid grid-cols-3 gap-px bg-sage border border-sage rounded-[10px] overflow-hidden">
                      <div className="bg-white p-3">
                        <p className="text-xs text-muted">Verified</p>
                        <p className="font-display text-xl font-bold text-brand-800 mt-0.5 tabular-nums">
                          4
                        </p>
                      </div>
                      <div className="bg-white p-3">
                        <p className="text-xs text-muted">Pending Queue</p>
                        <p className="font-display text-xl font-bold text-[#8A5A00] mt-0.5 tabular-nums">
                          1
                        </p>
                      </div>
                      <div className="bg-white p-3">
                        <p className="text-xs text-muted">Booking Guard</p>
                        <p className="font-display text-xl font-bold text-[#1E7A4F] mt-0.5">
                          Active
                        </p>
                      </div>
                    </div>

                    <div className="border border-sage rounded-[10px] divide-y divide-brand-50 text-[13px]">
                      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ink">Dr. Elena Rostova</p>
                          <p className="text-xs text-muted">Endocrinology · MD-WA-99312</p>
                        </div>
                        <Badge tone="warning">pending</Badge>
                      </div>
                      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ink">Dr. Priya Patel</p>
                          <p className="text-xs text-muted">General Practice · MD-NY-73910</p>
                        </div>
                        <Badge tone="success">approved</Badge>
                      </div>
                    </div>
                  </div>
                )}

                {/* Signature ECG Pulse Accent Line */}
                <div className="mt-4 pt-3 border-t border-brand-50">
                  <svg
                    className="w-full h-8"
                    viewBox="0 0 400 36"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 18h120l8-12 10 26 9-24 7 10h246"
                      fill="none"
                      stroke="#3FD0A5"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="flex items-center justify-between text-xs text-muted mt-1">
                    <span>Row-locked booking · UTC verified</span>
                    <Link
                      to="/login"
                      className="font-semibold text-brand-600 hover:text-brand-800 inline-flex items-center gap-1 group"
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
      <section id="workflow" className="py-16 border-t border-sage bg-white">
        <div className="max-w-[1120px] mx-auto px-6">
          <Reveal>
            <h2 className="font-display text-[28px] sm:text-[38px] font-bold text-brand-800 max-w-[20ch] mb-10 leading-[1.1]">
              One platform, three jobs done properly
            </h2>
          </Reveal>

          <Reveal delayMs={80}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-0">
              <div className="md:pr-7 border-l-2 border-pulse pl-6 space-y-2">
                <h3 className="font-display text-[21px] font-bold text-ink">Patients</h3>
                <p className="text-[15px] text-muted leading-relaxed">
                  Search by specialty, check real open UTC slots, and keep every consultation
                  note and prescription in one read-only medical record.
                </p>
              </div>

              <div className="md:px-7 border-l-2 border-brand-600 pl-6 space-y-2">
                <h3 className="font-display text-[21px] font-bold text-ink">Doctors</h3>
                <p className="text-[15px] text-muted leading-relaxed">
                  Set weekly consultation hours once, move cleanly through assigned
                  appointments, and issue structured notes and multi-item prescriptions.
                </p>
              </div>

              <div className="md:pl-7 border-l-2 border-brand-800 pl-6 space-y-2">
                <h3 className="font-display text-[21px] font-bold text-ink">Admins</h3>
                <p className="text-[15px] text-muted leading-relaxed">
                  Review physician medical licenses before opening booking access, manage user
                  status, and oversee platform appointment activity.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Live Verified Clinicians Directory */}
      <section id="specialists" className="py-16 border-t border-sage bg-canvas">
        <div className="max-w-[1120px] mx-auto px-6">
          <Reveal>
            <h2 className="font-display text-[28px] sm:text-[38px] font-bold text-brand-800 max-w-[20ch] mb-6 leading-[1.1]">
              Verified specialists, available now
            </h2>

            {specialties.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-7">
                <button
                  type="button"
                  onClick={() => setSelectedSpecialty("")}
                  className={`px-3.5 py-1.5 rounded-full border text-[13px] font-semibold transition-colors ${
                    selectedSpecialty === ""
                      ? "bg-brand-700 text-white border-brand-700"
                      : "bg-white text-ink border-sage hover:bg-brand-50"
                  }`}
                >
                  All
                </button>
                {specialties.map((spec) => (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => setSelectedSpecialty(spec)}
                    className={`px-3.5 py-1.5 rounded-full border text-[13px] font-semibold transition-colors ${
                      selectedSpecialty === spec
                        ? "bg-brand-700 text-white border-brand-700"
                        : "bg-white text-ink border-sage hover:bg-brand-50"
                    }`}
                  >
                    {spec}
                  </button>
                ))}
              </div>
            )}
          </Reveal>

          {doctorsQuery.isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-48 rounded-[10px] border border-sage bg-white/70 animate-pulse"
                />
              ))}
            </div>
          ) : doctors.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {doctors.map((doc, idx) => (
                <Reveal key={doc.id} delayMs={idx * 50}>
                  <div className="bg-white border border-sage rounded-[10px] p-5 flex flex-col gap-2 h-full shadow-card hover:shadow-calm hover:border-brand-600/40 transition-all duration-200">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-11 h-11 rounded-full bg-brand-100 text-brand-700 font-display font-bold text-sm grid place-items-center shrink-0">
                        {getInitials(doc.full_name)}
                      </div>
                      <Badge tone="success" dot={false}>
                        verified
                      </Badge>
                    </div>

                    <div className="mt-1">
                      <h3 className="font-display text-[17px] font-bold text-ink leading-snug">
                        {doc.full_name}
                      </h3>
                      <p className="text-sm text-muted">{doc.specialty}</p>
                    </div>

                    {doc.availability_slots.length > 0 ? (
                      <p className="text-[13px] text-muted mt-1">
                        {doc.availability_slots
                          .slice(0, 3)
                          .map((s) => formatDayOfWeek(s.day_of_week).slice(0, 3))
                          .join(", ")}{" "}
                        · {formatTimeShort(doc.availability_slots[0].start_time)}–
                        {formatTimeShort(doc.availability_slots[0].end_time)} UTC
                      </p>
                    ) : (
                      <p className="text-[13px] text-muted mt-1">Schedule updated weekly (UTC)</p>
                    )}

                    <div className="pt-3 mt-auto">
                      <Link
                        to={
                          isAuthenticated && user?.role === "patient"
                            ? `/patient/doctors/${doc.id}/book`
                            : "/register"
                        }
                        className="block"
                      >
                        <Button variant="secondary" size="sm" className="w-full">
                          Book appointment
                        </Button>
                      </Link>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          ) : (
            <div className="rounded-[10px] border border-sage bg-white p-8 text-center text-sm text-muted">
              Sign in or register to explore available clinicians and schedule an appointment.
            </div>
          )}
        </div>
      </section>

      {/* Clinical Safeguards */}
      <section id="security" className="py-16 border-t border-sage bg-white">
        <div className="max-w-[1120px] mx-auto px-6">
          <Reveal>
            <h2 className="font-display text-[28px] sm:text-[38px] font-bold text-brand-800 max-w-[20ch] mb-6 leading-[1.1]">
              Built so clinical work stays safe
            </h2>
          </Reveal>

          <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-14">
            {[
              {
                title: "Admin-verified doctors",
                desc: "Only physicians with administrator-approved medical licenses appear in the public booking directory.",
              },
              {
                title: "Conflict-proof booking",
                desc: "Row-locked PostgreSQL transactions ensure two patients can never hold overlapping consultation slots.",
              },
              {
                title: "Separated medical records",
                desc: "Patients view only their own notes and prescriptions; platform admins never access clinical note contents.",
              },
              {
                title: "Signed JWT authentication & UTC consistency",
                desc: "Role-enforced access across every endpoint with all schedules and timestamps stored in UTC.",
              },
            ].map((item) => (
              <li key={item.title} className="py-5 border-b border-sage">
                <strong className="block font-display text-[17px] font-bold text-ink">
                  {item.title}
                </strong>
                <span className="text-[15px] text-muted">{item.desc}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Dark Deep-Teal Footer */}
      <footer className="mt-auto bg-brand-800 text-[#CFE3E0] py-10">
        <div className="max-w-[1120px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <BrandMark variant="dark" />
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-white transition-colors">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-white transition-colors">
              Register
            </Link>
            <a
              href={docsUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
            >
              API Docs
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
