// Radiantilyk Aesthetic Enterprise Healthcare App
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ConfirmDialogHost } from "@/components/ui/confirm";
import { AuthProvider } from "@/context/AuthContext";

import Index from "./pages/public/Index.tsx";
import Book from "./pages/patient/Book.tsx";
import BookingStatus from "./pages/patient/BookingStatus.tsx";
import Services from "./pages/public/Services.tsx";
import ServiceDetail from "./pages/public/ServiceDetail.tsx";


import FAQ from "./pages/public/FAQ.tsx";
import Quiz from "./pages/public/Quiz.tsx";
import Journal from "./pages/public/Journal.tsx";
import JournalPost from "./pages/public/JournalPost.tsx";

import { ThemeProvider } from "next-themes";

import NotFound from "./pages/public/NotFound.tsx";
import Model from "./pages/public/Model.tsx";
import StaffLogin from "./pages/staff/auth/StaffLogin.tsx";
import OAuthConsent from "./pages/public/OAuthConsent.tsx";
import StaffMfa from "./pages/staff/auth/StaffMfa.tsx";
import AdminLogin from "./pages/admin/auth/AdminLogin.tsx";
import StaffActivate from "./pages/staff/auth/StaffActivate.tsx";
import StaffForgotPassword from "./pages/staff/auth/StaffForgotPassword.tsx";
import StaffResetPassword from "./pages/staff/auth/StaffResetPassword.tsx";

import StaffLayout from "./layouts/StaffLayout.tsx";
import AdminLayout from "./layouts/AdminLayout.tsx";
// StaffDashboard removed — KPIs folded into StaffToday; /staff/dashboard redirects to /staff/today.
import StaffInbox from "./pages/staff/StaffInbox.tsx";
import StaffCalendar from "./pages/staff/StaffCalendar.tsx";
// StaffAvailability / StaffTimeOff are reached via /staff/my-schedule tabs; direct routes redirect.
import AdminTeam from "./pages/admin/AdminTeam.tsx";
import AdminPayroll from "./pages/admin/AdminPayroll.tsx";
import AdminServices from "./pages/admin/AdminServices.tsx";
import StaffInventory from "./pages/staff/StaffInventory.tsx";
import StaffInventoryBurn from "./pages/staff/StaffInventoryBurn.tsx";
// StaffConsents is reached via /staff/clinical-templates?tab=consents — direct route redirects there.
import StaffAppointmentDetail from "./pages/staff/StaffAppointmentDetail.tsx";
import StaffNewAppointment from "./pages/staff/StaffNewAppointment.tsx";
import StaffClients from "./pages/staff/StaffClients.tsx";
import StaffClientDetail from "./pages/staff/StaffClientDetail.tsx";
import PatientConsents from "./pages/patient/PatientConsents.tsx";
import PatientAccountsView from "./pages/staff/PatientAccountsView.tsx";
import PatientIntake from "./pages/patient/PatientIntake.tsx";
import PatientAuth from "./pages/patient/PatientAuth.tsx";
import ForcePasswordChange from "./pages/patient/ForcePasswordChange.tsx";
import PatientAccount from "./pages/patient/PatientAccount.tsx";
import Unsubscribe from "./pages/public/Unsubscribe.tsx";
import Privacy from "./pages/public/Privacy.tsx";
import PrivacyPractices from "./pages/public/PrivacyPractices.tsx";
import Terms from "./pages/public/Terms.tsx";
import LocationPage from "./pages/public/LocationPage.tsx";
import Waitlist from "./pages/patient/Waitlist.tsx";
import Reviews from "./pages/public/Reviews.tsx";
// StaffWaitlist removed — waitlist is a tab inside StaffInbox; /staff/waitlist redirects.
import AdminReports from "./pages/admin/AdminReports.tsx";
import AdminProductivity from "./pages/admin/AdminProductivity.tsx";
import AdminTreatmentPlans from "./pages/admin/AdminTreatmentPlans.tsx";
import { AdminOnly, AdminOrDirectorOnly, AdminOrPrivacyOnly, MedicalDirectorOnly, AdminFinancialOnly } from "./components/auth/RouteGuards.tsx";
import { OwnerOnly } from "./components/staff/OwnerOnly.tsx";
import AdminFinances from "./pages/admin/AdminFinances.tsx";
import AdminAudit from "./pages/admin/AdminAudit.tsx";
import AdminAuditReport from "./pages/admin/AdminAuditReport.tsx";

