/**
 * Patient Intake & Profile Service for Express REST API Backend.
 */
import { ApiClient } from "./client";

export const patientService = {
  async getPublicIntake(token: string): Promise<any> {
    const res = await ApiClient.get<any>(`/public-client-intake?token=${encodeURIComponent(token)}`);
    if (res.error) throw new Error(res.error);
    return res.data;
  },

  async submitPublicIntake(token: string, payload: any): Promise<any> {
    const res = await ApiClient.post<any>("/public-client-intake", { token, payload });
    if (res.error) throw new Error(res.error);
    return res.data;
  },

  async getMe(): Promise<any> {
    const res = await ApiClient.get<any>("/patient/me");
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  async getMyAppointments(): Promise<any[]> {
    const res = await ApiClient.get<any>("/patient/my-appointments");
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data || [];
  },

  async getMyConsents(): Promise<any[]> {
    const res = await ApiClient.get<any>("/patient/my-consents");
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data || [];
  },

  async recordMarketingConsent(payload: { email: string; firstName?: string; lastName?: string; marketingConsent: boolean }): Promise<any> {
    const res = await ApiClient.post<any>("/patients/public/marketing-consent", payload);
    if (res.error) throw new Error(res.error);
    return res.data;
  },

  async verifyUnsubscribeToken(token: string): Promise<any> {
    const res = await ApiClient.get<any>(`/patients/public/unsubscribe-verify?token=${encodeURIComponent(token)}`);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  async executeUnsubscribe(token: string): Promise<any> {
    const res = await ApiClient.post<any>("/patients/public/unsubscribe", { token });
    if (res.error) throw new Error(res.error);
    return res.data;
  },

  async exportMedicalRecord(sections?: string[]): Promise<any> {
    const query = sections && sections.length > 0 ? `?sections=${encodeURIComponent(sections.join(","))}` : "";
    const res = await ApiClient.get<any>(`/patient/export-medical-record${query}`);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  async submitAmendmentRequest(payload: {
    recordCategory: string;
    currentText?: string;
    requestedCorrection: string;
    rationale: string;
    noteId?: string;
  }): Promise<any> {
    const res = await ApiClient.post<any>("/patient/amendment-requests", payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  async getMyAmendmentRequests(): Promise<any[]> {
    const res = await ApiClient.get<any>("/patient/amendment-requests");
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data || [];
  },

  async getNppStatus(): Promise<{ patientId: string; acknowledged: boolean; acknowledgedAt: string | null; nppVersion: string | null }> {
    const res = await ApiClient.get<any>("/patient/npp-status");
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  async acknowledgeNpp(nppVersion: string): Promise<any> {
    const res = await ApiClient.post<any>("/patient/npp-acknowledge", { nppVersion });
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },
};




