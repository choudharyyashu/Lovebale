import { useEffect, useState } from "react";
import { ApiClient } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ShieldCheck, Plus, Loader2, Calendar, AlertCircle } from "lucide-react";
import { toast } from "sonner";

export interface ExternalDisclosure {
  id: string;
  patientId: string;
  disclosedTo: string;
  purpose: string;
  descriptionOfPhi: string;
  disclosedBy: string;
  disclosedAt: string;
  retentionUntil: string;
  patient?: {
    id: string;
    firstName: string;
    lastName: string;
  };
  discloser?: {
    id: string;
    fullName: string;
  };
}

export function ClientExternalDisclosuresCard({
  clientEmail,
  patientId,
}: {
  clientEmail?: string;
  patientId?: string;
}) {
  const [disclosures, setDisclosures] = useState<ExternalDisclosure[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    disclosedTo: "",
    purpose: "",
    descriptionOfPhi: "",
  });

  const loadDisclosures = async () => {
    if (!patientId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await ApiClient.get<{ success: boolean; data: ExternalDisclosure[] }>(
        `/compliance/external-disclosures/patient/${patientId}`
      );
      if (res.error) {
        setErrorMsg(res.error);
        toast.error(res.error);
        setDisclosures([]);
      } else if (res.data?.data && Array.isArray(res.data.data)) {
        setDisclosures(res.data.data);
      } else if (Array.isArray(res.data)) {
        setDisclosures(res.data as any);
      } else {
        setDisclosures([]);
      }
    } catch (err: any) {
      const msg = err?.message || "Could not load external disclosure history.";
      setErrorMsg(msg);
      toast.error(msg);
      setDisclosures([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (patientId) {
      loadDisclosures();
    } else {
      setLoading(false);
    }
  }, [patientId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) {
      toast.error("Patient ID unavailable. Cannot log disclosure.");
      return;
    }
    if (!form.disclosedTo.trim() || form.disclosedTo.trim().length < 2) {
      toast.error("Please enter recipient name (at least 2 characters).");
      return;
    }
    if (!form.purpose.trim() || form.purpose.trim().length < 5) {
      toast.error("Please enter purpose of disclosure (at least 5 characters).");
      return;
    }
    if (!form.descriptionOfPhi.trim() || form.descriptionOfPhi.trim().length < 5) {
      toast.error("Please describe PHI items disclosed (at least 5 characters).");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        patientId,
        disclosedTo: form.disclosedTo.trim(),
        purpose: form.purpose.trim(),
        descriptionOfPhi: form.descriptionOfPhi.trim(),
      };

      const res = await ApiClient.post<{ success: boolean; data: ExternalDisclosure; message?: string }>(
        "/compliance/external-disclosures",
        payload
      );

      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(res.data?.message || "External PHI disclosure logged — HIPAA §164.528 secured");
        setForm({
          disclosedTo: "",
          purpose: "",
          descriptionOfPhi: "",
        });
        setOpen(false);
        ApiClient.clearCache(`/compliance/external-disclosures/patient/${patientId}`);
        await loadDisclosures();
      }
    } catch (err: any) {
      toast.error(err?.message || "Could not log disclosure.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-serif text-xl">Accounting of External Disclosures</h3>
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px]">
              <ShieldCheck className="h-3 w-3 mr-1" /> HIPAA §164.528
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Mandatory log of all external PHI releases (referrals, legal subpoenas, insurance claims) with mandatory 6-year retention.
          </p>
        </div>
        <Button
          onClick={() => setOpen(true)}
          disabled={!patientId}
          className="rounded-full size-sm gap-1.5 shrink-0"
        >
          <Plus className="h-4 w-4" /> Log External Disclosure
        </Button>
      </div>

      {!patientId ? (
        <div className="text-center py-6 text-xs text-muted-foreground border border-dashed rounded-xl p-4 flex items-center justify-center gap-2">
          <AlertCircle className="h-4 w-4 text-amber-500" />
          <span>Patient record ID is loading or unavailable. Select a patient chart to view disclosure log.</span>
        </div>
      ) : loading ? (
        <div className="py-8 text-center"><Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" /></div>
      ) : errorMsg ? (
        <div className="text-center py-6 text-xs text-destructive border border-destructive/20 rounded-xl p-4">
          {errorMsg}
        </div>
      ) : disclosures.length === 0 ? (
        <div className="text-center py-8 text-xs text-muted-foreground border border-dashed rounded-xl p-6">
          No external disclosures logged for this patient yet.
        </div>
      ) : (
        <div className="divide-y divide-border/60 rounded-xl border border-border/80 bg-muted/10 overflow-hidden">
          {disclosures.map((d) => (
            <div key={d.id} className="p-4 space-y-2 hover:bg-muted/20 transition">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-xs text-foreground flex items-center gap-2">
                    Disclosed to: {d.disclosedTo}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5"><b>Purpose:</b> {d.purpose}</div>
                </div>
                <div className="text-[11px] text-muted-foreground font-mono shrink-0 flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> Disclosed: {new Date(d.disclosedAt).toLocaleDateString()}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/40 gap-2">
                <span>PHI Disclosed: <strong className="text-foreground font-normal">{d.descriptionOfPhi}</strong></span>
                <span>Retention Until: <strong className="text-foreground font-normal">{new Date(d.retentionUntil).toLocaleDateString()}</strong></span>
                <span>Logged by: <strong className="text-foreground font-normal">{d.discloser?.fullName || "Staff Member"}</strong></span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dialog Form */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Log External PHI Disclosure</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4 pt-2">
            <div>
              <Label className="text-xs">Recipient / External Organization Name *</Label>
              <Input
                required
                placeholder="e.g. Quest Diagnostics, Dr. Smith Dermatology, Legal Subpoena"
                value={form.disclosedTo}
                onChange={(e) => setForm({ ...form, disclosedTo: e.target.value })}
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">Purpose &amp; Legal Basis *</Label>
              <Textarea
                required
                rows={2}
                placeholder="Detail why PHI was disclosed (e.g. Specialist Referral, Court Subpoena, Patient Authorized)"
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">Description of PHI Disclosed *</Label>
              <Input
                required
                placeholder="e.g. Lab requisition, biopsy findings, treatment history summary"
                value={form.descriptionOfPhi}
                onChange={(e) => setForm({ ...form, descriptionOfPhi: e.target.value })}
                className="mt-1 text-xs"
              />
            </div>

            <div className="text-[11px] text-muted-foreground bg-muted/40 p-2.5 rounded-lg border">
              <b>HIPAA §164.530(j) Compliance:</b> External disclosure records are automatically assigned a mandatory 6-year retention lock upon filing.
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <ShieldCheck className="h-3.5 w-3.5 mr-1" />} Save Disclosure Entry
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

