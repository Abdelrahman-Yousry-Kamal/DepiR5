import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { AppRoutes } from "../App";
import { AuthProvider } from "../lib/auth-context";
import { ToastProvider } from "../lib/toast-context";

function renderApp(initialRoute = "/login") {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialRoute]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe("Carepoint Frontend Validation & Integration Flows", () => {
  it("renders the public landing page and interactive preview tabs", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/api/doctors/specialties")) {
        return new Response(JSON.stringify(["Cardiology"]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/doctors")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 4, total_pages: 1 }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ detail: "Not found" }), { status: 404 });
    });

    renderApp("/");
    const user = userEvent.setup();

    expect(
      screen.getByText(/Calm, structured telemedicine for modern care teams/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "10:30" }));
    expect(screen.getByText("10:30 UTC")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Consultation$/i }));
    expect(await screen.findByText(/Issued Prescription/i)).toBeInTheDocument();
  });

  it("validates login form inputs before submitting", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    renderApp("/login");

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("validates doctor registration requires specialty and license number", async () => {
    renderApp("/register");
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: /^doctor$/i }));
    await user.type(screen.getByLabelText(/full name/i), "Dr. Alex Taylor");
    await user.type(screen.getByLabelText(/email address/i), "alex@carepoint.health");
    await user.type(screen.getByLabelText(/password/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /submit doctor application/i }));

    expect(
      await screen.findByText(/medical specialty is required/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/medical license number is required/i)).toBeInTheDocument();
  });

  it("logs in as a patient, redirects to dashboard, and displays upcoming appointments", async () => {
    const patientUser = {
      id: "u-1",
      email: "claire@carepoint.health",
      full_name: "Claire Bennett",
      role: "patient",
      is_active: true,
      created_at: "2026-11-01T10:00:00Z",
      patient_profile: {
        id: "p-1",
        date_of_birth: "1991-04-18",
        phone: "+1-415-555-0101",
        address: "San Francisco",
      },
      doctor_profile: null,
    };

    const upcomingAppts = {
      items: [
        {
          id: "a-1",
          patient_id: "p-1",
          doctor_id: "d-1",
          scheduled_at: "2026-12-10T10:00:00Z",
          duration: 30,
          status: "confirmed",
          reason: "Annual checkup",
          created_at: "2026-11-29T10:00:00Z",
          patient: {
            id: "p-1",
            user_id: "u-1",
            full_name: "Claire Bennett",
            email: "claire@carepoint.health",
          },
          doctor: {
            id: "d-1",
            user_id: "u-2",
            full_name: "Dr. Marcus Chen",
            email: "dr.chen@carepoint.health",
            specialty: "Cardiology",
          },
        },
      ],
      total: 1,
      page: 1,
      page_size: 5,
      total_pages: 1,
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/api/auth/login")) {
        return new Response(
          JSON.stringify({
            access_token: "test-jwt",
            token_type: "bearer",
            user: patientUser,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/api/appointments")) {
        return new Response(JSON.stringify(upcomingAppts), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/consultations/prescriptions")) {
        return new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 3, total_pages: 1 }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ detail: "Not found" }), { status: 404 });
    });

    renderApp("/login");
    const user = userEvent.setup();

    await user.type(screen.getByLabelText(/email address/i), "claire@carepoint.health");
    await user.type(screen.getByLabelText(/password/i), "PatientPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/Welcome, Claire Bennett/i)).toBeInTheDocument();
    });
    expect(await screen.findByText("Dr. Marcus Chen")).toBeInTheDocument();
    expect(screen.getByText("Cardiology")).toBeInTheDocument();
  });

  it("validates doctor availability end_time must be after start_time", async () => {
    localStorage.setItem("carepoint_access_token", "doc-jwt");
    const doctorUser = {
      id: "u-doc",
      email: "dr.chen@carepoint.health",
      full_name: "Dr. Marcus Chen",
      role: "doctor",
      is_active: true,
      created_at: "2026-11-01T10:00:00Z",
      patient_profile: null,
      doctor_profile: {
        id: "d-1",
        specialty: "Cardiology",
        bio: "Cardiologist",
        license_number: "MD-CA-48291",
        verification_status: "approved",
        phone: "+1-415-555-0141",
      },
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/api/auth/me")) {
        return new Response(JSON.stringify(doctorUser), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.endsWith("/api/doctors/me/availability")) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ detail: "Not found" }), { status: 404 });
    });

    renderApp("/doctor/availability");
    const user = userEvent.setup();

    const startInput = await screen.findByLabelText(/start \(utc\)/i);
    const endInput = screen.getByLabelText(/end \(utc\)/i);

    await user.clear(startInput);
    await user.type(startInput, "15:00");
    await user.clear(endInput);
    await user.type(endInput, "12:00");

    await user.click(screen.getByRole("button", { name: /add availability slot/i }));
    expect(
      await screen.findByText(/end time must be after start time/i)
    ).toBeInTheDocument();
  });
});
