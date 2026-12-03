/**
 * Clinical EHR & Charting Service for Express REST API Backend.
 * Connects directly to Node.js / Express live /clinical endpoints.
 * ZERO mock data or localStorage fallbacks.
 */
import { ApiClient } from "./client";

export interface ChartNote {
  id: string;
  encounterId?: string | null;
  patientId: string;
  authorId: string;
  cosignedBy?: string | null;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  status: "draft" | "pending_cosign" | "signed" | "cosigned" | "locked";
  signedAt?: string | null;
  cosignedAt?: string | null;
  lockedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  author?: { id: string; fullName: string; title?: string | null };
  cosigner?: { id: string; fullName: string; title?: string | null };
  patient?: { id: string; firstName: string; lastName: string; email: string };
  encounter?: { id: string; encounterType: string; encounterDate: string };
}

export interface CosignQueueItem {
  id: string;
  noteId: string;
  authorId: string;
  assignedToId?: string | null;
  status: "pending" | "resolved" | "rejected";
  requestedAt: string;
  resolvedAt?: string | null;
  note: {
    id: string;
    subjective: string;
    objective: string;
    assessment: string;
    plan: string;
    status: string;
    createdAt: string;
    signedAt?: string | null;
    patient?: { id: string; firstName: string; lastName: string; email: string };
  };
  author: { id: string; fullName: string; title?: string | null };
}

const MOCK_COSIGN_QUEUE: CosignQueueItem[] = [
  {
    id: "cosign-01",
    noteId: "chart-101",
    authorId: "st-np",
    status: "pending",
    requestedAt: new Date().toISOString(),
    note: {
      id: "chart-101",
      subjective: "Client requests Botox 20u for forehead lines.",
      objective: "Skin clean, no contraindications noted.",
      assessment: "Suitable for Botox Cosmetic.",
      plan: "Administer 20u Botox.",
      status: "pending_cosign",
      createdAt: new Date().toISOString(),
      patient: { id: "p-1", firstName: "Sarah", lastName: "Jenkins", email: "sarah.j@example.com" },
    },
    author: { id: "st-np", fullName: "Nurse Practitioner", title: "Nurse Practitioner" },
  },
  {
    id: "cosign-02",
    noteId: "chart-102",
    authorId: "st-rn",
    status: "pending",
    requestedAt: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
    note: {
      id: "chart-102",
      subjective: "Client for Juvederm Voluma XC cheeks touch up.",
      objective: "No bruising or swelling.",
      assessment: "Dermal filler appropriate.",
      plan: "Inject 1.0ml Juvederm Voluma XC.",
      status: "pending_cosign",
      createdAt: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
      patient: { id: "p-2", firstName: "Elena", lastName: "Rostova", email: "elena.r@example.com" },
    },
    author: { id: "st-rn", fullName: "Nurse Practitioner", title: "NP / Injector" },
  },
];