import Feedback from "./pages/patient/Feedback.tsx";
import StaffFeedback from "./pages/staff/StaffFeedback.tsx";
import PhotoUpload from "./pages/patient/PhotoUpload.tsx";

import StaffCheckout from "./pages/staff/StaffCheckout.tsx";
import AdminTerminalSettings from "./pages/admin/AdminTerminalSettings.tsx";
import AdminPosConfig from "./pages/admin/AdminPosConfig.tsx";
import StaffToday from "./pages/staff/StaffToday.tsx";
// Pre-op / Post-op merged into one parameterized page rendered inside ClinicalTemplates tabs.
import StaffHelp from "./pages/shared/HelpHandbook.tsx";
import StaffTimeClock from "./pages/staff/StaffTimeClock.tsx";
import StaffMyProfile from "./pages/shared/UserProfile.tsx";
import StaffClinical from "./pages/staff/StaffClinical.tsx";
import ClinicalClient from "./pages/staff/clinical/ClinicalClient.tsx";
import GFEForm from "./pages/staff/clinical/GFEForm.tsx";
import ChartNoteEditor from "./pages/staff/clinical/ChartNoteEditor.tsx";
import { ClinicalErrorBoundary } from "./components/clinical/ClinicalErrorBoundary.tsx";
import Protocols from "./pages/staff/clinical/Protocols.tsx";
import AdminDevicePresets from "./pages/admin/AdminDevicePresets.tsx";
import StaffAdverseEvents from "./pages/staff/StaffAdverseEvents.tsx";
import VoProtocolRun from "./pages/staff/clinical/VoProtocolRun.tsx";
import ProtocolEditor from "./pages/staff/clinical/ProtocolEditor.tsx";
import ProtocolHistory from "./pages/staff/clinical/ProtocolHistory.tsx";
import EncounterEditor from "./pages/staff/clinical/EncounterEditor.tsx";
import SafetyHub from "./pages/staff/clinical/SafetyHub.tsx";
import StaffMessages from "./pages/staff/StaffMessages.tsx";
import StaffCosignQueue from "./pages/staff/StaffCosignQueue.tsx";
import AdminNoShowCharges from "./pages/admin/AdminNoShowCharges.tsx";

// StaffOutcomes is rendered inside StaffReports as a tab — direct route redirects there.
import StaffMySchedule from "./pages/staff/StaffMySchedule.tsx";
import AdminClinicalTemplates from "./pages/admin/AdminClinicalTemplates.tsx";
import AdminMarketingHub from "./pages/admin/AdminMarketingHub.tsx";
import AdminRewards from "./pages/admin/AdminRewards.tsx";
import AdminIntakeDashboard from "./pages/admin/AdminIntakeDashboard.tsx";
import MyCompliance from "./pages/shared/compliance/MyCompliance.tsx";
import ComplianceSign from "./pages/staff/compliance/ComplianceSign.tsx";
import ComplianceAdmin from "./pages/admin/ComplianceAdmin.tsx";
import AdminHub from "./pages/admin/AdminHub.tsx";
import AdminSmsSnippets from "./pages/admin/AdminSmsSnippets.tsx";
import AdminToxFollowup from "./pages/admin/AdminToxFollowup.tsx";
import ChartNotesIndex from "./pages/staff/clinical/ChartNotesIndex.tsx";
import GFEIndex from "./pages/staff/clinical/GFEIndex.tsx";
import AdminVendors from "./pages/admin/AdminVendors.tsx";
import AdminBreachReport from "./pages/admin/AdminBreachReport.tsx";
import AdminHipaaPolicies from "./pages/admin/AdminHipaaPolicies.tsx";
import AdminSecurityOfficer from "./pages/admin/AdminSecurityOfficer.tsx";
import AdminHipaaDevices from "./pages/admin/AdminHipaaDevices.tsx";
import AdminModelApplications from "./pages/admin/AdminModelApplications.tsx";
import AdminModelApplicationDetail from "./pages/admin/AdminModelApplicationDetail.tsx";

