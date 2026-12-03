import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import {
  FileCheck, FileText, ArrowLeft, Loader2, AlertTriangle, ShieldCheck, CheckCircle2,
  Calendar, Users, Filter, CheckSquare, Clock, XCircle, ChevronRight, PenTool,
} from "lucide-react";
import { toast } from "sonner";
import { clinicalService } from "@/services/api/clinicalService";
import { useAuth } from "@/hooks/useAuth";
import { MiniSignaturePad } from "@/components/clinical/MiniSignaturePad";

interface QueueItem {
  id: string;
  type: "gfe" | "assessment";
  patientName: string;
  patientId: string;
  serviceName: string;
  providerName: string;
  createdAt: string;
  signedAt: string | null;
  month: string;
  status: "pending" | "signed" | "overdue";
  canSign: boolean;
}

interface ComplianceReport {
  month: string;
  totalPatientsSeen: number;
  totalGfe: number;
  gfeSigned: number;
  gfePending: number;
  totalAssessments: number;
  assessmentsSigned: number;
  assessmentsPending: number;
  overdueSignatures: number;
}

export default function StaffClinicalReviews() {
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const { user, isMedicalDirector, loading: authLoading } = useAuth();
  const activeTab = sp.get("tab") || "queue";

  const handleTabChange = (val: string) => {
    setSp({ tab: val });
  };

  // State
  const [queueItems, setQueueItems] = useState<QueueItem[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Filters
  const currentMonthStr = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const [monthFilter, setMonthFilter] = useState<string>(currentMonthStr);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  // Report state
  const [reportMonth, setReportMonth] = useState<string>(currentMonthStr);
  const [report, setReport] = useState<ComplianceReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState<any[]>([]);

  // Bulk Sign Modal
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkSigning, setBulkSigning] = useState(false);
  const [signatureText, setSignatureText] = useState("");
  const [signaturePng, setSignaturePng] = useState<string | null>(null);

  // Month options for dropdowns (current + past 6 months)
  const monthOptions = useMemo(() => {
    const list: { value: string; label: string }[] = [];
    const now = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const val = d.toISOString().slice(0, 7);
      const label = d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
      list.push({ value: val, label });
    }
    return list;
  }, []);

  // Fetch Queue & Notifications
  const loadData = async () => {
    setLoadingQueue(true);
    try {
      const [queueData, notifData] = await Promise.all([
        clinicalService.getMdComplianceQueue(monthFilter === "all" ? undefined : monthFilter, statusFilter, typeFilter),
        clinicalService.getMdNotifications(),
      ]);
      setQueueItems(queueData ?? []);
      setNotifications(notifData ?? []);
    } catch (e: any) {
      toast.error("Failed to load clinical signature queue");
    } finally {
      setLoadingQueue(false);
    }
  };

  // Fetch Report
  const loadReport = async () => {
    setLoadingReport(true);
    try {
      const data = await clinicalService.getMdComplianceReport(reportMonth);
      setReport(data);
    } catch {
      toast.error("Failed to load compliance report");
    } finally {
      setLoadingReport(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    loadData();
  }, [authLoading, monthFilter, statusFilter, typeFilter]);

  useEffect(() => {
    if (authLoading || activeTab !== "report") return;
    loadReport();
  }, [authLoading, reportMonth, activeTab]);

  // Bulk selection calculations
  const eligibleItems = useMemo(() => {
    return queueItems.filter((i) => i.canSign);
  }, [queueItems]);

  const allEligibleSelected = useMemo(() => {
    return eligibleItems.length > 0 && eligibleItems.every((i) => selectedIds.includes(i.id));
  }, [eligibleItems, selectedIds]);

  const toggleSelectAll = () => {
    if (allEligibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(eligibleItems.map((i) => i.id));
    }
  };

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectedItemsToSign = useMemo(() => {
    return queueItems.filter((i) => selectedIds.includes(i.id) && i.canSign);
  }, [queueItems, selectedIds]);

  // Execute Bulk Sign
  const handleConfirmBulkSign = async () => {
    if (!isMedicalDirector) {
      toast.error("Only Medical Directors are authorized to execute MD e-signatures.");
      return;
    }

    if (selectedItemsToSign.length === 0) {
      toast.error("No eligible unsigned documents selected.");
      return;
    }

    if (!signatureText.trim()) {
      toast.error("Please enter your electronic signature name to confirm.");
      return;
    }

    setBulkSigning(true);
    try {
      const payloadItems = selectedItemsToSign.map((i) => ({ id: i.id, type: i.type }));
      const res = await clinicalService.bulkSignMdDocuments(payloadItems, signaturePng || undefined);
      toast.success(`Successfully bulk signed ${res.signedCount} document(s).`);
      setBulkModalOpen(false);
      setSelectedIds([]);
      setSignatureText("");
      setSignaturePng(null);
      loadData();
      if (activeTab === "report") loadReport();
    } catch (e: any) {
      toast.error(e?.message || "Failed to execute bulk signing.");
    } finally {
      setBulkSigning(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate("/staff/today")} className="h-7 px-2 text-xs text-muted-foreground">
              <ArrowLeft className="h-3.5 w-3.5 mr-1" /> Dashboard
            </Button>
            <Badge variant="outline" className="bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20 font-medium text-[10px]">
              Clinical Governance
            </Badge>
          </div>
          <h1 className="font-serif text-xl sm:text-2xl font-medium tracking-tight">Medical Director Monthly Governance</h1>
          <p className="text-xs text-muted-foreground">
            Monthly review, e-signing, bulk authorization, and compliance reporting for Good Faith Exams (GFE) and Clinical Assessments.
          </p>
        </div>
      </div>

      {/* Recurring Unsigned Document Alert Banner */}
      {notifications.length > 0 && (
        <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5 sm:mt-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold text-amber-900 dark:text-amber-200 text-sm">{notifications[0].title}</div>
              <div className="text-amber-800 dark:text-amber-300 mt-0.5">{notifications[0].message}</div>
            </div>
          </div>
          <Button
            size="sm"
            className="h-8 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-medium text-xs shrink-0 self-end sm:self-auto"
            onClick={() => {
              handleTabChange("queue");
              if (notifications[0]?.overdueCount > 0) {
                setStatusFilter("overdue");
              } else {
                setStatusFilter("pending");
              }
            }}
          >
            Review Pending Queue <ChevronRight className="h-3.5 w-3.5 ml-1" />
          </Button>
        </div>
      )}

      {/* Main Navigation Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <TabsList className="w-full sm:w-auto justify-start bg-muted/60 p-1 rounded-xl gap-1 border border-border">
          <TabsTrigger value="queue" className="gap-2 text-xs rounded-lg">
            <FileCheck className="h-3.5 w-3.5 text-purple-600" /> Monthly Signature Queue ({queueItems.length})
          </TabsTrigger>
          <TabsTrigger value="report" className="gap-2 text-xs rounded-lg">
            <FileText className="h-3.5 w-3.5 text-blue-600" /> Monthly Compliance Report
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Monthly Signature Queue */}
        <TabsContent value="queue" className="mt-6 space-y-4">
          <Card className="p-5 border border-border bg-card shadow-xs space-y-5 rounded-2xl">
            {/* Queue Controls & Filters */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="font-serif text-lg font-medium tracking-tight flex items-center gap-2">
                  <PenTool className="h-4.5 w-4.5 text-purple-600" /> GFE & Clinical Assessment Signature Queue
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Filter by month, document type, or signature status. Bulk sign eligible pending items.
                </p>
              </div>

              {/* Action Bar */}
              <div className="flex items-center gap-2 shrink-0">
                {isMedicalDirector && (
                  <Button
                    size="sm"
                    disabled={selectedItemsToSign.length === 0}
                    onClick={() => setBulkModalOpen(true)}
                    className="h-8 text-xs rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-medium shadow-xs"
                  >
                    <CheckSquare className="h-3.5 w-3.5 mr-1.5" /> Bulk Sign Selected ({selectedItemsToSign.length})
                  </Button>
                )}
              </div>
            </div>

            {/* Filter Toolbar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-muted/30 rounded-xl border border-border text-xs">
              <div>
                <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
                  Calendar Month
                </Label>
                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="w-full h-8 rounded-lg border border-input bg-background px-2.5 text-xs"
                >
                  <option value="all">All Calendar Months</option>
                  {monthOptions.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
                  Signature Status
                </Label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full h-8 rounded-lg border border-input bg-background px-2.5 text-xs"
                >
                  <option value="all">All Statuses (Pending, Signed, Overdue)</option>
                  <option value="pending">Pending Signature</option>
                  <option value="overdue">Overdue Signatures</option>
                  <option value="signed">Signed</option>
                </select>
              </div>

              <div>
                <Label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
                  Document Type
                </Label>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="w-full h-8 rounded-lg border border-input bg-background px-2.5 text-xs"
                >
                  <option value="all">All Document Types</option>
                  <option value="gfe">Good Faith Exam (GFE)</option>
                  <option value="assessment">Clinical Assessment</option>
                </select>
              </div>
            </div>

            {/* Queue Table */}
            <div className="rounded-xl border border-border overflow-hidden bg-card">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/40 text-muted-foreground uppercase text-[10px] tracking-wider border-b border-border font-medium">
                    <tr>
                      {isMedicalDirector && (
                        <th className="p-3 w-10 text-center">
                          <Checkbox
                            checked={allEligibleSelected}
                            onCheckedChange={toggleSelectAll}
                            disabled={eligibleItems.length === 0}
                            title="Select all eligible unsigned documents"
                          />
                        </th>
                      )}
                      <th className="p-3">Patient</th>
                      <th className="p-3">Doc Type</th>
                      <th className="p-3">Service / Visit</th>
                      <th className="p-3">Provider</th>
                      <th className="p-3">Created Date</th>
                      <th className="p-3">Month</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {loadingQueue ? (
                      <tr>
                        <td colSpan={9} className="text-center py-8 text-muted-foreground">
                          <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                        </td>
                      </tr>
                    ) : queueItems.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="text-center py-12 text-muted-foreground">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <CheckCircle2 className="h-8 w-8 text-emerald-500/60" />
                            <span className="font-medium text-xs text-foreground">No documents found matching selected filters.</span>
                            <span className="text-[11px] text-muted-foreground">All required GFE & Assessment documents are up to date.</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      queueItems.map((item) => {
                        const isSelected = selectedIds.includes(item.id);
                        const dateStr = item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-US") : "—";

                        return (
                          <tr key={item.id} className={`hover:bg-muted/30 transition ${isSelected ? "bg-purple-500/5" : ""}`}>
                            {isMedicalDirector && (
                              <td className="p-3 text-center">
                                <Checkbox
                                  checked={isSelected}
                                  onCheckedChange={() => toggleSelectItem(item.id)}
                                  disabled={!item.canSign}
                                />
                              </td>
                            )}
                            <td className="p-3 font-semibold text-foreground">{item.patientName}</td>
                            <td className="p-3">
                              <Badge
                                variant="outline"
                                className={
                                  item.type === "gfe"
                                    ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20 text-[10px]"
                                    : "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20 text-[10px]"
                                }
                              >
                                {item.type === "gfe" ? "GFE" : "Assessment"}
                              </Badge>
                            </td>
                            <td className="p-3 text-muted-foreground">{item.serviceName}</td>
                            <td className="p-3 text-muted-foreground">{item.providerName}</td>
                            <td className="p-3 text-muted-foreground">{dateStr}</td>
                            <td className="p-3 font-mono text-[11px] text-muted-foreground">{item.month}</td>
                            <td className="p-3">
                              {item.status === "signed" ? (
                                <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20 text-[10px]" variant="outline">
                                  <CheckCircle2 className="h-3 w-3 mr-1" /> Signed
                                </Badge>
                              ) : item.status === "overdue" ? (
                                <Badge className="bg-destructive/10 text-destructive border-destructive/20 text-[10px]" variant="outline">
                                  <XCircle className="h-3 w-3 mr-1" /> Overdue
                                </Badge>
                              ) : (
                                <Badge className="bg-amber-500/10 text-amber-700 border-amber-500/20 text-[10px]" variant="outline">
                                  <Clock className="h-3 w-3 mr-1" /> Pending Signature
                                </Badge>
                              )}
                            </td>
                            <td className="p-3 text-right">
                              {item.type === "gfe" ? (
                                <Button size="sm" asChild variant="outline" className="h-7 text-xs rounded-lg">
                                  <Link
                                    to={`/staff/clinical/gfe/${item.id}?from=${encodeURIComponent("/staff/clinical-reviews")}`}
                                    state={{ from: "/staff/clinical-reviews" }}
                                  >
                                    Review GFE
                                  </Link>
                                </Button>
                              ) : (
                                <Button size="sm" asChild variant="outline" className="h-7 text-xs rounded-lg">
                                  <Link
                                    to={`/staff/clinical/notes/${item.id}?from=${encodeURIComponent("/staff/clinical-reviews")}`}
                                    state={{ from: "/staff/clinical-reviews" }}
                                  >
                                    Review Chart
                                  </Link>
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* Tab 2: Monthly Compliance Report (ABSOLUTE 0 FINANCIAL DATA) */}
        <TabsContent value="report" className="mt-6 space-y-4">
          <Card className="p-5 border border-border bg-card shadow-xs space-y-5 rounded-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="font-serif text-lg font-medium tracking-tight flex items-center gap-2">
                  <FileText className="h-4.5 w-4.5 text-blue-600" /> Monthly Medical Director Clinical Activity Report
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Monthly clinical volume, GFE completion, Assessment review counts, and overdue signature tracking.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Label className="text-xs font-semibold text-muted-foreground">Select Month:</Label>
                <select
                  value={reportMonth}
                  onChange={(e) => setReportMonth(e.target.value)}
                  className="h-8 rounded-lg border border-input bg-background px-3 text-xs font-medium"
                >
                  {monthOptions.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadingReport ? (
              <div className="text-center py-12">
                <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
              </div>
            ) : report ? (
              <div className="space-y-6">
                {/* Metric Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Card 1: Total Patients */}
                  <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Total Patients Seen</span>
                      <Users className="h-4 w-4 text-blue-600" />
                    </div>
                    <div className="text-2xl font-serif font-bold text-foreground">{report.totalPatientsSeen}</div>
                    <div className="text-[11px] text-muted-foreground">Unique patient visits in {report.month}</div>
                  </div>

                  {/* Card 2: GFEs Status */}
                  <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Good Faith Exams (GFE)</span>
                      <ShieldCheck className="h-4 w-4 text-purple-600" />
                    </div>
                    <div className="text-2xl font-serif font-bold text-foreground">
                      {report.gfeSigned} <span className="text-xs font-sans text-muted-foreground">/ {report.totalGfe} Signed</span>
                    </div>
                    <div className="text-[11px] text-muted-foreground">{report.gfePending} GFE(s) pending signature</div>
                  </div>

                  {/* Card 3: Assessments Status */}
                  <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-1">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Clinical Assessments</span>
                      <FileCheck className="h-4 w-4 text-emerald-600" />
                    </div>
                    <div className="text-2xl font-serif font-bold text-foreground">
                      {report.assessmentsSigned} <span className="text-xs font-sans text-muted-foreground">/ {report.totalAssessments} Signed</span>
                    </div>
                    <div className="text-[11px] text-muted-foreground">{report.assessmentsPending} Assessment(s) pending signature</div>
                  </div>

                  {/* Card 4: Overdue Signatures */}
                  <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/5 space-y-1">
                    <div className="flex items-center justify-between text-xs text-destructive">
                      <span>Overdue Signatures</span>
                      <AlertTriangle className="h-4 w-4 text-destructive" />
                    </div>
                    <div className="text-2xl font-serif font-bold text-destructive">{report.overdueSignatures}</div>
                    <div className="text-[11px] text-destructive/80">From prior calendar months</div>
                  </div>
                </div>

                {/* Report Table */}
                <div className="rounded-xl border border-border p-4 bg-card space-y-3">
                  <h3 className="font-serif text-sm font-semibold">Monthly Breakdown Summary</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-2 p-3 bg-muted/30 rounded-xl border border-border">
                      <div className="font-semibold text-foreground flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-blue-600" /> GFE Compliance Breakdown
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/50">
                        <span className="text-muted-foreground">Total GFEs Created:</span>
                        <span className="font-semibold">{report.totalGfe}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/50">
                        <span className="text-muted-foreground">Signed GFEs:</span>
                        <span className="font-semibold text-emerald-600">{report.gfeSigned}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-muted-foreground">Pending GFEs:</span>
                        <span className="font-semibold text-amber-600">{report.gfePending}</span>
                      </div>
                    </div>

                    <div className="space-y-2 p-3 bg-muted/30 rounded-xl border border-border">
                      <div className="font-semibold text-foreground flex items-center gap-1.5">
                        <FileCheck className="h-4 w-4 text-purple-600" /> Clinical Assessment Breakdown
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/50">
                        <span className="text-muted-foreground">Total Assessments Created:</span>
                        <span className="font-semibold">{report.totalAssessments}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-border/50">
                        <span className="text-muted-foreground">Signed Assessments:</span>
                        <span className="font-semibold text-emerald-600">{report.assessmentsSigned}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-muted-foreground">Pending Assessments:</span>
                        <span className="font-semibold text-amber-600">{report.assessmentsPending}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </Card>
        </TabsContent>
      </Tabs>

      {/* Bulk Sign Confirmation Modal */}
      <Dialog open={bulkModalOpen} onOpenChange={setBulkModalOpen}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden border-border rounded-2xl shadow-xl">
          <div className="bg-purple-500/10 p-5 border-b border-purple-500/20">
            <DialogTitle className="font-serif text-lg font-medium text-purple-900 dark:text-purple-300 flex items-center gap-2">
              <CheckSquare className="h-5 w-5 text-purple-600" /> Confirm Bulk E-Signature ({selectedItemsToSign.length} Documents)
            </DialogTitle>
            <DialogDescription className="text-xs text-purple-700 dark:text-purple-400 mt-1">
              Review selected GFE & Assessment documents below. Signing applies your Medical Director electronic authorization and creates an audit record for each item.
            </DialogDescription>
          </div>

          <div className="p-5 space-y-4 text-xs max-h-[60vh] overflow-y-auto">
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-foreground">Selected Documents to Sign:</Label>
              <div className="space-y-1.5 max-h-40 overflow-y-auto p-2 bg-muted/40 rounded-xl border border-border">
                {selectedItemsToSign.map((item) => (
                  <div key={item.id} className="p-2 bg-background rounded-lg border border-border flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-foreground">{item.patientName}</span>
                      <span className="text-[11px] text-muted-foreground ml-2">({item.serviceName})</span>
                    </div>
                    <Badge variant="outline" className="text-[10px]">
                      {item.type.toUpperCase()}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 bg-purple-500/5 rounded-xl border border-purple-500/20 space-y-1.5">
              <div className="font-semibold text-purple-900 dark:text-purple-300 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-purple-600" /> Supervising Physician Attestation
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed italic">
                "I have reviewed the clinical necessity for the selected GFE and Assessment documents and hereby authorize & e-sign under California Medical Board guidelines."
              </p>
            </div>

            <MiniSignaturePad
              fullName={signatureText}
              onFullNameChange={setSignatureText}
              signaturePng={signaturePng || ""}
              onSignatureChange={(png) => setSignaturePng(png)}
              label="Draw Signature (Optional)"
              nameLabel={`Type '${user?.email || "Medical Director"}' to confirm`}
            />
          </div>

          <DialogFooter className="p-4 bg-muted/30 border-t border-border flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setBulkModalOpen(false)} disabled={bulkSigning} className="h-8 rounded-lg text-xs font-medium">
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleConfirmBulkSign}
              disabled={bulkSigning || !signatureText.trim()}
              className="h-8 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-medium"
            >
              {bulkSigning ? "Signing..." : `Authorize & Sign ${selectedItemsToSign.length} Document(s)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