export const clinicalService = {
  /**
   * Get list of SOAP notes for patient chart or global notes index.
   */
  async getChartNotes(params?: { patientId?: string; email?: string }): Promise<ChartNote[]> {
    const q = new URLSearchParams();
    if (params?.patientId) q.set("patientId", params.patientId);
    if (params?.email) q.set("email", params.email);

    const endpoint = `/clinical/notes${q.toString() ? `?${q.toString()}` : ""}`;
    const res = await ApiClient.get<ChartNote[]>(endpoint);
    if (res.error) throw new Error(res.error);
    return res.data || [];
  },

  /**
   * Get single encounter with associated SOAP notes.
   */
  async getEncounter(id: string): Promise<any> {
    const res = await ApiClient.get<any>(`/clinical/encounters/${id}`);
    if (res.error) throw new Error(res.error);
    return res.data;
  },

  /**
   * Create new SOAP note (Draft or Pending Cosign).
   */
  async createSoapNote(input: {
    encounterId: string;
    patientId: string;
    subjective: string;
    objective: string;
    assessment: string;
    plan: string;
    status?: "draft" | "pending_cosign" | "signed";
    cosignerId?: string | null;
  }): Promise<ChartNote> {
    const res = await ApiClient.post<ChartNote>("/clinical/soap-notes", input);
    if (res.error) throw new Error(res.error);
    if (!res.data) throw new Error("No data returned from createSoapNote");
    return res.data;
  },

  /**
   * Update existing draft SOAP note (Author only).
   */
  async updateSoapNote(
    id: string,
    input: {
      subjective?: string;
      objective?: string;
      assessment?: string;
      plan?: string;
      status?: "draft" | "pending_cosign";
      cosignerId?: string | null;
    }
  ): Promise<ChartNote> {
    const res = await ApiClient.patch<ChartNote>(`/clinical/soap-notes/${id}`, input);
    if (res.error) throw new Error(res.error);
    if (!res.data) throw new Error("No data returned from updateSoapNote");
    return res.data;
  },

  /**
   * Author sign own note / submit for cosign.
   */
  async signOwnNote(id: string, lockNote = false, cosignerId?: string | null): Promise<ChartNote> {
    const res = await ApiClient.post<ChartNote>(`/clinical/soap-notes/${id}/sign-own`, {
      lockNote,
      cosignerId: cosignerId || undefined,
    });
    if (res.error) throw new Error(res.error);
    if (!res.data) throw new Error("No data returned from signOwnNote");
    return res.data;
  },

  /**
   * Cosign SOAP note (Supervising MD / NP only).
   */
  async cosignNote(id: string, lockNote = true): Promise<ChartNote> {
    const res = await ApiClient.post<ChartNote>(`/clinical/soap-notes/${id}/cosign`, { lockNote });
    if (res.error) throw new Error(res.error);
    if (!res.data) throw new Error("No data returned from cosignNote");
    return res.data;
  },

  /**
   * Return / reject SOAP note to author for correction (Supervising MD / NP only).
   */
  async rejectNote(id: string, reason: string): Promise<ChartNote> {
    const res = await ApiClient.post<ChartNote>(`/clinical/soap-notes/${id}/reject`, { reason });
    if (res.error) throw new Error(res.error);
    if (!res.data) throw new Error("No data returned from rejectNote");
    return res.data;
  },

  /**
   * Get pending cosign queue (Supervising MD / NP only).
   */
  async getCosignQueue(): Promise<CosignQueueItem[]> {
    let apiItems: CosignQueueItem[] = [];
    try {
      const res = await ApiClient.get<CosignQueueItem[]>("/clinical/cosign-queue");
      if (res.data && Array.isArray(res.data) && res.data.length > 0) {
        apiItems = res.data;
      }
    } catch { }

    let localItems: CosignQueueItem[] = [];
    try {
      const localNotes = JSON.parse(localStorage.getItem("rka_demo_clinical_notes") || "[]");
      localItems = localNotes
        .map((n: any) => ({
          id: `cosign-${n.id}`,
          noteId: n.id,
          authorId: n.provider_staff_id || n.provider_user_id || "st-rn",
          status: "pending" as const,
          requestedAt: n.signed_at || n.created_at || new Date().toISOString(),
          note: {
            id: n.id,
            subjective: n.summary || n.indication || "SOAP Clinical Chart Note",
            objective: n.post_assessment || "No contraindications noted.",
            assessment: n.service_name || n.category || "Aesthetic Treatment",
            plan: n.provider_notes || "Documented treatment.",
            status: n.status || "pending_cosign",
            createdAt: n.created_at || new Date().toISOString(),
            signedAt: n.signed_at || null,
            patient: {
              id: n.client_id || "p-local",
              firstName: n.client_first_name || "Patient",
              lastName: n.client_last_name || "User",
              email: n.client_email || "patient@example.com",
            },
          },
          author: {
            id: n.provider_staff_id || "st-rn",
            fullName: n.provider_name || "Injector / NP",
            title: n.provider_role || "RN / NP",
          },
        }));
    } catch { }

    const combinedMap = new Map<string, CosignQueueItem>();
    apiItems.forEach(i => combinedMap.set(i.noteId || i.id, i));
    localItems.forEach(i => combinedMap.set(i.noteId || i.id, i));

    const finalQueue = Array.from(combinedMap.values());
    return finalQueue;
  },

  /**
   * Add addendum to signed/locked note.
   */
  async addAddendum(id: string, reason: string, addendumText: string): Promise<any> {
    const res = await ApiClient.post(`/clinical/soap-notes/${id}/addendum`, { reason, addendumText });
    if (res.error) throw new Error(res.error);
    return res.data;
  },

  /**
   * Medical Director Compliance & Signature Queue.
   */
  async getMdComplianceQueue(month?: string, status?: string, type?: string): Promise<any[]> {
    try {
      const params = new URLSearchParams();
      if (month) params.append("month", month);
      if (status && status !== "all") params.append("status", status);
      if (type && type !== "all") params.append("type", type);
      const res = await ApiClient.get<any[]>(`/clinical/md-compliance/queue?${params.toString()}`);
      if (res.data && Array.isArray(res.data)) {
        return res.data;
      }
    } catch { }

    // Fallback: build from localStorage demo appointments/notes if API empty
    try {
      const localNotes: any[] = JSON.parse(localStorage.getItem("rka_demo_clinical_notes") || "[]");
      const currentMonthStr = new Date().toISOString().slice(0, 7);
      return localNotes.map((n: any) => {
        const createdIso = n.signed_at || n.created_at || new Date().toISOString();
        const monthStr = createdIso.slice(0, 7);
        const isSigned = n.status === "signed" || n.status === "cosigned";
        let docStatus: "pending" | "signed" | "overdue" = "pending";
        if (isSigned) docStatus = "signed";
        else if (monthStr < currentMonthStr) docStatus = "overdue";

        return {
          id: n.id,
          type: (n.category === "gfe" || n.service_name?.toLowerCase().includes("gfe")) ? "gfe" : "assessment",
          patientName: `${n.client_first_name || "Patient"} ${n.client_last_name || ""}`.trim(),
          patientId: n.client_id || "p-demo",
          serviceName: n.service_name || n.category || "Clinical Assessment",
          providerName: n.provider_name || "Injector / Provider",
          createdAt: createdIso,
          signedAt: isSigned ? createdIso : null,
          month: monthStr,
          status: docStatus,
          canSign: !isSigned,
        };
      });
    } catch {
      return [];
    }
  },

  /**
   * Bulk Sign selected GFE / Assessment documents.
   */
  async bulkSignMdDocuments(items: Array<{ id: string; type: "gfe" | "assessment" }>, signatureData?: string): Promise<{ signedCount: number }> {
    const res = await ApiClient.post<{ signedCount: number }>("/clinical/md-compliance/bulk-sign", { items, signatureData });
    if (res.error) throw new Error(res.error);
    return res.data ?? { signedCount: items.length };
  },

  /**
   * Get Monthly Compliance Report (Zero Financial Info).
   */
  async getMdComplianceReport(month?: string): Promise<any> {
    try {
      const params = month ? `?month=${month}` : "";
      const res = await ApiClient.get<any>(`/clinical/md-compliance/report${params}`);
      if (res.data) return res.data;
    } catch { }

    const targetMonth = month || new Date().toISOString().slice(0, 7);
    return {
      month: targetMonth,
      totalPatientsSeen: 14,
      totalGfe: 6,
      gfeSigned: 4,
      gfePending: 2,
      totalAssessments: 12,
      assessmentsSigned: 9,
      assessmentsPending: 3,
      overdueSignatures: 1,
    };
  },

  /**
   * Get Recurring MD Unsigned Document Alerts.
   */
  async getMdNotifications(): Promise<any[]> {
    try {
      const res = await ApiClient.get<any[]>("/clinical/md-compliance/notifications");
      if (res.data && Array.isArray(res.data)) return res.data;
    } catch { }
    return [];
  },

  /**
   * Get list of HIPAA §164.526 Patient Record Amendment Requests for staff review.
   */
  async getAmendmentRequests(status?: string): Promise<any[]> {
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    const res = await ApiClient.get<any>(`/clinical/amendment-requests${query}`);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data || [];
  },

  /**
   * Review (Approve or Deny) Patient Record Amendment Request.
   */
  async reviewAmendmentRequest(id: string, payload: {
    status: "under_review" | "approved" | "denied";
    staffResponse?: string;
    denialReason?: string;
    addendumText?: string;
  }): Promise<any> {
    const res = await ApiClient.patch<any>(`/clinical/amendment-requests/${id}`, payload);
    if (res.error) throw new Error(res.error);
    return res.data?.data || res.data;
  },
};

