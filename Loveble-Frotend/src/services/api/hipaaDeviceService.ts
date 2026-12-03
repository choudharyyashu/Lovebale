// Radiantilyk EMR — HIPAA IT Device Service Client
import { ApiClient } from "./client";

export interface HipaaItDevice {
  id: string;
  deviceName: string;
  deviceType: string; // Laptop, Desktop, iPad/Tablet, Work Phone, Other
  serialNumber: string;
  assignedUserId?: string | null;
  assignedUserName?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  operatingSystem?: string | null;
  isEncrypted: boolean;
  screenLockEnabled: boolean;
  status: "active" | "lost_stolen" | "decommissioned" | "disposed";
  dateAssigned?: string | null;
  lastSecurityReviewAt?: string | null;
  decommissionDate?: string | null;
  disposalDate?: string | null;
  disposalMethod?: string | null;
  disposalNotes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateHipaaDevicePayload {
  deviceName: string;
  deviceType: string;
  serialNumber: string;
  assignedUserId?: string | null;
  assignedUserName?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  operatingSystem?: string | null;
  isEncrypted?: boolean;
  screenLockEnabled?: boolean;
  status?: string;
  dateAssigned?: string | null;
  notes?: string | null;
}

export const hipaaDeviceService = {
  async listDevices(params?: { status?: string; deviceType?: string; search?: string }): Promise<HipaaItDevice[]> {
    const searchParams = new URLSearchParams();
    if (params?.status) searchParams.set("status", params.status);
    if (params?.deviceType) searchParams.set("deviceType", params.deviceType);
    if (params?.search) searchParams.set("search", params.search);

    const qs = searchParams.toString();
    const res = await ApiClient.get<HipaaItDevice[]>(`/compliance/hipaa-devices${qs ? `?${qs}` : ""}`);
    return res.data;
  },

  async getDeviceById(id: string): Promise<HipaaItDevice> {
    const res = await ApiClient.get<HipaaItDevice>(`/compliance/hipaa-devices/${id}`);
    return res.data;
  },

  async createDevice(payload: CreateHipaaDevicePayload): Promise<HipaaItDevice> {
    const res = await ApiClient.post<HipaaItDevice>("/compliance/hipaa-devices", payload);
    return res.data;
  },

  async updateDevice(id: string, payload: Partial<CreateHipaaDevicePayload>): Promise<HipaaItDevice> {
    const res = await ApiClient.patch<HipaaItDevice>(`/compliance/hipaa-devices/${id}`, payload);
    return res.data;
  },

  async decommissionOrDisposeDevice(
    id: string,
    params: {
      status: "decommissioned" | "disposed" | "lost_stolen";
      decommissionDate?: string;
      disposalDate?: string;
      disposalMethod?: string;
      disposalNotes?: string;
    }
  ): Promise<HipaaItDevice> {
    const res = await ApiClient.post<HipaaItDevice>(`/compliance/hipaa-devices/${id}/decommission`, params);
    return res.data;
  },
};
