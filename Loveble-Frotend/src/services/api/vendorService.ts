import { ApiClient } from "./client";

export type BaaStatus = "signed" | "pending" | "not_required" | "expired";

export interface Vendor {
  id: string;
  name: string;
  category: string | null;
  touches_phi: boolean;
  touchesPhi?: boolean;
  baa_required: boolean;
  baaRequired?: boolean;
  baa_status: BaaStatus;
  baaStatus?: BaaStatus;
  baa_signed_at?: string | null;
  baaSignedAt?: string | null;
  baa_renewal_at: string | null;
  baaRenewalAt?: string | null;
  contact_name?: string | null;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  website?: string | null;
  notes: string | null;
  is_active: boolean;
  isActive?: boolean;
  created_at?: string;
  createdAt?: string;
}

export interface CreateVendorPayload {
  name: string;
  category?: string | null;
  touchesPhi?: boolean;
  baaRequired?: boolean;
  baaStatus?: BaaStatus;
  baaSignedAt?: string | null;
  baaRenewalAt?: string | null;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  website?: string | null;
  notes?: string | null;
  isActive?: boolean;
}

export const vendorService = {
  /**
   * Get list of all vendors.
   */
  async getVendors(): Promise<Vendor[]> {
    const res = await ApiClient.get<Vendor[]>("/compliance/vendors");
    if (res.error) throw new Error(res.error);
    const rawList = res.data?.data || res.data || [];
    return rawList.map((r: any) => ({
      ...r,
      category: r.category || null,
      touches_phi: r.touchesPhi ?? r.touches_phi ?? false,
      baa_required: r.baaRequired ?? r.baa_required ?? true,
      baa_status: r.baaStatus || r.baa_status || "pending",
      baa_renewal_at: r.baaRenewalAt ? new Date(r.baaRenewalAt).toISOString().slice(0, 10) : (r.baa_renewal_at || null),
      is_active: r.isActive ?? r.is_active ?? true,
    }));
  },

  /**
   * Create a new vendor.
   */
  async createVendor(payload: CreateVendorPayload): Promise<Vendor> {
    const res = await ApiClient.post<Vendor>("/compliance/vendors", payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Update existing vendor.
   */
  async updateVendor(id: string, payload: Partial<CreateVendorPayload>): Promise<Vendor> {
    const res = await ApiClient.patch<Vendor>(`/compliance/vendors/${id}`, payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Deactivate / archive vendor.
   */
  async deleteVendor(id: string): Promise<Vendor> {
    const res = await ApiClient.delete<Vendor>(`/compliance/vendors/${id}`);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Get Vendor BAA Compliance Dashboard & Expiration status (R-52).
   */
  async getBaaDashboard(): Promise<{
    summary: {
      totalActiveVendors: number;
      baaRequiredCount: number;
      upcomingRenewalCount: number;
      expiredBaaCount: number;
      pendingBaaCount: number;
      compliantBaaCount: number;
    };
    upcomingRenewal: Vendor[];
    expiredBaa: Vendor[];
    pendingBaa: Vendor[];
    compliantBaa: Vendor[];
  }> {
    const res = await ApiClient.get<any>("/compliance/vendors-baa/dashboard");
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Run Server-Side BAA Reminder Engine (R-52).
   */
  async processBaaReminders(): Promise<{
    summary: { totalCandidates: number; processedCount: number; skippedDuplicateCount: number };
    details: any[];
  }> {
    const res = await ApiClient.post<any>("/compliance/vendors-baa/reminders/process", {});
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },
};

