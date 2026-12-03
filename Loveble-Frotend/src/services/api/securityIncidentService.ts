import { ApiClient } from "./client";

export interface SecurityIncident {
  id: string;
  incidentNumber: string;
  title: string;
  incidentType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'investigating' | 'contained' | 'resolved' | 'closed';
  discoveredAt: string;
  description: string;
  affectedSystems?: string;
  reportedBy: string;
  assignedUserId?: string;
  containmentActions?: string;
  investigationNotes?: string;
  resolution?: string;
  isPhiInvolved: boolean;
  breachDetermined: boolean;
  assessmentRationale?: string;
  assessedBy?: string;
  assessedAt?: string;
  breachReportId?: string;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
  reporter?: { id: string; email: string; staffProfile?: { fullName: string } };
  assignedUser?: { id: string; email: string; staffProfile?: { fullName: string } };
  assessor?: { id: string; email: string; staffProfile?: { fullName: string } };
  breachReport?: { id: string; breachType: string; status: string };
}

export interface CreateIncidentPayload {
  title: string;
  incidentType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  discoveredAt: string;
  description: string;
  affectedSystems?: string;
  assignedUserId?: string;
}

export interface UpdateIncidentPayload {
  status?: 'open' | 'investigating' | 'contained' | 'resolved' | 'closed';
  assignedUserId?: string | null;
  containmentActions?: string;
  investigationNotes?: string;
  resolution?: string;
}

export interface AssessBreachPayload {
  isPhiInvolved: boolean;
  breachDetermined: boolean;
  assessmentRationale: string;
  escalateToBreachReport?: boolean;
  patientsAffected?: number;
}

export const securityIncidentService = {
  /**
   * Create / report a new Security Incident.
   */
  async createIncident(payload: CreateIncidentPayload): Promise<SecurityIncident> {
    const res = await ApiClient.post<SecurityIncident>("/compliance/incidents", payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Get list of Security Incidents.
   */
  async getIncidents(params?: { status?: string; severity?: string; page?: number; limit?: number }): Promise<{ items: SecurityIncident[]; pagination: any }> {
    const query = new URLSearchParams();
    if (params?.status) query.append("status", params.status);
    if (params?.severity) query.append("severity", params.severity);
    if (params?.page) query.append("page", String(params.page));
    if (params?.limit) query.append("limit", String(params.limit));

    const queryString = query.toString();
    const endpoint = `/compliance/incidents${queryString ? `?${queryString}` : ""}`;
    const res = await ApiClient.get<any>(endpoint);
    if (res.error) throw new Error(res.error);
    return {
      items: res.data?.data || [],
      pagination: res.data?.pagination || { page: 1, limit: 50, total: 0, totalPages: 1 },
    };
  },

  /**
   * Get Security Incident details by ID.
   */
  async getIncidentById(id: string): Promise<SecurityIncident> {
    const res = await ApiClient.get<SecurityIncident>(`/compliance/incidents/${id}`);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Update Security Incident investigation, containment, resolution, or status.
   */
  async updateIncident(id: string, payload: UpdateIncidentPayload): Promise<SecurityIncident> {
    const res = await ApiClient.patch<SecurityIncident>(`/compliance/incidents/${id}`, payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Conduct CMIA / HIPAA Breach Determination and escalate to R-45 Breach Report.
   */
  async assessBreach(id: string, payload: AssessBreachPayload): Promise<SecurityIncident> {
    const res = await ApiClient.post<SecurityIncident>(`/compliance/incidents/${id}/assess-breach`, payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },

  /**
   * Get Breach & Incident Monitoring summary & actionable alert list (R-44).
   */
  async getBreachMonitoringSummary(): Promise<{
    summary: {
      openIncidentsCount: number;
      pendingAssessmentCount: number;
      unresolvedHighCriticalCount: number;
      activeBreachReportsCount: number;
      overdueDeadlinesCount: number;
    };
    alerts: Array<{
      id: string;
      alertType: string;
      severity: string;
      referenceId: string;
      referenceNumber: string;
      title: string;
      status: string;
      daysRemaining?: number | null;
      isOverdue: boolean;
      cmiaDeadline?: string;
      hipaaDeadline?: string;
    }>;
    openIncidents: SecurityIncident[];
    pendingAssessments: SecurityIncident[];
    activeBreaches: any[];
  }> {
    const res = await ApiClient.get<any>("/compliance/breach-monitoring");
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },
};

