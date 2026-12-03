import { ApiClient } from "./client";

export interface StaffTrainingRecord {
  id: string;
  staffId: string;
  policyVersionId?: string | null;
  trainingName: string;
  trainingType: string;
  status: 'assigned' | 'completed' | 'overdue' | 'expired';
  isAnnual: boolean;
  score?: number | null;
  assignedAt: string;
  completedAt?: string | null;
  acknowledgedAt?: string | null;
  expiresAt?: string | null;
  certificateUrl?: string | null;
  signatureData?: string | null;
  staff?: { id: string; fullName: string; user?: { email: string } };
  policyVersion?: { id: string; title: string; versionNumber: number };
}

export interface AssignTrainingPayload {
  staffId: string;
  policyVersionId?: string | null;
  trainingName?: string;
  trainingType?: string;
  isAnnual?: boolean;
  expiresAt?: string | null;
  completed?: boolean;
  score?: number | null;
  certificateUrl?: string | null;
  signatureData?: string | null;
}

export interface CompleteTrainingPayload {
  score?: number;
  certificateUrl?: string;
  signatureData?: string;
}

export const staffTrainingService = {
  /**
   * Assign / create staff training record.
   */
  async assignTraining(payload: AssignTrainingPayload): Promise<StaffTrainingRecord> {
    const res = await ApiClient.post<StaffTrainingRecord>("/compliance/training-records", payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Get training records for a specific staff member.
   */
  async getStaffTraining(staffId: string): Promise<StaffTrainingRecord[]> {
    const res = await ApiClient.get<StaffTrainingRecord[]>(`/compliance/training-records/staff/${staffId}`);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data || [];
  },

  /**
   * Get all training records across workforce (Admin / Privacy Officer).
   */
  async getAllTrainingRecords(params?: { status?: string; staffId?: string; isAnnual?: boolean }): Promise<StaffTrainingRecord[]> {
    const query = new URLSearchParams();
    if (params?.status) query.append("status", params.status);
    if (params?.staffId) query.append("staffId", params.staffId);
    if (params?.isAnnual !== undefined) query.append("isAnnual", String(params.isAnnual));

    const queryString = query.toString();
    const endpoint = `/compliance/training-records${queryString ? `?${queryString}` : ""}`;
    const res = await ApiClient.get<StaffTrainingRecord[]>(endpoint);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data || [];
  },

  /**
   * Complete training record.
   */
  async completeTraining(id: string, payload: CompleteTrainingPayload): Promise<StaffTrainingRecord> {
    const res = await ApiClient.post<StaffTrainingRecord>(`/compliance/training-records/${id}/complete`, payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Acknowledge annual HIPAA training requirement for authenticated staff member (R-43).
   */
  async acknowledgeAnnualHipaa(payload?: { trainingName?: string; yearVersion?: string; signatureData?: string }): Promise<StaffTrainingRecord & { alreadyAcknowledged?: boolean }> {
    const res = await ApiClient.post<any>("/compliance/annual-hipaa/acknowledge", payload || {});
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Get workforce-wide annual HIPAA acknowledgment dashboard summary (Admin / Privacy Officer).
   */
  async getAnnualHipaaDashboard(): Promise<{
    summary: { totalStaff: number; completed: number; assigned: number; overdue: number };
    workforce: Array<{
      staffId: string;
      fullName: string;
      title: string | null;
      email: string | null;
      complianceStatus: 'completed' | 'assigned' | 'overdue' | 'expired';
      latestRecord: StaffTrainingRecord | null;
      totalHistoricalCount: number;
    }>;
  }> {
    const res = await ApiClient.get<any>("/compliance/annual-hipaa/dashboard");
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },
};

