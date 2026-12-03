/**
 * Admin & Security Officer Service for Express REST API Backend.
 */
import { ApiClient } from "./client";

export const adminService = {
  async getAuditLogs(params?: { limit?: number; page?: number }): Promise<any[]> {
    const res = await ApiClient.get<any[]>("/admin/audit-logs");
    return res.data || [];
  },

  async getVendors(): Promise<any[]> {
    const res = await ApiClient.get<any[]>("/admin/vendors");
    return res.data || [];
  },

  async getHipaaPolicies(): Promise<any[]> {
    const res = await ApiClient.get<any[]>("/compliance/policies");
    return res.data || [];
  },

  async createHipaaPolicy(payload: any): Promise<any> {
    const res = await ApiClient.post<any>("/compliance/policies/create", payload);
    if (res.error) throw new Error(res.error);
    return res.data;
  },

  async updatePolicyStatus(id: string, payload: any): Promise<any> {
    const res = await ApiClient.patch<any>(`/compliance/policies/${id}/status`, payload);
    if (res.error) throw new Error(res.error);
    return res.data;
  },

  async createPolicyVersion(payload: any): Promise<any> {
    const res = await ApiClient.post<any>("/compliance/policies", payload);
    if (res.error) throw new Error(res.error);
    return res.data;
  },

  async getPolicyVersions(id: string): Promise<any[]> {
    const res = await ApiClient.get<any[]>(`/compliance/policies/${id}/versions`);
    return res.data || [];
  },

  async getPolicyApprovals(id: string): Promise<any[]> {
    const res = await ApiClient.get<any[]>(`/compliance/policies/${id}/approvals`);
    return res.data || [];
  },

  async acknowledgePolicy(id: string, payload: any): Promise<any> {
    const res = await ApiClient.post<any>(`/compliance/policies/${id}/acknowledge`, payload);
    if (res.error) throw new Error(res.error);
    return res.data;
  },

  async getPolicyAcknowledgements(id: string): Promise<any[]> {
    const res = await ApiClient.get<any[]>(`/compliance/policies/${id}/acknowledgements`);
    return res.data || [];
  },

  async getTerminalSettings(): Promise<any> {
    const res = await ApiClient.get<any>("/admin/terminal-settings");
    return res.data || { mode: "standalone", reader_id: "reader_1" };
  },

  async updateTerminalSettings(settings: any): Promise<boolean> {
    const res = await ApiClient.post("/admin/terminal-settings", settings);
    return !res.error;
  },

  async getMarketingRecipients(): Promise<any[]> {
    const res = await ApiClient.get<any[]>("/compliance/marketing-recipients");
    return res.data || [];
  }
};


