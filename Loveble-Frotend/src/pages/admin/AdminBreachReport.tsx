import { useEffect, useState } from "react";
import { ApiClient, securityIncidentService } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/hooks/use-toast";
import { AlertTriangle, Loader2, ShieldAlert, Clock, BellRing, ShieldCheck } from "lucide-react";
import { usePageMeta } from "@/hooks/usePageMeta";

export interface BreachReport {
  id: string;
  reportedBy: string;
  breachType: string;
  description: string;
  patientsAffected: number;
  phiInvolved: boolean;
  discoveryDate: string;
  cmiaDeadline: string;
  hhsNotificationDate?: string | null;
  caAgNotificationDate?: string | null;
  remediationSteps?: string | null;
  status: "reported" | "under_review" | "notified" | "resolved";
  resolvedAt?: string | null;
  createdAt: string;
  reporter?: {
    id: string;
    email: string;
  };
}

const STATUS_STYLE: Record<string, string> = {
  reported: "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200",
  under_review: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200",
  notified: "bg-purple-100 text-purple-900 dark:bg-purple-900/40 dark:text-purple-200",
  resolved: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200",
};

const STATUS_LABELS: Record<string, string> = {
  reported: "Reported",
  under_review: "Under Review",
  notified: "Notified (CMIA/HHS)",
  resolved: "Resolved",
};