import StaffClinicalReviews from "./pages/staff/StaffClinicalReviews.tsx";
import StaffOrders from "./pages/staff/StaffOrders.tsx";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,        // 1 min — most reads don't change second-to-second
      gcTime: 5 * 60_000,       // keep cached pages warm for 5 min
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <ConfirmDialogHost />

        <AuthProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/services" element={<Services />} />
              <Route path="/services/:slug" element={<ServiceDetail />} />
              <Route path="/reviews" element={<Reviews />} />
              <Route path="/specials" element={<Navigate to="/services" replace />} />
              <Route path="/faq" element={<FAQ />} />
              <Route path="/model" element={<Model />} />
              <Route path="/quiz" element={<Quiz />} />
              <Route path="/journal" element={<Journal />} />
              <Route path="/journal/:slug" element={<JournalPost />} />
              <Route path="/refer" element={<Navigate to="/account?tab=profile" replace />} />
              <Route path="/promotion" element={<Navigate to="/services" replace />} />
              <Route path="/june-specials" element={<Navigate to="/services" replace />} />
              <Route path="/pricing" element={<Navigate to="/services" replace />} />
              <Route path="/book" element={<Book />} />
              <Route path="/booking-confirmation" element={<BookingStatus />} />
              <Route path="/booking/:token" element={<BookingStatus />} />
              <Route path="/feedback/:token" element={<Feedback />} />
              <Route path="/photos/:token" element={<PhotoUpload />} />
              <Route path="/intake" element={<PatientIntake />} />
              <Route path="/intake/:token" element={<PatientIntake />} />
              <Route path="/account/intake" element={<PatientIntake />} />
              <Route path="/account/intake/:token" element={<PatientIntake />} />

              <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
              <Route path="/staff/login" element={<StaffLogin />} />
              <Route path="/staff/mfa" element={<StaffMfa />} />
              <Route path="/staff/activate/:token" element={<StaffActivate />} />
              <Route path="/staff/forgot-password" element={<StaffForgotPassword />} />
              <Route path="/staff/reset-password" element={<StaffResetPassword />} />
              <Route path="/admin/login" element={<AdminLogin />} />

              <Route path="/admin">
                <Route element={<AdminLayout />}>
                  <Route path="clinical-templates" element={<AdminOnly><AdminClinicalTemplates /></AdminOnly>} />
                  <Route path="marketing-hub" element={<AdminOnly><AdminMarketingHub /></AdminOnly>} />
                  <Route path="payroll" element={<OwnerOnly><AdminPayroll /></OwnerOnly>} />
                  <Route path="services" element={<AdminOnly><AdminServices /></AdminOnly>} />
                  <Route path="model-applications" element={<AdminOnly><AdminModelApplications /></AdminOnly>} />
                  <Route path="model-applications/:id" element={<AdminOnly><AdminModelApplicationDetail /></AdminOnly>} />
                  <Route path="productivity" element={<AdminFinancialOnly><AdminProductivity /></AdminFinancialOnly>} />
                  <Route path="finances" element={<AdminFinancialOnly><AdminFinances /></AdminFinancialOnly>} />
                  <Route path="audit" element={<AdminOrPrivacyOnly><AdminAudit /></AdminOrPrivacyOnly>} />
                  <Route path="terminal" element={<AdminFinancialOnly><AdminTerminalSettings /></AdminFinancialOnly>} />
                  <Route path="pos-config" element={<AdminFinancialOnly><AdminPosConfig /></AdminFinancialOnly>} />
                  <Route path="hub" element={<AdminOnly><AdminHub /></AdminOnly>} />
                  <Route path="no-show-charges" element={<AdminFinancialOnly><AdminNoShowCharges /></AdminFinancialOnly>} />
                  <Route path="rewards" element={<AdminFinancialOnly><AdminRewards /></AdminFinancialOnly>} />
                  <Route path="intake-status" element={<AdminOnly><AdminIntakeDashboard /></AdminOnly>} />
                  <Route path="sms-snippets" element={<AdminOnly><AdminSmsSnippets /></AdminOnly>} />
                  <Route path="tox-followup" element={<AdminOnly><AdminToxFollowup /></AdminOnly>} />
                  <Route path="device-presets" element={<AdminOrPrivacyOnly><AdminDevicePresets /></AdminOrPrivacyOnly>} />
                  <Route path="device-inventory" element={<AdminOrPrivacyOnly><AdminDevicePresets /></AdminOrPrivacyOnly>} />
                  <Route path="hipaa-devices" element={<AdminOrPrivacyOnly><AdminHipaaDevices /></AdminOrPrivacyOnly>} />
                  <Route path="treatment-plans" element={<AdminOnly><AdminTreatmentPlans /></AdminOnly>} />
                  <Route path="team" element={<AdminOnly><AdminTeam /></AdminOnly>} />
                  <Route path="patient-accounts" element={<AdminOnly><PatientAccountsView /></AdminOnly>} />
                  <Route path="security-officer" element={<AdminOrPrivacyOnly><AdminSecurityOfficer /></AdminOrPrivacyOnly>} />
                  <Route path="audit-report" element={<AdminOrPrivacyOnly><AdminAuditReport /></AdminOrPrivacyOnly>} />
                  <Route path="hipaa-policies" element={<AdminOrPrivacyOnly><AdminHipaaPolicies /></AdminOrPrivacyOnly>} />
                  <Route path="compliance/admin" element={<AdminOrPrivacyOnly><ComplianceAdmin /></AdminOrPrivacyOnly>} />
                  <Route path="breach-report" element={<AdminOrPrivacyOnly><AdminBreachReport /></AdminOrPrivacyOnly>} />
                  <Route path="vendors" element={<AdminOrPrivacyOnly><AdminVendors /></AdminOrPrivacyOnly>} />
                  <Route path="reports" element={<AdminOnly><AdminReports /></AdminOnly>} />
                  <Route path="clients" element={<AdminOnly><StaffClients /></AdminOnly>} />
                  <Route path="clients/:email" element={<AdminOnly><StaffClientDetail /></AdminOnly>} />
                  <Route path="clinical/clients" element={<AdminOnly><StaffClients /></AdminOnly>} />
                  <Route path="clinical/clients/:email" element={<AdminOnly><ClinicalClient /></AdminOnly>} />
                  <Route path="clinical" element={<AdminOnly><StaffClinical /></AdminOnly>} />
                  <Route path="clinical/notes" element={<AdminOnly><ChartNotesIndex /></AdminOnly>} />
                  <Route path="clinical/gfe" element={<AdminOnly><GFEIndex /></AdminOnly>} />
                  <Route path="clinical/cosign" element={<AdminOnly><StaffCosignQueue /></AdminOnly>} />
                  <Route path="me" element={<StaffMyProfile />} />
                  <Route path="my-profile" element={<Navigate to="/admin/me" replace />} />
                  <Route path="profile" element={<Navigate to="/admin/me" replace />} />
                  <Route path="help" element={<StaffHelp />} />
                  <Route path="compliance" element={<MyCompliance />} />
                </Route>
              </Route>

              <Route path="/staff">
                <Route path="marketing-hub" element={<Navigate to="/admin/marketing-hub" replace />} />
                <Route path="payroll" element={<Navigate to="/admin/payroll" replace />} />
                <Route path="services" element={<Navigate to="/admin/services" replace />} />
                <Route path="model-applications" element={<Navigate to="/admin/model-applications" replace />} />
                <Route path="model-applications/:id" element={<Navigate to="/admin/model-applications" replace />} />
                <Route path="productivity" element={<Navigate to="/admin/productivity" replace />} />
                <Route path="finances" element={<Navigate to="/admin/finances" replace />} />
                <Route path="audit" element={<Navigate to="/admin/audit" replace />} />
                <Route path="terminal" element={<Navigate to="/admin/terminal" replace />} />
                <Route path="pos-config" element={<Navigate to="/admin/pos-config" replace />} />
                <Route path="admin" element={<Navigate to="/admin/hub" replace />} />
                <Route path="no-show-charges" element={<Navigate to="/admin/no-show-charges" replace />} />
                <Route path="rewards" element={<Navigate to="/admin/rewards" replace />} />
                <Route path="intake-status" element={<Navigate to="/admin/intake-status" replace />} />
                <Route path="sms-snippets" element={<Navigate to="/admin/sms-snippets" replace />} />
                <Route path="tox-followup" element={<Navigate to="/admin/tox-followup" replace />} />
                <Route path="device-presets" element={<Navigate to="/admin/device-presets" replace />} />
                <Route path="device-inventory" element={<Navigate to="/admin/device-inventory" replace />} />
                <Route path="treatment-plans" element={<Navigate to="/admin/treatment-plans" replace />} />

                <Route element={<StaffLayout />}>
                  <Route index element={<StaffToday />} />
                  <Route path="dashboard" element={<Navigate to="/staff/today" replace />} />
                  <Route path="today" element={<StaffToday />} />
                  <Route path="security-officer" element={<AdminOrPrivacyOnly><AdminSecurityOfficer /></AdminOrPrivacyOnly>} />
                  <Route path="audit-report" element={<AdminOrPrivacyOnly><AdminAuditReport /></AdminOrPrivacyOnly>} />
                  <Route path="hipaa-policies" element={<AdminOrPrivacyOnly><AdminHipaaPolicies /></AdminOrPrivacyOnly>} />
                  <Route path="compliance/admin" element={<AdminOrPrivacyOnly><ComplianceAdmin /></AdminOrPrivacyOnly>} />
                  <Route path="breach-report" element={<AdminOrPrivacyOnly><AdminBreachReport /></AdminOrPrivacyOnly>} />
                  <Route path="vendors" element={<AdminOrPrivacyOnly><AdminVendors /></AdminOrPrivacyOnly>} />
                  <Route path="clinical-reviews" element={<MedicalDirectorOnly><StaffClinicalReviews /></MedicalDirectorOnly>} />
                  <Route path="orders" element={<MedicalDirectorOnly><StaffOrders /></MedicalDirectorOnly>} />
                  <Route path="reports" element={<AdminOrDirectorOnly><AdminReports /></AdminOrDirectorOnly>} />
                  <Route path="clinical-templates" element={<AdminOrDirectorOnly><AdminClinicalTemplates /></AdminOrDirectorOnly>} />
                  <Route path="inbox" element={<StaffInbox />} />
                  <Route path="calendar" element={<StaffCalendar />} />
                  <Route path="messages" element={<StaffMessages />} />
                  <Route path="availability" element={<Navigate to="/staff/my-schedule?tab=availability" replace />} />
                  <Route path="time-off" element={<Navigate to="/staff/my-schedule?tab=time-off" replace />} />
                  <Route path="my-schedule" element={<StaffMySchedule />} />
                  <Route path="consents" element={<Navigate to="/staff/clinical-templates?tab=consents" replace />} />
                  <Route path="inventory" element={<StaffInventory />} />
                  <Route path="inventory/burn" element={<Navigate to="/staff/inventory?tab=burn" replace />} />
                  <Route path="appointments/new" element={<StaffNewAppointment />} />
                  <Route path="appointments/:id" element={<StaffAppointmentDetail />} />
                  <Route path="clients" element={<StaffClients />} />
                  <Route path="patient-accounts" element={<PatientAccountsView />} />
                  <Route path="clients/:email" element={<StaffClientDetail />} />
                  <Route path="waitlist" element={<Navigate to="/staff/inbox?tab=waitlist" replace />} />
                  <Route path="feedback" element={<StaffFeedback />} />
                  <Route path="phi-audit" element={<Navigate to="/staff/audit-report" replace />} />
                  <Route path="marketing" element={<Navigate to="/admin/marketing-hub" replace />} />
                  <Route path="checkout" element={<StaffCheckout />} />
                  <Route path="checkout/:appointmentId" element={<StaffCheckout />} />
                  <Route path="post-op" element={<Navigate to="/staff/clinical-templates?tab=post-op" replace />} />
                  <Route path="pre-op" element={<Navigate to="/staff/clinical-templates?tab=pre-op" replace />} />
                  <Route path="help" element={<StaffHelp />} />
                  <Route path="time-clock" element={<StaffTimeClock />} />
                  <Route path="me" element={<StaffMyProfile />} />
                  <Route path="team" element={<AdminOrDirectorOnly><AdminTeam /></AdminOrDirectorOnly>} />
                  <Route path="my-profile" element={<Navigate to="/staff/me" replace />} />
                  <Route path="profile" element={<Navigate to="/staff/me" replace />} />
                  <Route path="schedule" element={<Navigate to="/staff/my-schedule" replace />} />
                  <Route path="clinical" element={<StaffClinical />} />
                  <Route path="clinical/notes" element={<ChartNotesIndex />} />
                  <Route path="clinical/gfe" element={<GFEIndex />} />
                  <Route path="clinical/cosign" element={<StaffCosignQueue />} />
                  <Route path="clinical/cosign-queue" element={<Navigate to="/staff/clinical/cosign" replace />} />
                  <Route path="cosign-queue" element={<StaffCosignQueue />} />
                  <Route path="perks" element={<Navigate to="/admin/marketing-hub?tab=perks" replace />} />
                  <Route path="quick-phrases" element={<Navigate to="/admin/clinical-templates?tab=quick-phrases" replace />} />
                  <Route path="outcomes" element={<Navigate to="/admin/reports?tab=outcomes" replace />} />
                  <Route path="clinical/clients" element={<Navigate to="/staff/clients" replace />} />
                  <Route path="clinical/clients/:email" element={<ClinicalClient />} />
                  <Route path="clinical/gfe/new" element={<ClinicalErrorBoundary><GFEForm /></ClinicalErrorBoundary>} />
                  <Route path="clinical/gfe/:id" element={<ClinicalErrorBoundary><GFEForm /></ClinicalErrorBoundary>} />
                  <Route path="clinical/notes/new" element={<ClinicalErrorBoundary><ChartNoteEditor /></ClinicalErrorBoundary>} />
                  <Route path="clinical/notes/:id" element={<ClinicalErrorBoundary><ChartNoteEditor /></ClinicalErrorBoundary>} />
                  <Route path="clinical/protocols" element={<Protocols />} />
                  <Route path="clinical/protocols/history/:protocolId" element={<ProtocolHistory />} />
                  <Route path="clinical/protocols/:id" element={<ProtocolEditor />} />
                  <Route path="clinical/encounters/new" element={<EncounterEditor />} />
                  <Route path="clinical/encounters/:id" element={<EncounterEditor />} />
                  <Route path="clinical/adverse-events" element={<StaffAdverseEvents />} />
                  <Route path="clinical/safety" element={<SafetyHub />} />
                  <Route path="clinical/vo/:runId" element={<VoProtocolRun />} />
                  <Route path="compliance" element={<MyCompliance />} />
                  <Route path="compliance/sign/:protocolId" element={<ComplianceSign />} />
                </Route>
              </Route>
              <Route path="/waitlist" element={<Waitlist />} />
              <Route path="/account/auth" element={<PatientAuth />} />
              <Route path="/account/change-password" element={<ForcePasswordChange />} />
              <Route path="/account" element={<PatientAccount />} />
              <Route path="/consents/:token" element={<PatientConsents />} />
              <Route path="/unsubscribe" element={<Unsubscribe />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/privacy-practices" element={<PrivacyPractices />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/san-jose" element={<LocationPage />} />


              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;


