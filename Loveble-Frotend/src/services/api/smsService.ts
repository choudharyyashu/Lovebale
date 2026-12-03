import { ApiClient } from "./client";

export interface SmsProviderStatus {
  providerConfigured: boolean;
  provider: string;
  fromNumber: string;
}

export const smsService = {
  /**
   * Get SMS provider configuration status.
   */
  async getStatus(): Promise<SmsProviderStatus> {
    const res = await ApiClient.get<SmsProviderStatus>("/sms/status");
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data || { providerConfigured: false, provider: "twilio", fromNumber: "" };
  },

  /**
   * Send Appointment Confirmation SMS.
   */
  async sendAppointmentConfirmation(payload: {
    to: string;
    patientName: string;
    appointmentDate: string;
    serviceName: string;
    patientId?: string;
  }): Promise<any> {
    const res = await ApiClient.post<any>("/sms/send-appointment-confirmation", payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Send Appointment Reminder SMS.
   */
  async sendAppointmentReminder(payload: {
    to: string;
    patientName: string;
    appointmentDate: string;
    serviceName: string;
    patientId?: string;
  }): Promise<any> {
    const res = await ApiClient.post<any>("/sms/send-appointment-reminder", payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Send Appointment Cancellation SMS.
   */
  async sendAppointmentCancellation(payload: {
    to: string;
    patientName: string;
    appointmentDate: string;
    serviceName: string;
    patientId?: string;
  }): Promise<any> {
    const res = await ApiClient.post<any>("/sms/send-appointment-cancellation", payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },
};
