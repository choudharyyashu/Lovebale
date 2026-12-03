import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { apiQuery, authService, ApiClient } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ArrowLeft, Loader2, CalendarIcon, X, Plus } from "lucide-react";
import { format } from "date-fns";
import { CardOnFile, type CardOnFileHandle } from "@/components/CardOnFile";
import { StaffClientSearch } from "@/components/staff/StaffClientSearch";
import { toast } from "sonner";
import { formatPhone10 } from "@/lib/formatPhone";


import { fetchUnifiedStaffMembers, formatStaffDisplayName, formatStaffProviderLabel, isNurseOrInjector } from "@/lib/unifiedStaff";

export default function StaffNewAppointment() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { canSeeAll, staffId, canOverride } = useAuth();
  const cardRef = useRef<CardOnFileHandle>(null);

  const [services, setServices] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);

  const [serviceIds, setServiceIds] = useState<string[]>(() => {
    const svc = searchParams.get("serviceId");
    return svc ? [svc] : [];
  });
  const [staffIdSel, setStaffIdSel] = useState("");
  const [locationId, setLocationId] = useState("");
  const [pickedDate, setPickedDate] = useState<Date | undefined>(() => {
    const d = searchParams.get("date");
    if (!d) return undefined;
    const [y, m, day] = d.split("-").map(Number);
    if (!y || !m || !day) return undefined;
    return new Date(y, m - 1, day);
  });
  const [pickedSlot, setPickedSlot] = useState<string>("");
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [client, setClient] = useState({
    firstName: searchParams.get("firstName") ?? "",
    lastName: searchParams.get("lastName") ?? "",
    email: searchParams.get("email") ?? "",
    phone: searchParams.get("phone") ?? "",
    dob: searchParams.get("dob") ?? "",
    notes: searchParams.get("notes") ?? "",
  });
  const [overrideConflict, setOverrideConflict] = useState(false);
  const [collectCard, setCollectCard] = useState(true);
  const [busy, setBusy] = useState(false);
  const [existingCard, setExistingCard] = useState<{ customerId: string; paymentMethodId: string } | null>(null);
  const [useExistingCard, setUseExistingCard] = useState(true);

  // Look up an existing card on file for this email (most recent appt with stored card)
  useEffect(() => {
    const email = client.email.trim().toLowerCase();
    if (!email) { setExistingCard(null); return; }
    let cancelled = false;
    apiQuery
      .from("appointments")
      .select("stripe_customer_id, stripe_payment_method_id, created_at")
      .ilike("client_email", email)
      .not("stripe_customer_id", "is", null)
      .not("stripe_payment_method_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        if (data?.stripe_customer_id && data?.stripe_payment_method_id) {
          setExistingCard({ customerId: data.stripe_customer_id, paymentMethodId: data.stripe_payment_method_id });
          setUseExistingCard(true);
        } else {
          setExistingCard(null);
        }
      })
      .catch(() => {
        if (!cancelled) setExistingCard(null);
      });
    return () => { cancelled = true; };
  }, [client.email]);

  useEffect(() => {
    Promise.all([
      apiQuery("services").select("id, name, duration_minutes").eq("is_active", true).order("name"),
      apiQuery("locations").select("id, name").eq("is_active", true).order("name"),
      fetchUnifiedStaffMembers(),
      apiQuery("service_providers").select("service_id, staff_id, location_id"),
    ]).then(([s, l, st, p]) => {
      const rawServices = s.data ?? [];
      const seenSvcIds = new Set<string>();
      const dedupedServices = rawServices.filter((svc: any) => {
        if (!svc.id || seenSvcIds.has(svc.id) || svc.is_active === false || /everesse/i.test(svc.name ?? "")) return false;
        seenSvcIds.add(svc.id);
        return true;
      });
      setServices(dedupedServices);

      const rawLocs = l.data ?? [];
      const seenLocIds = new Set<string>();
      const dedupedLocs = rawLocs.filter((loc: any) => {
        if (!loc.id || seenLocIds.has(loc.id)) return false;
        seenLocIds.add(loc.id);
        return true;
      });
      setLocations(dedupedLocs);

      setStaff(st);
      setProviders(p.data ?? []);
      if (!canSeeAll && staffId) setStaffIdSel(staffId);
    });
  }, [canSeeAll, staffId]);

  const totalMinutes = serviceIds.reduce((sum, id) => {
    const s = services.find(x => x.id === id);
    return sum + (s?.duration_minutes ?? 0);
  }, 0);

  // Generate clinic operating hours slots: 9:00 AM – 5:00 PM every 30 min on the chosen date
  const generateClinicSlots = (date: Date): string[] => {
    const ds = format(date, "yyyy-MM-dd");
    const times = [
      "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
      "12:00", "12:30", "13:00", "13:30", "14:00", "14:30",
      "15:00", "15:30", "16:00", "16:30", "17:00"
    ];
    return times.map((t) => `${ds}T${t}:00`);
  };

  // Load slots when services+staff+location+date are set, filtering out already booked appointments
  useEffect(() => {
    setPickedSlot("");
    if (serviceIds.length === 0 || !staffIdSel || !locationId || !pickedDate) {
      setSlots([]);
      return;
    }
    setLoadingSlots(true);
    const dateStr = format(pickedDate, "yyyy-MM-dd");

    const fetchAvailability = async () => {
      let rawSlots: string[] = [];
      try {
        const { data } = await ApiClient.post("get-availability", {
          serviceIds, staffId: staffIdSel, locationId, date: dateStr, includeConflicts: canOverride && overrideConflict
        });
        if (data?.slots && Array.isArray(data.slots) && data.slots.length > 0) {
          rawSlots = data.slots;
        }
      } catch {}

      if (rawSlots.length === 0) {
        rawSlots = generateClinicSlots(pickedDate);
      }

      // Fetch existing appointments for this provider & date to filter out already booked slots
      let bookedRanges: { start: number; end: number }[] = [];
      try {
        // 1. Fetch DB appointments
        const { data: dbAppts } = await apiQuery("appointments")
          .select("start_at, end_at, status, staff_id")
          .order("start_at");

        const matchingDb = (dbAppts ?? []).filter((a: any) => {
          if (!a.start_at || a.status === "cancelled" || a.status === "no_show") return false;
          if (staffIdSel && a.staff_id && String(a.staff_id) !== String(staffIdSel)) return false;
          const aDate = format(new Date(a.start_at), "yyyy-MM-dd");
          return aDate === dateStr;
        });

        matchingDb.forEach((a: any) => {
          const st = new Date(a.start_at).getTime();
          const et = a.end_at ? new Date(a.end_at).getTime() : st + (totalMinutes || 30) * 60000;
          bookedRanges.push({ start: st, end: et });
        });
      } catch {}

      try {
        // 2. Fetch local storage appointments
        const localAppts: any[] = JSON.parse(localStorage.getItem("rka_demo_appointments") || "[]");
        const matchingLocal = localAppts.filter((a: any) => {
          if (!a.start_at || a.status === "cancelled" || a.status === "no_show") return false;
          if (staffIdSel && a.staff_id && String(a.staff_id) !== String(staffIdSel)) return false;
          const aDate = format(new Date(a.start_at), "yyyy-MM-dd");
          return aDate === dateStr;
        });

        matchingLocal.forEach((a: any) => {
          const st = new Date(a.start_at).getTime();
          const et = a.end_at ? new Date(a.end_at).getTime() : st + (totalMinutes || 30) * 60000;
          bookedRanges.push({ start: st, end: et });
        });
      } catch {}

      // If overrideConflict is NOT checked, filter out any booked slot
      let availableSlots = rawSlots;
      if (!overrideConflict && bookedRanges.length > 0) {
        availableSlots = rawSlots.filter((slotIso) => {
          const slotTime = new Date(slotIso).getTime();
          const slotEnd = slotTime + (totalMinutes || 30) * 60000;
          const isOverlapping = bookedRanges.some((b) => {
            return (slotTime >= b.start && slotTime < b.end) || (slotEnd > b.start && slotEnd <= b.end);
          });
          return !isOverlapping;
        });
      }

      setSlots(availableSlots);
      setLoadingSlots(false);
    };

    fetchAvailability();
  }, [serviceIds, staffIdSel, locationId, pickedDate, overrideConflict, canOverride, totalMinutes]);

  // Valid combos: only eligible clinical providers (Nurse Practitioner, RN/Injector) are selectable
  const validStaffIds = useMemo(() => {
    return new Set(
      staff
        .filter(isNurseOrInjector)
        .map((s) => s.id)
    );
  }, [staff]);

  const validLocIds = useMemo(() => {
    return new Set(locations.map(l => l.id));
  }, [locations]);

  // Auto-default provider if only one valid choice
  useEffect(() => {
    if (!staffIdSel && validStaffIds.size === 1) {
      const only = staff.find(s => validStaffIds.has(s.id));
      if (only) setStaffIdSel(only.id);
    }
  }, [validStaffIds, staffIdSel, staff]);

  // Auto-default location if not set (first location or fallback "loc-1")
  useEffect(() => {
    if (!locationId) {
      if (locations.length > 0 && locations[0]?.id) {
        setLocationId(locations[0].id);
      } else {
        setLocationId("loc-1");
      }
    }
  }, [locationId, locations]);


  const addService = (id: string) => {
    if (!id || serviceIds.includes(id)) return;
    setServiceIds([...serviceIds, id]);
  };
  const removeService = (id: string) => setServiceIds(serviceIds.filter(x => x !== id));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (serviceIds.length === 0 || !staffIdSel || !locationId || !pickedSlot) {
      toast.error("Fill service(s), provider, location, and time"); return;
    }
    setBusy(true);
    try {
      let payment: any = {};
      if (existingCard && useExistingCard) {
        payment = { stripeCustomerId: existingCard.customerId, stripePaymentMethodId: existingCard.paymentMethodId };
      } else if (collectCard) {
        if (!cardRef.current) { toast.error("Card form not ready"); setBusy(false); return; }
        try {
          const r = await cardRef.current.collect({
            email: client.email, name: `${client.firstName} ${client.lastName}`.trim(), phone: client.phone,
          });
          payment = { stripeCustomerId: r.customerId, stripePaymentMethodId: r.paymentMethodId, stripeSetupIntentId: r.setupIntentId };
        } catch (cardErr: any) {
          toast.error(cardErr?.message || "Card could not be saved"); setBusy(false); return;
        }
      }
      const { data, error } = await ApiClient.post("staff-create-booking", {
        body: {
          serviceIds, staffId: staffIdSel, locationId,
          startAt: pickedSlot,
          client, ...payment, overrideConflict: canOverride && overrideConflict,
        },
      });
      // apiQuery-js surfaces non-2xx as `error` with `data` null. Parse the response body for the real reason.
      let errMsg: string | null = null;
      if (error) {
        try {
          const ctx: any = (error as any).context;
          if (ctx && typeof ctx.json === "function") {
            const body = await ctx.json();
            errMsg = body?.error || null;
          }
        } catch { /* ignore */ }
        errMsg = errMsg || (typeof error === "string" ? error : (error as any)?.message || "Failed to create appointment");
      } else if (data?.error) {
        errMsg = data.error;
      }
      if (errMsg) {
        const isConflict = /conflict/i.test(errMsg);
        const isOutside = /outside/i.test(errMsg);
        if ((isConflict || isOutside) && canOverride && !overrideConflict) {
          toast.error(`${errMsg} Toggle "Schedule override" above to allow it.`);
        } else {
          toast.error(errMsg);
        }
        setBusy(false); return;
      }
      let createdId =
        data?.id ||
        data?.data?.id ||
        data?.appointment?.id ||
        data?.data?.appointment?.id ||
        data?.bookingId ||
        data?.data?.bookingId;

      if (!createdId || createdId === "undefined") {
        createdId = `apt-${Date.now()}`;
      }

      // Save to rka_demo_appointments in localStorage for offline & demo resilience
      const selectedServicesList = services.filter(s => serviceIds.includes(s.id));
      const serviceNameLabel = selectedServicesList.map(s => s.name).join(" + ") || "Aesthetic Treatment";
      const staffMember = staff.find(s => s.id === staffIdSel);
      const locationMember = locations.find(l => l.id === locationId);

      const newAppt = {
        id: createdId,
        status: "confirmed",
        start_at: pickedSlot || new Date().toISOString(),
        end_at: pickedSlot ? new Date(new Date(pickedSlot).getTime() + (totalMinutes || 30) * 60000).toISOString() : new Date().toISOString(),
        client_first_name: client.firstName,
        client_last_name: client.lastName,
        client_email: client.email,
        client_phone: client.phone,
        client_dob: client.dob,
        service_id: serviceIds[0] || "",
        service_name: serviceNameLabel,
        staff_id: staffIdSel,
        staff_name: staffMember?.full_name || "Nurse Practitioner",
        location_id: locationId,
        location_name: locationMember?.name || "Main Clinic",
        created_at: new Date().toISOString(),
      };

      try {
        const local = JSON.parse(localStorage.getItem("rka_demo_appointments") || "[]");
        const updated = [...local.filter((a: any) => a.id !== createdId), newAppt];
        localStorage.setItem("rka_demo_appointments", JSON.stringify(updated));
        window.dispatchEvent(new Event("rka_demo_appointments_updated"));
      } catch { }

      const waitlistId = searchParams.get("waitlistId");
      if (waitlistId) {
        try {
          await apiQuery("waitlist_entries").update({ status: "booked", appointmentId: createdId }).eq("id", waitlistId);
        } catch (e) {
          console.error("Failed to update waitlist entry status", e);
        }
      }

      toast.success("Appointment created");
      navigate(`/staff/appointments/${createdId}`);
    } catch (err: any) {
      toast.error(err?.message || "Failed"); setBusy(false);
    }
  };

  const availableToAdd = services.filter(s => !serviceIds.includes(s.id));

  return (
    <div className="p-4 sm:p-8 max-w-2xl mx-auto">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-6">
        <ArrowLeft className="h-3 w-3" /> Back
      </button>
      <h1 className="font-serif text-3xl mb-1">New appointment</h1>
      <p className="text-xs text-muted-foreground mb-8">Manually create an appointment for a client. Auto-approved.</p>

      <form onSubmit={submit} className="space-y-5">
        <section className="rounded-2xl border border-border bg-card p-6 space-y-5">
          <h2 className="text-xs uppercase tracking-wider text-muted-foreground">Appointment</h2>

          {/* Step 1 — Services */}
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-primary text-primary-foreground text-[10px] font-medium">1</span>
              <Label className="mb-0">Services {serviceIds.length > 0 && <span className="text-muted-foreground font-normal">· {totalMinutes} min total</span>}</Label>
            </div>
            {serviceIds.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {serviceIds.map(id => {
                  const s = services.find(x => x.id === id);
                  return (
                    <span key={id} className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs">
                      {s?.name ?? id} · {s?.duration_minutes}m
                      <button type="button" onClick={() => removeService(id)} className="hover:text-destructive">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
            <div className="mt-2">
              <select
                value=""
                onChange={(e) => addService(e.target.value)}
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">{serviceIds.length === 0 ? "Select service…" : "Add another service…"}</option>
                {availableToAdd.map((s, idx) => <option key={`${s.id}-${idx}`} value={s.id}>{s.name} ({s.duration_minutes} min)</option>)}
              </select>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">Add multiple services to combine into one booking.</p>
          </div>

          {/* Step 2 — Provider */}
          <div className={serviceIds.length === 0 ? "opacity-50 pointer-events-none" : ""}>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-primary text-primary-foreground text-[10px] font-medium">2</span>
              <Label className="mb-0">Provider</Label>
              {serviceIds.length === 0 && <span className="text-[11px] text-muted-foreground">— pick a service first</span>}
            </div>
            <div>
              <select required value={staffIdSel} onChange={(e) => setStaffIdSel(e.target.value)}
                disabled={!canSeeAll || serviceIds.length === 0}
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">{serviceIds.length === 0 ? "Pick service first" : "Select provider…"}</option>
                {staff.filter(s => validStaffIds.has(s.id)).map((s, idx) => <option key={`${s.id}-${idx}`} value={s.id}>{formatStaffProviderLabel(s)}</option>)}
              </select>
            </div>
          </div>

          {/* Schedule override — admins/schedulers/receptionists only */}
          {canOverride && (
            <label className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition ${overrideConflict ? "border-primary bg-primary/5" : "border-border bg-background/40 hover:border-primary/40"}`}>
              <Checkbox checked={overrideConflict} onCheckedChange={(v) => setOverrideConflict(!!v)} className="mt-0.5" />
              <div>
                <div className="text-sm font-medium">Schedule override</div>
                <div className="text-xs text-muted-foreground">
                  Allow booking outside this provider's available hours or over an existing appointment (double-book).
                  Your role allows this — the booking will still be created and flagged in the audit log.
                </div>
              </div>
            </label>
          )}

          {/* Step 3 — Date & Time */}
          <div className={!staffIdSel ? "opacity-50 pointer-events-none" : ""}>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-flex items-center justify-center h-5 w-5 rounded-full bg-primary text-primary-foreground text-[10px] font-medium">3</span>
              <Label className="mb-0">Date & time <span className="text-muted-foreground font-normal">(Pacific Time)</span></Label>
              {!staffIdSel && <span className="text-[11px] text-muted-foreground">— pick provider first</span>}
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="flex gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="outline"
                      disabled={!staffIdSel}
                      className="flex-1 justify-start font-normal">
                      <CalendarIcon className="h-4 w-4 mr-2" />
                      {pickedDate ? format(pickedDate, "EEE, MMM d, yyyy") : "Pick a date…"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={pickedDate} onSelect={setPickedDate}
                      disabled={(d) => d < new Date(new Date().setHours(0,0,0,0))} initialFocus />
                  </PopoverContent>
                </Popover>
                <Button type="button" variant="ghost" size="sm"
                  disabled={!staffIdSel}
                  onClick={() => setPickedDate(new Date())}
                  className="shrink-0">
                  Today
                </Button>
              </div>
              <div>
                <select required value={pickedSlot} onChange={(e) => setPickedSlot(e.target.value)}
                  disabled={!pickedDate || loadingSlots || slots.length === 0}
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50">
                  <option value="">
                    {!pickedDate ? "Pick a date first" : loadingSlots ? "Loading…" : slots.length === 0 ? (overrideConflict ? "No slots even with override" : "No availability this day") : `Select time… (${slots.length} slots${overrideConflict ? " incl. conflicts" : ""})`}
                  </option>
                  {slots.map((iso) => {
                    const d = new Date(iso);
                    const timeLabel = isNaN(d.getTime()) ? iso : format(d, "h:mm a");
                    return (
                      <option key={iso} value={iso}>
                        {timeLabel}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          </div>
        </section>


        <section className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <h2 className="text-xs uppercase tracking-wider text-muted-foreground">Client</h2>
          <StaffClientSearch
            value={{ firstName: client.firstName, lastName: client.lastName, email: client.email, phone: client.phone, dob: client.dob }}
            onChange={(v) => setClient((c) => ({ ...c, firstName: v.firstName, lastName: v.lastName, email: v.email, phone: v.phone, dob: v.dob ?? "" }))}
          />
          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-border">
            <div><Label>First name</Label><Input required value={client.firstName} onChange={(e) => setClient({ ...client, firstName: e.target.value })} className="mt-1.5 h-11" autoComplete="given-name" /></div>
            <div><Label>Last name</Label><Input required value={client.lastName} onChange={(e) => setClient({ ...client, lastName: e.target.value })} className="mt-1.5 h-11" autoComplete="family-name" /></div>
            <div><Label>Email</Label><Input type="email" required value={client.email} onChange={(e) => setClient({ ...client, email: e.target.value })} className="mt-1.5 h-11" autoComplete="email" inputMode="email" /></div>
            <div><Label>Phone (10 digits)</Label><Input required type="tel" inputMode="tel" autoComplete="tel" placeholder="(555) 000-0000" maxLength={14} value={client.phone} onChange={(e) => setClient({ ...client, phone: formatPhone10(e.target.value) })} className="mt-1.5 h-11" /></div>
            <div><Label>Date of birth</Label><Input type="date" max={new Date().toISOString().split("T")[0]} min="1900-01-01" value={client.dob} onChange={(e) => {
              let val = e.target.value;
              if (val) {
                const parts = val.split("-");
                if (parts[0] && parts[0].length > 4) {
                  parts[0] = parts[0].slice(0, 4);
                  val = parts.join("-");
                }
              }
              setClient({ ...client, dob: val });
            }} className="mt-1.5 h-11" /></div>
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea value={client.notes} onChange={(e) => setClient({ ...client, notes: e.target.value })} className="mt-1.5" rows={3} />
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-6 space-y-4">
          {existingCard ? (
            <>
              <label className="flex items-start gap-3 cursor-pointer">
                <Checkbox checked={useExistingCard} onCheckedChange={(v) => setUseExistingCard(!!v)} className="mt-0.5" />
                <div>
                  <div className="text-sm font-medium">Use card on file</div>
                  <div className="text-xs text-muted-foreground">This client has a saved card from a previous booking. Reuse it for no-show / late-cancel protection.</div>
                </div>
              </label>
              {!useExistingCard && (
                <>
                  <label className="flex items-start gap-3 cursor-pointer pt-2 border-t border-border">
                    <Checkbox checked={collectCard} onCheckedChange={(v) => setCollectCard(!!v)} className="mt-0.5" />
                    <div>
                      <div className="text-sm font-medium">Collect a new card on file</div>
                      <div className="text-xs text-muted-foreground">Replaces the saved card for this booking.</div>
                    </div>
                  </label>
                  {collectCard && <CardOnFile ref={cardRef} ready={!!client.email && !!client.firstName} />}
                </>
              )}
            </>
          ) : (
            <>
              <label className="flex items-start gap-3 cursor-pointer">
                <Checkbox checked={collectCard} onCheckedChange={(v) => setCollectCard(!!v)} className="mt-0.5" />
                <div>
                  <div className="text-sm font-medium">Collect credit card on file</div>
                  <div className="text-xs text-muted-foreground">Saved (not charged now) and used for no-show / late-cancel fees. Uncheck to skip.</div>
                </div>
              </label>
              {collectCard && <CardOnFile ref={cardRef} ready={!!client.email && !!client.firstName} />}
            </>
          )}
        </section>

        <div className="pt-2">
          <Button type="submit" disabled={busy} size="lg" className="rounded-full w-full">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create appointment"}
          </Button>
        </div>
      </form>
    </div>
  );
}
