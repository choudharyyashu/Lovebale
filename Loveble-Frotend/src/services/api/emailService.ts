import { ApiClient } from "./client";

export interface EmailProviderStatus {
  providerConfigured: boolean;
  provider: string;
  from: string;
}

export const emailService = {
  /**
   * Get email provider configuration status.
   */
  async getStatus(): Promise<EmailProviderStatus> {
    const res = await ApiClient.get<EmailProviderStatus>("/email/status");
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data || { providerConfigured: false, provider: "resend", from: "" };
  },

  /**
   * Send Welcome Email to a new user / patient account.
   */
  async sendWelcomeEmail(payload: { to: string; name: string; patientId?: string }): Promise<any> {
    const res = await ApiClient.post<any>("/email/send-welcome", payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Send Appointment Confirmation Email.
   */
  async sendAppointmentConfirmation(payload: {
    to: string;
    patientName: string;
    appointmentDate: string;
    serviceName: string;
    patientId?: string;
  }): Promise<any> {
    const res = await ApiClient.post<any>("/email/send-appointment-confirmation", payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },
};
