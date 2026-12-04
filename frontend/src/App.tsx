import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ProtectedRoute, PublicOnlyRoute } from "./components/layout/ProtectedRoute";
import { AuthProvider } from "./lib/auth-context";
import { ToastProvider } from "./lib/toast-context";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/auth/LoginPage";
import { RegisterPage } from "./pages/auth/RegisterPage";
import { ProfileSettingsPage } from "./pages/shared/ProfileSettingsPage";
import { PatientDashboardPage } from "./pages/patient/PatientDashboardPage";
import { BrowseDoctorsPage } from "./pages/patient/BrowseDoctorsPage";
import { DoctorProfilePage } from "./pages/patient/DoctorProfilePage";
import { BookAppointmentPage } from "./pages/patient/BookAppointmentPage";
import { PatientAppointmentsPage } from "./pages/patient/PatientAppointmentsPage";
import { MedicalRecordsPage } from "./pages/patient/MedicalRecordsPage";
import { DoctorDashboardPage } from "./pages/doctor/DoctorDashboardPage";
import { DoctorAppointmentsPage } from "./pages/doctor/DoctorAppointmentsPage";
import { DoctorAvailabilityPage } from "./pages/doctor/DoctorAvailabilityPage";
import { DoctorPatientsPage } from "./pages/doctor/DoctorPatientsPage";
import { DoctorPatientDetailPage } from "./pages/doctor/DoctorPatientDetailPage";
import { DoctorConsultationNotesPage } from "./pages/doctor/DoctorConsultationNotesPage";
import { DoctorPrescriptionsPage } from "./pages/doctor/DoctorPrescriptionsPage";
import { AdminDashboardPage } from "./pages/admin/AdminDashboardPage";
import { AdminUsersPage } from "./pages/admin/AdminUsersPage";
import { AdminVerificationPage } from "./pages/admin/AdminVerificationPage";
import { AdminAppointmentsPage } from "./pages/admin/AdminAppointmentsPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10_000,
      refetchOnWindowFocus: false,
    },
  },
});

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      {/* Public auth routes */}
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Shared authenticated route */}
      <Route element={<ProtectedRoute />}>
        <Route path="/settings" element={<ProfileSettingsPage />} />
      </Route>

      {/* Patient routes */}
      <Route element={<ProtectedRoute allowedRoles={["patient"]} />}>
        <Route path="/patient/dashboard" element={<PatientDashboardPage />} />
        <Route path="/patient/doctors" element={<BrowseDoctorsPage />} />
        <Route path="/patient/doctors/:doctorId" element={<DoctorProfilePage />} />
        <Route path="/patient/doctors/:doctorId/book" element={<BookAppointmentPage />} />
        <Route path="/patient/appointments" element={<PatientAppointmentsPage />} />
        <Route path="/patient/records" element={<MedicalRecordsPage />} />
      </Route>

      {/* Doctor routes */}
      <Route element={<ProtectedRoute allowedRoles={["doctor"]} />}>
        <Route path="/doctor/dashboard" element={<DoctorDashboardPage />} />
        <Route path="/doctor/appointments" element={<DoctorAppointmentsPage />} />
        <Route path="/doctor/availability" element={<DoctorAvailabilityPage />} />
        <Route path="/doctor/patients" element={<DoctorPatientsPage />} />
        <Route path="/doctor/patients/:patientId" element={<DoctorPatientDetailPage />} />
        <Route path="/doctor/notes" element={<DoctorConsultationNotesPage />} />
        <Route path="/doctor/prescriptions" element={<DoctorPrescriptionsPage />} />
      </Route>

      {/* Admin routes */}
      <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route path="/admin/verifications" element={<AdminVerificationPage />} />
        <Route path="/admin/appointments" element={<AdminAppointmentsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
