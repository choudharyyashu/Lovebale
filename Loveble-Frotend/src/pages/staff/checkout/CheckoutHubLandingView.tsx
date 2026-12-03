import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { apiQuery } from "@/services/api";
import { isTestPatient } from "@/lib/testPatientFilter";
import { fetchApptServiceNames, combinedServiceLabel } from "@/lib/apptServices";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { format } from "date-fns";
import {
  Loader2,
  Search,
  Clock,
  Printer,
  CalendarPlus,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

interface ApptRow {
  id: string;
  client_first_name: string;
  client_last_name: string;
  client_email: string;
  client_phone: string;
  start_at: string;
  status: string;
  service_id?: string;
  service_name?: string;
  staff_name?: string;
  services_list?: any[];
  total_amount_cents?: number;
  checked_in_at?: string;
}

export function CheckoutHubLandingView() {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState<ApptRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<"all" | "booked" | "checked_in" | "ready" | "completed">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [summaryAppt, setSummaryAppt] = useState<ApptRow | null>(null);

  const fetchTodayAppointments = async () => {
    setLoading(true);
    try {
      const { data } = await apiQuery("appointments")
        .select("id, client_first_name, client_last_name, client_email, client_phone, start_at, status, service_id, service_name, staff_name, services_list, total_amount_cents, checked_in_at")
        .order("start_at", { ascending: true });

      let list: ApptRow[] = data ?? [];

      // Include local demo appointments if present & sync rescheduled start_at times
      try {
        const local = JSON.parse(localStorage.getItem("rka_demo_appointments") || "[]");
        for (const l of local) {
          if (!l.id) continue;
          const matchIdx = list.findIndex((a) => String(a.id) === String(l.id));
          if (matchIdx >= 0) {
            if (l.start_at || l.startAt) {
              list[matchIdx].start_at = l.start_at || l.startAt;
            }
            if (l.status) {
              list[matchIdx].status = l.status;
            }
          } else {
            list.push({
              id: String(l.id),
              client_first_name: l.client_first_name || l.clientFirstName || l.firstName || "",
              client_last_name: l.client_last_name || l.clientLastName || l.lastName || "",
              client_email: l.client_email || l.clientEmail || l.email || "",
              client_phone: l.client_phone || l.clientPhone || l.phone || "",
              start_at: l.start_at || l.startAt || new Date().toISOString(),
              status: l.status || "confirmed",
              service_id: l.service_id || l.serviceId || "",
              service_name: l.service_name || l.serviceName || "",
              staff_name: l.staff_name || l.staffName || "",
              total_amount_cents: l.total_amount_cents || 0,
            });
          }
        }
      } catch {}

      // Filter out test/garbage patients
      list = list.filter((a) => !isTestPatient(a));

      // Resolve live service names from service mapping
      const sids = [...new Set(list.map((a) => a.service_id).filter(Boolean))];
      const apptIds = list.map((a) => a.id);
      const [{ data: svcs }, apsvMap] = await Promise.all([
        sids.length ? apiQuery("services").select("id, name").in("id", sids) : Promise.resolve({ data: [] as any[] }),
        fetchApptServiceNames(apptIds),
      ]);

      const resolved = list.map((a) => ({
        ...a,
        service_name: a.service_name || combinedServiceLabel(a.id, apsvMap, svcs?.find((s: any) => s.id === a.service_id)?.name ?? "Aesthetic Service"),
      }));

      setAppointments(resolved);
    } catch (_e: any) {
      toast.error("Could not load live appointments");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTodayAppointments();
  }, []);

  const updateApptStatus = async (apptId: string, newStatus: string, label: string) => {
    try {
      // Update DB live
      await apiQuery("appointments")
        .update({ status: newStatus, ...(newStatus === "arrived" ? { checked_in_at: new Date().toISOString() } : {}) })
        .eq("id", apptId);

      // Update Local Storage
      try {
        const local = JSON.parse(localStorage.getItem("rka_demo_appointments") || "[]");
        const match = local.find((a: any) => String(a.id) === String(apptId));
        if (match) {
          match.status = newStatus;
          if (newStatus === "arrived") match.checked_in_at = new Date().toISOString();
          localStorage.setItem("rka_demo_appointments", JSON.stringify(local));
        }
      } catch {}

      // Update State
      setAppointments((prev) =>
        prev.map((a) => (String(a.id) === String(apptId) ? { ...a, status: newStatus } : a))
      );
      toast.success(`Status updated: ${label}`);
    } catch (_e: any) {
      toast.error("Failed to update status");
    }
  };

  const filteredAppts = useMemo(() => {
    return appointments.filter((a) => {
      const q = searchQuery.toLowerCase().trim();
      const fn = (a.client_first_name || "").toLowerCase();
      const ln = (a.client_last_name || "").toLowerCase();
      const em = (a.client_email || "").toLowerCase();
      const ph = (a.client_phone || "").toLowerCase();
      const svc = (a.service_name || "").toLowerCase();
      const stf = (a.staff_name || "").toLowerCase();

      if (q && !fn.includes(q) && !ln.includes(q) && !em.includes(q) && !ph.includes(q) && !svc.includes(q) && !stf.includes(q)) {
        return false;
      }

      const st = (a.status || "").toLowerCase();
      if (filterTab === "booked") return st === "booked" || st === "confirmed";
      if (filterTab === "checked_in") return st === "arrived" || st === "checked_in" || st === "in_treatment";
      if (filterTab === "ready") return st === "ready_for_checkout" || st === "completed_visit";
      if (filterTab === "completed") return st === "completed" || st === "paid";

      return true;
    });
  }, [appointments, searchQuery, filterTab]);

  const counts = useMemo(() => {
    let booked = 0, checked_in = 0, ready = 0, completed = 0;
    for (const a of appointments) {
      const st = (a.status || "").toLowerCase();
      if (st === "booked" || st === "confirmed") booked++;
      else if (st === "arrived" || st === "checked_in" || st === "in_treatment") checked_in++;
      else if (st === "ready_for_checkout" || st === "completed_visit") ready++;
      else if (st === "completed" || st === "paid") completed++;
    }
    return { all: appointments.length, booked, checked_in, ready, completed };
  }, [appointments]);

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <h1 className="font-serif text-2xl md:text-3xl font-medium tracking-tight">Check-in &amp; Checkout</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Today's patient schedule, check-ins, and point-of-sale checkouts.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={fetchTodayAppointments} className="rounded-full gap-1.5 text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {(
            [
              ["all", `All (${counts.all})`],
              ["booked", `Booked (${counts.booked})`],
              ["checked_in", `Checked In (${counts.checked_in})`],
              ["ready", `Ready for Checkout (${counts.ready})`],
              ["completed", `Completed (${counts.completed})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilterTab(k as any)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition shrink-0 ${
                filterTab === k
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient, provider..."
            className="pl-9 h-8.5 text-xs rounded-full"
          />
        </div>
      </div>

      {/* Appointment Table */}
      {loading ? (
        <div className="flex items-center justify-center p-12 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin mr-2" /> Loading today's schedule...
        </div>
      ) : filteredAppts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground space-y-2">
          <p className="text-sm font-medium text-foreground">No appointments found</p>
          <p className="text-xs">There are no appointments matching your current filter.</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b border-border font-medium text-muted-foreground uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Provider</th>
                  <th className="py-3 px-4">Service(s)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredAppts.map((a) => {
                  const patientName = `${a.client_first_name} ${a.client_last_name}`.trim() || "Guest Client";
                  const timeStr = a.start_at ? format(new Date(a.start_at), "h:mm a") : "Today";
                  const st = (a.status || "booked").toLowerCase();

                  return (
                    <tr key={a.id} className="hover:bg-muted/30 transition">
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-foreground text-sm">{patientName}</div>
                        <div className="text-[11px] text-muted-foreground">{a.client_email || a.client_phone || "—"}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-foreground">
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3 text-muted-foreground" /> {timeStr}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-muted-foreground">{a.staff_name || "—"}</td>
                      <td className="py-3.5 px-4">
                        <span className="font-medium text-foreground">{a.service_name || "—"}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        {(st === "booked" || st === "confirmed") && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold text-[10px]">
                            Booked
                          </span>
                        )}
                        {(st === "arrived" || st === "checked_in") && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold text-[10px]">
                            Checked In
                          </span>
                        )}
                        {st === "in_treatment" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 font-semibold text-[10px]">
                            In Treatment
                          </span>
                        )}
                        {(st === "ready_for_checkout" || st === "completed_visit") && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold text-[10px]">
                            Ready for Checkout
                          </span>
                        )}
                        {(st === "completed" || st === "paid") && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary text-secondary-foreground font-medium text-[10px]">
                            Completed
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {(st === "booked" || st === "confirmed") && (
                          <Button
                            size="sm"
                            onClick={() => updateApptStatus(a.id, "arrived", "Checked In")}
                            className="rounded-full h-7 text-xs px-3"
                          >
                            Check In
                          </Button>
                        )}
                        {(st === "arrived" || st === "checked_in" || st === "in_treatment") && (
                          <span className="text-[11px] text-muted-foreground font-medium italic">
                            {st === "in_treatment" ? "In Treatment" : "Checked In"}
                          </span>
                        )}
                        {(st === "ready_for_checkout" || st === "completed_visit") && (
                          <Button
                            size="sm"
                            onClick={() => navigate(`/staff/checkout/${a.id}`)}
                            className="rounded-full h-7 text-xs px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-xs"
                          >
                            Checkout →
                          </Button>
                        )}
                        {(st === "completed" || st === "paid") && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSummaryAppt(a)}
                            className="rounded-full h-7 text-xs px-3"
                          >
                            View Summary
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Completed Summary Modal */}
      {summaryAppt && (
        <Dialog open={!!summaryAppt} onOpenChange={() => setSummaryAppt(null)}>
          <DialogContent className="max-w-md rounded-2xl p-6">
            <DialogHeader>
              <DialogTitle className="font-serif text-lg">Visit &amp; Payment Summary</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 text-xs py-2">
              <div className="bg-muted/40 p-3 rounded-xl space-y-1">
                <div className="font-semibold text-foreground text-sm">
                  {summaryAppt.client_first_name} {summaryAppt.client_last_name}
                </div>
                <div className="text-muted-foreground">{summaryAppt.client_email || summaryAppt.client_phone || "No contact details"}</div>
              </div>

              <div className="space-y-1.5 border-t border-border pt-3">
                <div className="flex justify-between text-muted-foreground">
                  <span>Provider</span>
                  <span className="font-medium text-foreground">{summaryAppt.staff_name || "—"}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Service</span>
                  <span className="font-medium text-foreground">{summaryAppt.service_name || "—"}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Status</span>
                  <span className="font-semibold text-emerald-600">✓ Payment Completed</span>
                </div>
              </div>

              {summaryAppt.total_amount_cents ? (
                <div className="flex items-center justify-between border-t border-border pt-3 font-semibold text-sm">
                  <span>Total Amount</span>
                  <span>${(summaryAppt.total_amount_cents / 100).toFixed(2)}</span>
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  window.print();
                }}
                className="rounded-full text-xs gap-1"
              >
                <Printer className="h-3.5 w-3.5" /> Print Receipt
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  const em = summaryAppt.client_email;
                  setSummaryAppt(null);
                  navigate(`/staff/appointments/new?email=${encodeURIComponent(em || "")}`);
                }}
                className="rounded-full text-xs gap-1"
              >
                <CalendarPlus className="h-3.5 w-3.5" /> Book Follow-up
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
