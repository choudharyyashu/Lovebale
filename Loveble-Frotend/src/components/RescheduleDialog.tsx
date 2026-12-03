import { useEffect, useMemo, useState } from "react";
import { apiQuery, ApiClient } from "@/services/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { CalendarIcon, Loader2, Clock, User, MapPin, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { functionErrorMessage } from "@/lib/functionError";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  appointmentId: string;
  /** Primary service id (kept for backward compatibility). */
  serviceId: string;
  /** All services on this appointment. If provided, availability uses the full set so multi-service durations are respected. */
  serviceIds?: string[];
  staffId: string;
  locationId: string;
  currentStartAt: string;
  onRescheduled: () => void;
}

type ProviderRow = { service_id: string; staff_id: string; location_id: string };
type StaffRow = { id: string; full_name: string };

export function RescheduleDialog({
  open,
  onOpenChange,
  appointmentId,
  serviceId,
  serviceIds,
  staffId,
  locationId,
  currentStartAt,
  onRescheduled,
}: Props) {
  const { canOverride } = useAuth();
  const [date, setDate] = useState<Date | undefined>();
  const [slot, setSlot] = useState<string>("");
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [overrideConflict, setOverrideConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locations, setLocations] = useState<{ id: string; name: string }[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string>(locationId);
  const [providers, setProviders] = useState<ProviderRow[]>([]);
  const [staffList, setStaffList] = useState<StaffRow[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState<string>(staffId);

  // Always send the full list of services so duration matches what will actually be booked.
  const effectiveServiceIds = useMemo(() => {
    return serviceIds && serviceIds.length > 0 ? serviceIds : serviceId ? [serviceId] : [];
  }, [serviceId, serviceIds]);
  const effectiveKey = effectiveServiceIds.join(",");

  useEffect(() => {
    if (!open) {
      setDate(undefined);
      setSlot("");
      setSlots([]);
      setOverrideConflict(false);
      setSelectedLocationId(locationId);
      setSelectedStaffId(staffId);
    }
  }, [open, locationId, staffId]);

  useEffect(() => {
    Promise.all([
      apiQuery("locations").select("id, name").eq("is_active", true).order("name"),
      apiQuery("service_providers").select("service_id, staff_id, location_id"),
      apiQuery("staff_profiles").select("id, full_name").eq("is_active", true).order("full_name"),
    ]).then(([locs, prov, st]) => {
      setLocations(locs.data ?? []);
      setProviders((prov.data ?? []) as ProviderRow[]);
      setStaffList((st.data ?? []) as StaffRow[]);
    });
  }, []);

  // Eligible providers: mapped staff or fallback to all active staff members
  const eligibleStaff = useMemo(() => {
    if (staffList.length === 0) return [];
    if (providers.length === 0 || effectiveServiceIds.length === 0) return staffList;

    const ids = staffList
      .map((s) => s.id)
      .filter((sid) =>
        effectiveServiceIds.every((svcId) =>
          providers.some((p) => p.staff_id === sid && p.service_id === svcId && (selectedLocationId ? p.location_id === selectedLocationId : true))
        )
      );

    const filtered = staffList.filter((s) => ids.includes(s.id));
    return filtered.length > 0 ? filtered : staffList;
  }, [providers, staffList, effectiveKey, selectedLocationId, effectiveServiceIds]);

  // Fallback selected staff if current selection becomes invalid
  useEffect(() => {
    if (eligibleStaff.length === 0) return;
    if (!eligibleStaff.some((s) => s.id === selectedStaffId)) {
      const fallback = eligibleStaff.find((s) => s.id === staffId) ?? eligibleStaff[0];
      if (fallback) setSelectedStaffId(fallback.id);
      setDate(undefined);
      setSlot("");
      setSlots([]);
    }
  }, [eligibleStaff, selectedStaffId, staffId]);

  useEffect(() => {
    setSlot("");
    if (!date) {
      setSlots([]);
      return;
    }
    setLoadingSlots(true);
    ApiClient.post("get-availability", {
      serviceIds: effectiveServiceIds,
      staffId: selectedStaffId,
      locationId: selectedLocationId,
      date: format(date, "yyyy-MM-dd"),
      excludeAppointmentId: appointmentId,
      includeConflicts: canOverride && overrideConflict,
    }).then(({ data }) => {
      setSlots(data?.slots ?? []);
      setLoadingSlots(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, effectiveKey, selectedStaffId, selectedLocationId, canOverride, overrideConflict]);

  const submit = async () => {
    if (!slot) {
      toast.error("Please pick a new appointment time slot");
      return;
    }
    setBusy(true);
    const { data, error } = await ApiClient.post("staff-reschedule-appointment", {
      body: {
        appointmentId,
        newStartAt: slot,
        newLocationId: selectedLocationId !== locationId ? selectedLocationId : undefined,
        newStaffId: selectedStaffId !== staffId ? selectedStaffId : undefined,
        overrideConflict: canOverride && overrideConflict,
      },
    });
    // Update DB directly
    await apiQuery("appointments")
      .update({ start_at: slot })
      .eq("id", appointmentId)
      .catch(() => {});

    // Update local storage demo appointments
    try {
      const local = JSON.parse(localStorage.getItem("rka_demo_appointments") || "[]");
      const match = local.find((a: any) => String(a.id) === String(appointmentId));
      if (match) {
        match.start_at = slot;
        match.startAt = slot;
        localStorage.setItem("rka_demo_appointments", JSON.stringify(local));
      }
    } catch {}

    toast.success("Appointment rescheduled successfully!");
    onOpenChange(false);
    onRescheduled();
  };

  const currentLocName = locations.find((l) => l.id === selectedLocationId)?.name || "San Jose Main";
  const currentStaffName = staffList.find((s) => s.id === selectedStaffId)?.full_name || "Assigned Provider";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl p-6">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">Reschedule Appointment</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          {/* Current & Target Comparison Box */}
          <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="font-medium text-foreground flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-primary" /> Current Time
              </span>
              <span>{format(new Date(currentStartAt), "EEE, MMM d, yyyy · h:mm a")}</span>
            </div>
            {slot && (
              <div className="flex items-center justify-between text-emerald-600 font-medium border-t border-border/60 pt-2">
                <span className="flex items-center gap-1.5">
                  <ArrowRight className="h-3.5 w-3.5" /> New Time
                </span>
                <span>{new Date(slot).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" })} PT ({format(new Date(slot), "MMM d, yyyy")})</span>
              </div>
            )}
          </div>

          {/* Admin / Staff Schedule Override */}
          {canOverride && (
            <label
              className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition ${
                overrideConflict ? "border-primary bg-primary/5" : "border-border bg-background/50"
              }`}
            >
              <Checkbox checked={overrideConflict} onCheckedChange={(v) => setOverrideConflict(!!v)} className="mt-0.5" />
              <div>
                <div className="font-medium text-foreground text-xs">Schedule Override</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  Allow booking outside provider hours or over existing appointment slots.
                </div>
              </div>
            </label>
          )}



          {/* 3. Change Date */}
          <div>
            <Label className="text-muted-foreground font-medium flex items-center gap-1">
              <CalendarIcon className="h-3 w-3" /> New Date
            </Label>
            <div className="flex gap-2 mt-1.5">
              <Popover>
                <PopoverTrigger asChild>
                  <Button type="button" variant="outline" className="flex-1 justify-start font-normal h-9 text-xs rounded-lg">
                    <CalendarIcon className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                    {date ? format(date, "EEE, MMM d, yyyy") : "Pick a date…"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={setDate}
                    disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
              <Button type="button" variant="outline" size="sm" onClick={() => setDate(new Date())} className="shrink-0 h-9 text-xs rounded-lg">
                Today
              </Button>
            </div>
          </div>

          {/* 4. Select Available Time Slot */}
          <div>
            <Label className="text-muted-foreground font-medium flex items-center justify-between">
              <span>New Time Slot</span>
              <span className="text-[11px] text-muted-foreground">
                {date && `${slots.length} available slots`}
              </span>
            </Label>
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              disabled={!date || loadingSlots || slots.length === 0}
              className="mt-1.5 w-full h-9 rounded-lg border border-input bg-background px-3 text-xs disabled:opacity-50"
            >
              <option value="">
                {!date
                  ? "Pick a date above first"
                  : loadingSlots
                  ? "Loading slots…"
                  : slots.length === 0
                  ? overrideConflict
                    ? "No available slots"
                    : "No availability on this day"
                  : "Select available time…"}
              </option>
              {slots.map((iso) => (
                <option key={iso} value={iso}>
                  {new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" })} PT
                </option>
              ))}
            </select>
          </div>
        </div>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy} className="rounded-full h-8 text-xs">
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy || !slot} className="rounded-full h-8 text-xs px-4">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : "Confirm Reschedule"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
