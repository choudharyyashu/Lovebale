import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Loader2, Download, FileText, CheckCircle2, History, Save, Search, ShieldCheck, Lock,
  XCircle, FileSignature, AlertTriangle, Send, Trash2, Eye, BookOpen, Clock, Plus
} from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/components/ui/confirm";
import { adminService } from "@/services/api/adminService";

export type PolicyStatus = "draft" | "review" | "approved" | "archived";

export type Policy = {
  id: string;
  slug: string;
  title: string;
  category: string;
  summary: string | null;
  body_markdown: string;
  published_body_markdown?: string | null;
  version: number;
  status: PolicyStatus;
  approval_status?: "approved" | "pending_review" | "rejected";
  approved_by_name?: string | null;
  approved_at: string | null;
  effective_date: string | null;
  review_due_date: string | null;
  updated_at: string;
};

export interface AuditLogEntry {
  id: string;
  policy_id: string;
  action: "Policy Created" | "Policy Updated" | "Policy Published" | "Policy Rejected" | "Policy Deleted (draft only)" | "Staff Policy Acknowledged";
  officer_name: string;
  officer_role: string;
  timestamp: string;
  notes: string;
}

export type Version = {
  id: string;
  version: number;
  title: string;
  approved_at: string;
  approved_by_name: string;
  effective_date: string | null;
  body_markdown: string;
  summary: string | null;
};

export type StaffAcknowledgement = {
  id: string;
  policy_id: string;
  policy_title: string;
  version: number;
  staff_name: string;
  staff_email: string;
  acknowledged_at: string;
  signature_text: string;
};

