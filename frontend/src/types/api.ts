export type UserRole = "patient" | "doctor" | "admin";
export type VerificationStatus = "pending" | "approved" | "rejected";
export type AppointmentStatus = "pending" | "confirmed" | "completed" | "cancelled";

export interface PatientProfile {
  id: string;
  date_of_birth: string | null;
  phone: string | null;
  address: string | null;
}

export interface DoctorProfile {
  id: string;
  specialty: string;
  bio: string | null;
  license_number: string;
  verification_status: VerificationStatus;
  phone: string | null;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  patient_profile: PatientProfile | null;
  doctor_profile: DoctorProfile | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AvailabilitySlot {
  id: string;
  doctor_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
}

export interface DoctorSlot {
  start_time: string;
  end_time: string;
  available: boolean;
}

export interface DoctorPublic {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  specialty: string;
  bio: string | null;
  license_number: string;
  verification_status: VerificationStatus;
  phone: string | null;
  availability_slots: AvailabilitySlot[];
}

export interface AppointmentPersonSummary {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
}

export interface AppointmentDoctorSummary extends AppointmentPersonSummary {
  specialty: string;
}

export interface Appointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  scheduled_at: string;
  duration: number;
  status: AppointmentStatus;
  reason: string | null;
  created_at: string;
  patient: AppointmentPersonSummary;
  doctor: AppointmentDoctorSummary;
}

export interface ConsultationNote {
  id: string;
  appointment_id: string;
  doctor_id: string;
  doctor_name: string;
  patient_name: string;
  scheduled_at: string;
  notes: string;
  created_at: string;
}

export interface PrescriptionItem {
  id: string;
  prescription_id: string;
  medication: string;
  dosage: string;
  frequency: string;
  duration: string;
}

export interface Prescription {
  id: string;
  appointment_id: string;
  doctor_id: string;
  patient_id: string;
  doctor_name: string;
  patient_name: string;
  scheduled_at: string;
  instructions: string | null;
  created_at: string;
  items: PrescriptionItem[];
}

export interface DoctorPatientSummary {
  patient_id: string;
  user_id: string;
  full_name: string;
  email: string;
  date_of_birth: string | null;
  phone: string | null;
  address: string | null;
  total_appointments: number;
  last_appointment_at: string | null;
}

export interface DoctorPatientDetail {
  patient_id: string;
  user_id: string;
  full_name: string;
  email: string;
  date_of_birth: string | null;
  phone: string | null;
  address: string | null;
  appointments: Appointment[];
  consultation_notes: ConsultationNote[];
  prescriptions: Prescription[];
}

export interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  patient_id: string | null;
  doctor_id: string | null;
  specialty: string | null;
  license_number: string | null;
  verification_status: VerificationStatus | null;
}

export interface AdminDashboard {
  total_users: number;
  total_patients: number;
  total_doctors: number;
  pending_doctor_verifications: number;
  approved_doctors: number;
  total_appointments: number;
  upcoming_appointments: number;
  completed_appointments: number;
  cancelled_appointments: number;
  pending_verifications: AdminUser[];
  recent_appointments: Appointment[];
}