export default function AdminBreachReport() {
  usePageMeta({ title: "Report a possible breach" });
  const { user, isAdmin, isPrivacyOfficer } = useAuth();
  const canManage = isAdmin || isPrivacyOfficer;
  const [rows, setRows] = useState<BreachReport[]>([]);
  const [monitoringSummary, setMonitoringSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    breachType: "unauthorized_access",
    discoveryDate: new Date().toISOString().split("T")[0],
    description: "",
    patientsAffected: "0",
    phiInvolved: false,
    remediationSteps: "",
  });

  async function load() {
    setLoading(true);
    try {
      const [res, mon] = await Promise.all([
        ApiClient.get<{ success: boolean; data: BreachReport[] }>("/compliance/breach-reports").catch(() => null),
        securityIncidentService.getBreachMonitoringSummary().catch(() => null),
      ]);

      if (res?.data?.data && Array.isArray(res.data.data)) {
        setRows(res.data.data);
      } else if (Array.isArray(res?.data)) {
        setRows(res.data as any);
      }

      if (mon) {
        setMonitoringSummary(mon);
      }
    } catch (_e: any) {
      toast({ title: "Error", description: "Unable to load breach incident history.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }


  useEffect(() => {
    load();
  }, []);

  async function submit() {
    if (!form.description.trim() || form.description.trim().length < 10) {
      toast({
        title: "Description required",
        description: "Describe what happened (at least 10 characters).",
        variant: "destructive",
      });
      return;
    }

    if (!form.discoveryDate) {
      toast({
        title: "Discovery Date required",
        description: "Please specify the date when the breach was discovered.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    const payload = {
      breachType: form.breachType.trim() || "unauthorized_access",
      description: form.description.trim(),
      patientsAffected: form.patientsAffected ? parseInt(form.patientsAffected, 10) : 0,
      phiInvolved: form.phiInvolved,
      discoveryDate: form.discoveryDate,
      remediationSteps: form.remediationSteps.trim() || undefined,
    };

    try {
      const res = await ApiClient.post<{ success: boolean; data: BreachReport; message?: string }>(
        "/compliance/breach-reports",
        payload
      );

      if (res.error) {
        toast({ title: "Submission Failed", description: res.error, variant: "destructive" });
      } else {
        toast({
          title: "Report filed",
          description: res.data?.message || "The breach report has been logged with automated CMIA deadline.",
        });
        setForm({
          breachType: "unauthorized_access",
          discoveryDate: new Date().toISOString().split("T")[0],
          description: "",
          patientsAffected: "0",
          phiInvolved: false,
          remediationSteps: "",
        });
        ApiClient.clearCache("/compliance/breach-reports");
        await load();
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to submit breach report.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: "reported" | "under_review" | "notified" | "resolved") {
    setUpdatingId(id);
    try {
      const res = await ApiClient.patch<{ success: boolean; data: BreachReport; message?: string }>(
        `/compliance/breach-reports/${id}`,
        { status }
      );

      if (res.error) {
        toast({ title: "Update Failed", description: res.error, variant: "destructive" });
      } else {
        toast({
          title: "Status Updated",
          description: `Breach report status updated to ${STATUS_LABELS[status]}.`,
        });
        ApiClient.clearCache("/compliance/breach-reports");
        await load();
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to update breach report status.", variant: "destructive" });
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-8 space-y-6">
      <div>
        <h1 className="font-serif text-3xl flex items-center gap-2">
          <ShieldAlert className="h-7 w-7 text-red-600" /> Report a possible breach
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          File a security breach or incident report. Submissions are securely logged with automated CMIA 15-day notification countdown. Only Privacy Officers can update status.
        </p>
      </div>

      {/* BREACH MONITORING SUMMARY DASHBOARD (R-44) */}
      {monitoringSummary && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl border bg-card shadow-2xs space-y-1">
              <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Open Incidents</div>
              <div className="text-xl font-bold text-foreground">{monitoringSummary.summary?.openIncidentsCount || 0}</div>
            </div>
            <div className="p-3.5 rounded-xl border bg-card shadow-2xs space-y-1">
              <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Pending Assessment</div>
              <div className="text-xl font-bold text-amber-600 dark:text-amber-400">{monitoringSummary.summary?.pendingAssessmentCount || 0}</div>
            </div>
            <div className="p-3.5 rounded-xl border bg-card shadow-2xs space-y-1">
              <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Active Breaches</div>
              <div className="text-xl font-bold text-purple-600 dark:text-purple-400">{monitoringSummary.summary?.activeBreachReportsCount || 0}</div>
            </div>
            <div className="p-3.5 rounded-xl border bg-card shadow-2xs space-y-1">
              <div className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Overdue Deadlines</div>
              <div className="text-xl font-bold text-red-600 dark:text-red-400">{monitoringSummary.summary?.overdueDeadlinesCount || 0}</div>
            </div>
          </div>

          {/* Actionable Monitoring Alerts */}
          {monitoringSummary.alerts && monitoringSummary.alerts.length > 0 && (
            <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/50 dark:bg-red-950/20 p-4 space-y-3">
              <div className="flex items-center gap-2 font-semibold text-xs text-red-900 dark:text-red-200 uppercase tracking-wider">
                <BellRing className="h-4 w-4 text-red-600 animate-pulse" /> Active Breach &amp; Compliance Monitoring Alerts ({monitoringSummary.alerts.length})
              </div>
              <div className="space-y-2">
                {monitoringSummary.alerts.map((alert: any) => (
                  <div key={alert.id} className="flex flex-wrap items-center justify-between p-3 rounded-lg border bg-background text-xs gap-2 shadow-2xs">
                    <div className="space-y-0.5 max-w-lg">
                      <div className="font-semibold text-foreground flex items-center gap-1.5">
                        <Badge variant={alert.isOverdue ? "destructive" : "outline"} className="text-[10px]">
                          {alert.referenceNumber}
                        </Badge>
                        <span>{alert.title}</span>
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Status: <span className="font-medium text-foreground">{alert.status}</span>
                        {alert.daysRemaining !== null && alert.daysRemaining !== undefined && (
                          <span className="ml-2 font-medium text-destructive">
                            ({alert.isOverdue ? `${Math.abs(alert.daysRemaining)} days OVERDUE` : `${alert.daysRemaining} days remaining`})
                          </span>
                        )}
                      </div>
                    </div>
                    <Badge variant={alert.severity === "critical" ? "destructive" : "outline"} className="text-[10px] uppercase">
                      {alert.severity}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border bg-card p-5 space-y-4">
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-sm">

          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <div>File in good faith. If unsure whether it's a breach, file anyway — the Privacy Officer will assess. California CMIA requires 15-day notice on discovery.</div>
        </div>

        <div className="grid md:grid-cols-2 gap-3">
          <div>
            <Label>Incident Type *</Label>
            <Input
              value={form.breachType}
              onChange={(e) => setForm({ ...form, breachType: e.target.value })}
              placeholder="e.g. unauthorized_access, stolen_device, phishing"
            />
          </div>
          <div>
            <Label>Date of Discovery * (CMIA 15-day deadline baseline)</Label>
            <Input
              type="date"
              value={form.discoveryDate}
              onChange={(e) => setForm({ ...form, discoveryDate: e.target.value })}
            />
          </div>
        </div>

        <div>
          <Label>What happened? (Detailed Description) *</Label>
          <Textarea
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe the incident in detail (minimum 10 characters)."
          />
        </div>

        <div className="grid md:grid-cols-2 gap-3 items-center">
          <div>
            <Label>Approx. individuals/patients affected</Label>
            <Input
              type="number"
              min={0}
              value={form.patientsAffected}
              onChange={(e) => setForm({ ...form, patientsAffected: e.target.value })}
            />
          </div>
          <div className="flex items-center space-x-2 pt-5">
            <Checkbox
              id="phiInvolved"
              checked={form.phiInvolved}
              onCheckedChange={(checked) => setForm({ ...form, phiInvolved: !!checked })}
            />
            <label htmlFor="phiInvolved" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
              Protected Health Information (PHI) involved
            </label>
          </div>
        </div>

        <div>
          <Label>Immediate remediation steps / actions taken</Label>
          <Textarea
            rows={3}
            value={form.remediationSteps}
            onChange={(e) => setForm({ ...form, remediationSteps: e.target.value })}
            placeholder="e.g. revoked compromised credentials, isolated system, notified affected patients"
          />
        </div>

        <div className="flex justify-end">
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Submit report
          </Button>
        </div>
      </div>

      <div>
        <h2 className="font-serif text-xl mb-3">
          {canManage ? "All breach incident reports" : "Submitted breach reports"}
        </h2>
        {loading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No breach reports filed yet.
          </div>
        ) : (
          <div className="space-y-3">
            {rows.map((r) => (
              <div key={r.id} className="rounded-2xl border bg-card p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                      <span>Filed {new Date(r.createdAt).toLocaleString()}</span>
                      {r.reporter?.email && <span>by {r.reporter.email}</span>}
                      <span className="font-mono text-[10px] bg-muted px-1.5 py-0.5 rounded">Type: {r.breachType}</span>
                    </div>
                    <div className="text-sm mt-1.5 whitespace-pre-wrap">{r.description}</div>
                  </div>
                  <Badge className={STATUS_STYLE[r.status] || STATUS_STYLE.reported} variant="outline">
                    {STATUS_LABELS[r.status] || r.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-2 text-xs text-muted-foreground border-t">
                  <div><b>Discovered:</b> {new Date(r.discoveryDate).toLocaleDateString()}</div>
                  <div>
                    <b>CMIA Deadline:</b>{" "}
                    <span className="text-red-600 dark:text-red-400 font-semibold">
                      {new Date(r.cmiaDeadline).toLocaleDateString()}
                    </span>
                  </div>
                  <div><b>Patients Affected:</b> {r.patientsAffected}</div>
                  <div><b>PHI Involved:</b> {r.phiInvolved ? "Yes" : "No"}</div>
                </div>

                {r.remediationSteps && (
                  <div className="text-xs text-muted-foreground bg-muted/30 p-2 rounded">
                    <b>Remediation:</b> {r.remediationSteps}
                  </div>
                )}

                {canManage && (
                  <div className="flex gap-2 pt-2 flex-wrap items-center">
                    <span className="text-xs text-muted-foreground">Update Status:</span>
                    {(["reported", "under_review", "notified", "resolved"] as const).map((s) => (
                      <Button
                        key={s}
                        size="sm"
                        variant={r.status === s ? "default" : "outline"}
                        disabled={updatingId === r.id}
                        onClick={() => updateStatus(r.id, s)}
                      >
                        {updatingId === r.id && r.status !== s && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                        {STATUS_LABELS[s]}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