function downloadFile(name: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminHipaaPolicies() {
  const { isPrivacyOfficer, user } = useAuth();
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Policy | null>(null);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [versions, setVersions] = useState<Version[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [acknowledgements, setAcknowledgements] = useState<StaffAcknowledgement[]>([]);

  // Dialog State
  const [versionHistoryOpen, setVersionHistoryOpen] = useState(false);
  const [selectedHistoryVersion, setSelectedHistoryVersion] = useState<Version | null>(null);
  const [signOpen, setSignOpen] = useState(false);
  const [staffSignName, setStaffSignName] = useState("");

  // Create Policy Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("Administrative Safeguards");
  const [newSummary, setNewSummary] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const serverPolicies = await adminService.getHipaaPolicies();
      setPolicies(serverPolicies || []);

      if (serverPolicies && serverPolicies.length > 0) {
        const activeId = selectedId && serverPolicies.some((p: Policy) => p.id === selectedId) ? selectedId : serverPolicies[0].id;
        setSelectedId(activeId);
        const activePolicy = serverPolicies.find((p: Policy) => p.id === activeId) || serverPolicies[0];
        setDraft({ ...activePolicy });
      } else {
        setSelectedId(null);
        setDraft(null);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load HIPAA policies from server");
      setPolicies([]);
      setDraft(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDraft(null);
      setVersions([]);
      setAuditLogs([]);
      setAcknowledgements([]);
      return;
    }
    const p = policies.find((x) => x.id === selectedId);
    if (p) {
      setDraft({ ...p });
    }

    // Fetch versions from backend
    adminService.getPolicyVersions(selectedId).then((res) => {
      const mappedVers: Version[] = (res || []).map((v: any) => ({
        id: v.id,
        version: v.versionNumber || v.version || 1,
        title: v.title,
        summary: v.summary || null,
        body_markdown: v.content || v.body_markdown || "",
        approved_at: v.createdAt || v.approved_at || new Date().toISOString(),
        approved_by_name: v.creator?.email || v.approved_by_name || "Privacy & Security Officer",
        effective_date: v.effectiveDate ? new Date(v.effectiveDate).toISOString().split("T")[0] : null,
      }));
      setVersions(mappedVers);
    }).catch(() => setVersions([]));

    // Fetch policy approval history from backend
    adminService.getPolicyApprovals(selectedId).then((res) => {
      const mappedLogs: AuditLogEntry[] = (res || []).map((a: any) => ({
        id: a.id,
        policy_id: a.policyId || selectedId,
        action: a.action === "created" ? "Policy Created" : a.action === "approved" ? "Policy Published" : a.action === "rejected" ? "Policy Rejected" : a.action === "acknowledged" ? "Staff Policy Acknowledged" : "Policy Updated",
        officer_name: a.actorName || "Privacy & Security Officer",
        officer_role: a.actorRole || "Officer",
        timestamp: a.createdAt,
        notes: a.notes || "",
      }));
      setAuditLogs(mappedLogs);
    }).catch(() => setAuditLogs([]));

    // Fetch staff policy acknowledgements from backend
    adminService.getPolicyAcknowledgements(selectedId).then((res) => {
      const mappedAcks: StaffAcknowledgement[] = (res || []).map((ack: any) => ({
        id: ack.id,
        policy_id: ack.policyId || selectedId,
        policy_title: p?.title || "",
        version: p?.version || 1,
        staff_name: ack.actorName || "Staff Member",
        staff_email: "",
        acknowledged_at: ack.createdAt,
        signature_text: ack.notes || "Signed electronically",
      }));
      setAcknowledgements(mappedAcks);
    }).catch(() => setAcknowledgements([]));
  }, [selectedId, policies]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return policies.filter(
      (p) =>
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.summary || "").toLowerCase().includes(q)
    );
  }, [policies, search]);

  // Create New Policy Entity
  const submitNewPolicy = async () => {
    if (!newTitle.trim()) {
      toast.error("Policy title is required");
      return;
    }

    setSaving(true);
    try {
      const title = newTitle.trim();
      const summary = newSummary.trim() || undefined;
      const category = newCategory || "Administrative Safeguards";
      const initialBody = `# ${title}\n\n${summary ? `> **Summary**: ${summary}\n\n` : ""}## 1. Purpose\nTo outline administrative, technical, and physical safeguards governing clinic operations.\n\n## 2. Scope\nApplies to all practice staff, contractors, and clinical systems handling ePHI.\n\n## 3. Policy & Procedures\n- All workforce members must comply with practice HIPAA guidelines.\n`;

      const created = await adminService.createHipaaPolicy({
        title,
        category,
        summary,
        bodyMarkdown: initialBody,
      });

      toast.success(`Created new policy "${title}"!`);
      setCreateOpen(false);
      setNewTitle("");
      setNewSummary("");
      await load();
      if (created?.id) {
        setSelectedId(created.id);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to create policy on server");
    } finally {
      setSaving(false);
    }
  };

  // Save Draft Revision
  const saveDraftRevision = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await adminService.updatePolicyStatus(draft.id, {
        title: draft.title,
        category: draft.category,
        summary: draft.summary,
        bodyMarkdown: draft.body_markdown,
        effectiveDate: draft.effective_date,
        reviewDueDate: draft.review_due_date,
        status: "draft",
        approvalStatus: "pending_review",
      });

      toast.success("Draft revision saved cleanly.");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save draft revision");
    } finally {
      setSaving(false);
    }
  };

  // Approve & Publish Policy Draft
  const approveAndPublish = async () => {
    if (!draft) return;
    if (!isPrivacyOfficer) {
      toast.error("Access Denied: Only Privacy & Security Officers can publish policies.");
      return;
    }

    const nextVersion = draft.status === "draft" ? draft.version + 1 : draft.version;

    if (
      !(await confirmDialog({
        title: `Publish Version ${nextVersion} of "${draft.title}"?`,
        description: `This draft will become the official active version v${nextVersion}. Previous version will be automatically archived in compliance history.`,
        confirmLabel: `Publish v${nextVersion}`,
      }))
    )
      return;

    setSaving(true);
    try {
      await adminService.updatePolicyStatus(draft.id, {
        title: draft.title,
        category: draft.category,
        summary: draft.summary,
        bodyMarkdown: draft.body_markdown,
        effectiveDate: draft.effective_date || new Date().toISOString().split("T")[0],
        reviewDueDate: draft.review_due_date,
        status: "approved",
        approvalStatus: "approved",
        notes: `Published official active version v${nextVersion}`,
      });

      toast.success(`Policy Published as v${nextVersion}!`);
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to publish policy");
    } finally {
      setSaving(false);
    }
  };

  // Reject Draft Revision
  const rejectDraft = async () => {
    if (!draft) return;
    if (!isPrivacyOfficer) {
      toast.error("Access Denied: Only Privacy & Security Officers can reject policy drafts.");
      return;
    }

    if (
      !(await confirmDialog({
        title: `Reject Draft for "${draft.title}"?`,
        description: "This draft revision will be rejected and returned to revision state.",
        destructive: true,
        confirmLabel: "Reject Draft",
      }))
    )
      return;

    setSaving(true);
    try {
      await adminService.updatePolicyStatus(draft.id, {
        approvalStatus: "rejected",
        notes: "Draft revision rejected by Privacy & Security Officer.",
      });

      toast.error("Draft revision rejected.");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to reject draft");
    } finally {
      setSaving(false);
    }
  };

  // Archive Policy
  const archivePolicy = async (targetId?: string) => {
    const idToArchive = targetId || draft?.id;
    if (!idToArchive) return;
    const policyToArchive = policies.find((p) => p.id === idToArchive) || draft;
    if (!policyToArchive) return;

    if (!isPrivacyOfficer) {
      toast.error("Access Denied: Only Privacy & Security Officers can archive policies.");
      return;
    }

    if (
      !(await confirmDialog({
        title: `Archive Policy "${policyToArchive.title}"?`,
        description: "Are you sure you want to archive this policy? The policy status will be updated to archived and preserved for audit records.",
        destructive: true,
        confirmLabel: "Archive Policy",
      }))
    )
      return;

    setSaving(true);
    try {
      await adminService.updatePolicyStatus(idToArchive, {
        status: "archived",
        notes: `Archived policy "${policyToArchive.title}"`,
      });

      toast.success(`Policy "${policyToArchive.title}" archived successfully`);
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to archive policy");
    } finally {
      setSaving(false);
    }
  };

  // Staff Policy E-Signature
  const submitStaffAcknowledgement = async () => {
    if (!draft) return;
    if (!staffSignName.trim()) {
      toast.error("Please enter your full name to sign this policy");
      return;
    }

    const name = staffSignName.trim();
    try {
      await adminService.acknowledgePolicy(draft.id, {
        signatureText: name,
      });

      toast.success(`Policy v${draft.version} signed by ${name}!`);
      setSignOpen(false);
      setStaffSignName("");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to sign policy");
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-serif text-2xl md:text-3xl font-medium tracking-tight text-foreground">
              HIPAA Policies & Compliance Governance
            </h1>
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 text-xs font-semibold px-2.5 py-0.5 rounded-full">
              <ShieldCheck className="h-3.5 w-3.5 mr-1 inline" /> Compliance Governance
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Official practice policy management, version history, staff sign-offs, and HIPAA compliance audit records.
          </p>
        </div>

        {isPrivacyOfficer && (
          <Button onClick={() => setCreateOpen(true)} className="h-9 text-xs gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground shadow-2xs">
            <Plus className="h-4 w-4" /> Create New Policy
          </Button>
        )}
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left List */}
        <div className="md:col-span-4 space-y-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Filter policies..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 text-xs h-9 bg-card border-border/80"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                COMPLIANCE POLICIES ({policies.length})
              </div>
            </div>
            {loading ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                <span className="text-xs">Loading compliance policies...</span>
              </div>
            ) : policies.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl p-4">
                No HIPAA policies registered in system. {isPrivacyOfficer ? "Click 'Create New Policy' to add initial practice policy." : ""}
              </div>
            ) : (
              filtered.map((p) => {
                const isSel = p.id === selectedId;
                const isDraft = p.status === "draft";
                const isArchived = p.status === "archived";
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSelectedId(p.id);
                      setDraft({ ...p });
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border text-xs transition ${
                      isSel
                        ? "border-primary bg-primary/5 shadow-2xs font-medium"
                        : "border-border/80 bg-card hover:bg-muted/40 text-muted-foreground"
                    }`}
                  >
                    <div className="font-semibold text-foreground flex items-center justify-between gap-2">
                      <span className="truncate">{p.title}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <Badge
                          variant="outline"
                          className={`text-[9px] font-bold uppercase px-1.5 py-0.5 ${
                            isArchived
                              ? "bg-muted text-muted-foreground border-border"
                              : isDraft
                              ? "bg-amber-500/15 text-amber-700 border-amber-500/30"
                              : "bg-emerald-500/15 text-emerald-700 border-emerald-500/30"
                          }`}
                        >
                          {isArchived ? "Archived" : isDraft ? "Draft" : `v${p.version}`}
                        </Badge>
                        {isPrivacyOfficer && !isArchived && (
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              archivePolicy(p.id);
                            }}
                            className="p-1 text-muted-foreground hover:text-amber-600 rounded hover:bg-amber-50 transition"
                            title="Archive Policy"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate mt-1">{p.summary || "No summary provided"}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Policy Detail / Editor */}
        <Card className="md:col-span-8 p-5 space-y-4 rounded-2xl border border-border/80 bg-card">
          {!draft ? (
            <div className="py-24 text-center text-xs text-muted-foreground">
              Select one of the compliance policies to view or edit.
            </div>
          ) : (
            <div className="space-y-4">
              {/* Header Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-serif text-lg font-semibold text-foreground">{draft.title}</h2>
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-bold uppercase ${
                        draft.status === "archived"
                          ? "bg-muted text-muted-foreground border-border"
                          : draft.status === "draft"
                          ? "bg-amber-500/15 text-amber-700 border-amber-500/30"
                          : "bg-emerald-500/15 text-emerald-700 border-emerald-500/30"
                      }`}
                    >
                      {draft.status === "archived" ? "Archived" : draft.status === "draft" ? "Draft Revision" : `v${draft.version} · Published`}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 font-mono">
                    Category: {draft.category} · Updated {new Date(draft.updated_at).toLocaleDateString()}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <Button variant="outline" size="sm" onClick={() => setVersionHistoryOpen(true)} className="h-8 text-xs gap-1.5">
                    <History className="h-3.5 w-3.5 text-primary" /> View Version History
                  </Button>

                  <Button variant="outline" size="sm" onClick={() => setSignOpen(true)} className="h-8 text-xs gap-1.5">
                    <FileSignature className="h-3.5 w-3.5 text-emerald-600" /> Sign Policy
                  </Button>
                </div>
              </div>

              {/* Status Banner */}
              <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs space-y-1">
                <div className="font-semibold text-foreground flex items-center justify-between">
                  <span>Policy Status & Approval Review</span>
                  <Badge variant="outline" className="text-[10px]">
                    {draft.status === "approved"
                      ? "🟢 Active Published Version (Locked for Audit)"
                      : draft.status === "archived"
                      ? "⚪ Archived Compliance Policy"
                      : "🟡 Draft Revision (Pending Officer Approval)"}
                  </Badge>
                </div>
                <div className="text-[11px] text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 pt-1 border-t border-border/50 font-mono">
                  <div>
                    Approved By: <strong>{draft.approved_by_name || "Privacy & Security Officer"}</strong>
                  </div>
                  <div>
                    Effective Date: <strong>{draft.effective_date || "2026-01-01"}</strong>
                  </div>
                  <div>
                    Staff Signatures: <strong>{acknowledgements.length} acknowledged</strong>
                  </div>
                </div>
              </div>

              {/* Content Form */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground font-medium">Summary</label>
                  <Input
                    value={draft.summary || ""}
                    onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                    className="mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium">Effective Date</label>
                  <Input
                    type="date"
                    value={draft.effective_date || ""}
                    onChange={(e) => setDraft({ ...draft, effective_date: e.target.value || null })}
                    className="mt-1 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium font-mono">Next Annual Review</label>
                  <Input
                    type="date"
                    value={draft.review_due_date || ""}
                    onChange={(e) => setDraft({ ...draft, review_due_date: e.target.value || null })}
                    className="mt-1 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-muted-foreground font-medium">Policy Markdown Content</label>
                <Textarea
                  value={draft.body_markdown}
                  onChange={(e) => setDraft({ ...draft, body_markdown: e.target.value })}
                  className="font-mono text-xs min-h-[360px] mt-1 bg-background border-border/80"
                />
              </div>

              {/* Action Toolbar */}
              <div className="flex flex-wrap gap-2 pt-3 border-t items-center justify-between">
                <div className="flex items-center gap-2 flex-wrap">
                  <Button onClick={saveDraftRevision} disabled={saving} variant="outline" size="sm" className="h-9 text-xs">
                    <Save className="h-3.5 w-3.5 mr-1.5" /> Save Draft
                  </Button>

                  {isPrivacyOfficer ? (
                    <>
                      <Button onClick={approveAndPublish} disabled={saving} size="sm" className="h-9 text-xs bg-emerald-600 hover:bg-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> Approve & Publish
                      </Button>

                      {draft.status === "draft" && (
                        <Button onClick={rejectDraft} disabled={saving} size="sm" variant="outline" className="h-9 text-xs border-amber-300 text-amber-800 hover:bg-amber-50">
                          <XCircle className="h-3.5 w-3.5 mr-1.5 text-amber-600" /> Reject Draft
                        </Button>
                      )}

                      {draft.status !== "archived" && (
                        <Button onClick={() => archivePolicy()} disabled={saving} size="sm" variant="outline" className="h-9 text-xs border-amber-300 text-amber-800 hover:bg-amber-50">
                          <XCircle className="h-3.5 w-3.5 mr-1.5 text-amber-600" /> Archive Policy
                        </Button>
                      )}
                    </>
                  ) : (
                    <Button disabled variant="outline" size="sm" className="h-9 text-xs opacity-60 cursor-not-allowed">
                      <Lock className="h-3.5 w-3.5 mr-1.5" /> Approval & Publishing Restricted to Security Officer
                    </Button>
                  )}
                </div>

                {draft.status === "approved" && (
                  <span className="text-[11px] text-muted-foreground italic flex items-center gap-1">
                    <Lock className="h-3 w-3 text-emerald-600" /> Published policy is locked. Edits create a new draft.
                  </span>
                )}
              </div>

              {/* Simplified Audit History */}
              {isPrivacyOfficer && (
                <div className="pt-4 border-t space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <History className="h-3.5 w-3.5 text-primary" /> Simplified Audit Log ({auditLogs.length} events)
                    </h3>
                    <span className="text-[11px] text-muted-foreground font-mono">{acknowledgements.length} staff signatures</span>
                  </div>

                  {auditLogs.length === 0 ? (
                    <div className="text-xs text-muted-foreground italic">No audit events recorded yet for this policy.</div>
                  ) : (
                    <div className="rounded-xl border border-border overflow-hidden bg-card text-xs">
                      <table className="w-full text-left">
                        <thead className="bg-muted/50 text-muted-foreground uppercase text-[10px] tracking-wider border-b border-border font-mono">
                          <tr>
                            <th className="p-2.5">Event Action</th>
                            <th className="p-2.5">Officer / User</th>
                            <th className="p-2.5">Details</th>
                            <th className="p-2.5 text-right">Timestamp</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {auditLogs.map((log) => (
                            <tr key={log.id} className="hover:bg-muted/30">
                              <td className="p-2.5 font-medium text-foreground">
                                <Badge variant="outline" className="text-[9px] font-semibold">
                                  {log.action}
                                </Badge>
                              </td>
                              <td className="p-2.5 text-muted-foreground">{log.officer_name}</td>
                              <td className="p-2.5 text-muted-foreground">{log.notes}</td>
                              <td className="p-2.5 text-right font-mono text-[10px] text-muted-foreground">
                                {new Date(log.timestamp).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Modal: View Version History */}
      <Dialog open={versionHistoryOpen} onOpenChange={setVersionHistoryOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg font-semibold flex items-center gap-2">
              <History className="h-5 w-5 text-primary" /> Historical Published Versions — {draft?.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Complete HIPAA compliance version history stored for audit inspection.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {versions.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">No historical versions archived yet.</div>
            ) : (
              versions.map((ver) => (
                <div key={ver.id} className="p-3.5 rounded-xl border border-border bg-card space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 border-emerald-500/30 text-[10px] font-bold">
                        v{ver.version} · Published
                      </Badge>
                      <span className="font-semibold text-foreground">{ver.title}</span>
                    </div>
                    <span className="text-[10px] font-mono text-muted-foreground">{new Date(ver.approved_at).toLocaleDateString()}</span>
                  </div>

                  <p className="text-[11px] text-muted-foreground">{ver.summary || "No summary provided."}</p>

                  <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-2 border-t border-border/50 font-mono">
                    <span>Approved By: {ver.approved_by_name || "Privacy & Security Officer"}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedHistoryVersion(ver)}
                      className="h-7 text-[11px] gap-1 text-primary"
                    >
                      <Eye className="h-3 w-3" /> View Markdown
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: View Specific Version Content */}
      <Dialog open={!!selectedHistoryVersion} onOpenChange={() => setSelectedHistoryVersion(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg font-semibold flex items-center justify-between">
              <span>{selectedHistoryVersion?.title} (Version v{selectedHistoryVersion?.version})</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadFile(
                    `${selectedHistoryVersion?.title.replace(/[^a-z0-9]/gi, "_")}_v${selectedHistoryVersion?.version}.md`,
                    selectedHistoryVersion?.body_markdown || "",
                    "text/markdown"
                  )
                }
                className="h-8 text-xs gap-1"
              >
                <Download className="h-3.5 w-3.5" /> Download Markdown
              </Button>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground font-mono">
              Published on {selectedHistoryVersion?.approved_at ? new Date(selectedHistoryVersion.approved_at).toLocaleString() : ""} by {selectedHistoryVersion?.approved_by_name}
            </DialogDescription>
          </DialogHeader>

          <div className="p-4 rounded-xl border border-border bg-muted/20 font-mono text-xs whitespace-pre-wrap max-h-[500px] overflow-y-auto">
            {selectedHistoryVersion?.body_markdown}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: Staff Policy E-Signature */}
      <Dialog open={signOpen} onOpenChange={setSignOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg font-semibold flex items-center gap-2">
              <FileSignature className="h-5 w-5 text-emerald-600" /> Sign Policy Acknowledgement
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Electronically sign and confirm that you have read and agree to comply with <strong>{draft?.title} (v{draft?.version})</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-semibold text-foreground">Your Full Legal Name</label>
              <Input
                placeholder="e.g., Kiem Vukadinovic, NP"
                value={staffSignName}
                onChange={(e) => setStaffSignName(e.target.value)}
                className="mt-1 text-xs h-9"
              />
            </div>
            <div className="p-3 rounded-xl bg-muted/40 text-[11px] text-muted-foreground space-y-1 font-mono">
              <div>Policy Title: {draft?.title}</div>
              <div>Policy Version: v{draft?.version}</div>
              <div>Timestamp: {new Date().toLocaleString()}</div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t">
            <Button variant="outline" size="sm" onClick={() => setSignOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={submitStaffAcknowledgement} className="bg-emerald-600 hover:bg-emerald-700 text-xs">
              Electronically Sign & Submit
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal: Create New Policy */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg font-semibold flex items-center gap-2">
              <Plus className="h-5 w-5 text-primary" /> Create New HIPAA Policy
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Add a new practice policy to the HIPAA compliance registry.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-semibold text-foreground">Policy Title</label>
              <Input
                placeholder="e.g., Device Encryption & Remote Access Policy"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="mt-1 text-xs h-9"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Category</label>
              <Select value={newCategory} onValueChange={setNewCategory}>
                <SelectTrigger className="mt-1 h-9 text-xs bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Administrative Safeguards">Administrative Safeguards</SelectItem>
                  <SelectItem value="Technical Safeguards">Technical Safeguards</SelectItem>
                  <SelectItem value="Physical Safeguards">Physical Safeguards</SelectItem>
                  <SelectItem value="Privacy & Clinical Safeguards">Privacy & Clinical Safeguards</SelectItem>
                  <SelectItem value="Workforce & System Security">Workforce & System Security</SelectItem>
                  <SelectItem value="Administrative & Ethical Governance">Administrative & Ethical Governance</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Summary (Optional)</label>
              <Textarea
                placeholder="Brief summary of policy requirements..."
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                className="mt-1 text-xs min-h-[80px]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t">
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={submitNewPolicy} className="bg-primary text-xs">
              Create Policy Draft
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
