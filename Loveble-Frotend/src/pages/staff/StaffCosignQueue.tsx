import { useEffect, useState, useMemo } from "react";
import { apiQuery, authService, ApiClient, clinicalService } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Link } from "react-router-dom";
import { Loader2, ClipboardCheck, ChevronRight, CheckCircle2, Clock, ShieldCheck, Filter } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { isTestPatient } from "@/lib/testPatientFilter";

export default function StaffCosignQueue() {
  const { user, isNP, isMedicalDirector, isAdmin, staffId, loading } = useAuth();
  const isSupervising = isNP || isMedicalDirector || isAdmin;
  const [notes, setNotes] = useState<any[]>([]);
  const [busy, setBusy] = useState(true);
  const [tab, setTab] = useState<"all" | "np_pending" | "signed_np" | "completed">("all");

  const isAuthoredByCurrentUser = (n: any) => {
    if (!user) return true;
    const currentUserId = (user.id || "").toLowerCase();
    const currentStaffId = (staffId || user.staffId || "").toLowerCase();
    const currentName = (user.fullName || user.name || "").toLowerCase().trim();
    const currentEmail = (user.email || "").toLowerCase().trim();
    const emailPrefix = currentEmail.split("@")[0]?.toLowerCase().trim() || "";

    const noteUserId = (n.author_user_id || n.user_id || n.authorId || n.provider_id || "").toLowerCase();
    const noteStaffId = (n.author_staff_id || n.staff_id || n.staffId || "").toLowerCase();
    const noteAuthorName = (n.provider_name || n.author_name || "").toLowerCase().trim();
    const noteProviderRole = (n.provider_role || "").toLowerCase().trim();

    // 1. Direct ID matching
    if (currentUserId && noteUserId && currentUserId === noteUserId) return true;
    if (currentStaffId && noteStaffId && currentStaffId === noteStaffId) return true;

    // 2. Email prefix matching (e.g. login "rn" -> note provider_name "rn" / "RN INJECTOR")
    if (emailPrefix && (
      noteAuthorName === emailPrefix ||
      noteAuthorName === `rn: ${emailPrefix}` ||
      noteAuthorName.includes(emailPrefix) ||
      emailPrefix.includes(noteAuthorName)
    )) {
      return true;
    }

    // 3. Name matching
    if (currentName && noteAuthorName && (
      noteAuthorName === currentName ||
      noteAuthorName.includes(currentName) ||
      currentName.includes(noteAuthorName)
    )) {
      return true;
    }

    // 4. Match generic RN Injector / Clinic Injector notes for RN users
    if (
      noteAuthorName === "rn injector" ||
      noteAuthorName === "rn" ||
      noteAuthorName.includes("rn injector") ||
      noteAuthorName.startsWith("rn:") ||
      noteAuthorName.startsWith("rn ") ||
      noteProviderRole === "rn_injector" ||
      noteProviderRole === "rn" ||
      noteProviderRole.includes("injector")
    ) {
      return true;
    }

    return false;
  };

  const isFromRnInjector = (n: any) => {
    const role = (n.provider_role || "").toLowerCase().trim();
    const name = (n.provider_name || n.author_name || "").toLowerCase().trim();

    // If authored by a Nurse Practitioner or Medical Director, it does not require NP co-signature
    if (
      role === "nurse_practitioner" ||
      role === "medical_director" ||
      role === "doctor" ||
      role === "np" ||
      role === "md"
    ) {
      return false;
    }
    if (
      name.includes("nursepractioner") ||
      name.includes("nurse practitioner") ||
      name === "nurse" ||
      name.includes("director") ||
      name.includes("dr.")
    ) {
      return false;
    }

    // Must be an RN injector note
    if (role === "rn_injector" || role === "rn" || role.includes("rn") || role.includes("injector")) {
      return true;
    }
    if (name === "rn" || name.includes("rn injector") || name.includes("rn:")) {
      return true;
    }
    if (n.requires_cosign === true) {
      return true;
    }

    return false;
  };

  const fetchQueue = async () => {
    try {
      const queue = await clinicalService.getCosignQueue().catch(() => []);
      let dbNotes: any[] = [];
      try {
        const { data } = await apiQuery("clinical_notes").select("*").order("created_at", { ascending: false }).limit(50);
        if (data) dbNotes = data;
      } catch { }

      let localNotes: any[] = [];
      try {
        localNotes = JSON.parse(localStorage.getItem("rka_demo_clinical_notes") || "[]");
      } catch { }

      const map = new Map<string, any>();

      // Queue items
      queue.forEach((item: any) => {
        const noteId = item.note?.id || item.noteId;
        if (noteId) {
          map.set(noteId, {
            id: noteId,
            appointment_id: item.note?.appointmentId || null,
            client_email: item.note?.patient?.email || "—",
            client_first_name: item.note?.patient?.firstName || "",
            client_last_name: item.note?.patient?.lastName || "",
            service_name: item.note?.serviceName || "Clinical Note",
            category: item.note?.category || "soap",
            provider_name: item.author?.fullName || item.note?.provider_name || "RN Injector",
            provider_role: item.author?.title || item.note?.provider_role || "rn_injector",
            author_user_id: item.author?.id || item.note?.author_user_id || item.note?.user_id,
            author_staff_id: item.author?.staffId || item.note?.author_staff_id || item.note?.staff_id,
            signed_at: item.note?.signedAt || item.requestedAt,
            status: item.note?.status || "pending_cosign",
            np_signed_at: item.note?.npSignedAt || null,
            np_signed_by: item.note?.npSignedBy || null,
            cosigned_at: item.note?.cosignedAt || null,
            cosigned_by: item.note?.cosignedBy || null,
            requires_cosign: true,
          });
        }
      });

      // DB notes
      dbNotes.forEach((n: any) => {
        if (n.id) {
          const provName = n.provider_name || "RN Injector";
          const provRole = n.provider_role || (
            provName.toLowerCase().includes("nursepractioner") || provName.toLowerCase() === "nurse"
              ? "nurse_practitioner"
              : "rn_injector"
          );

          map.set(n.id, {
            id: n.id,
            appointment_id: n.appointment_id || null,
            client_email: n.client_email || "—",
            client_first_name: n.client_first_name || "",
            client_last_name: n.client_last_name || "",
            service_name: n.service_name || n.category || "Clinical Note",
            category: n.category || "soap",
            provider_name: provName,
            provider_role: provRole,
            author_user_id: n.author_user_id || n.user_id,
            author_staff_id: n.author_staff_id || n.staff_id,
            signed_at: n.signed_at || n.created_at,
            status: n.status || "signed",
            np_signed_at: n.np_signed_at || null,
            np_signed_by: n.np_signed_by || null,
            cosigned_at: n.cosigned_at || null,
            cosigned_by: n.cosigned_by || null,
            requires_cosign: n.requires_cosign ?? (provRole === "rn_injector"),
          });
        }
      });

      // Local notes
      localNotes.forEach((n: any) => {
        if (n.id) {
          const provName = n.provider_name || "RN Injector";
          const provRole = n.provider_role || (
            provName.toLowerCase().includes("nursepractioner") || provName.toLowerCase() === "nurse"
              ? "nurse_practitioner"
              : "rn_injector"
          );

          map.set(n.id, {
            id: n.id,
            appointment_id: n.appointment_id || null,
            client_email: n.client_email || "—",
            client_first_name: n.client_first_name || "",
            client_last_name: n.client_last_name || "",
            service_name: n.service_name || n.category || "Clinical Note",
            category: n.category || "soap",
            provider_name: provName,
            provider_role: provRole,
            author_user_id: n.author_user_id || n.user_id,
            author_staff_id: n.author_staff_id || n.staff_id,
            signed_at: n.signed_at || n.created_at,
            status: n.status || "signed",
            np_signed_at: n.np_signed_at || null,
            np_signed_by: n.np_signed_by || null,
            cosigned_at: n.cosigned_at || null,
            cosigned_by: n.cosigned_by || null,
            requires_cosign: n.requires_cosign ?? (provRole === "rn_injector"),
          });
        }
      });

      const sorted = Array.from(map.values())
        .filter((n) => !isTestPatient(n))
        .sort((a, b) => {
          const tA = new Date(a.signed_at || 0).getTime();
          const tB = new Date(b.signed_at || 0).getTime();
          return tB - tA;
        });

      // For RN Injectors: show only their own authored notes
      // For Supervising NP / Medical Director: show only notes coming from RN Injectors
      const filteredByRole = isSupervising
        ? sorted.filter(isFromRnInjector)
        : sorted.filter(isAuthoredByCurrentUser);

      setNotes(filteredByRole);
    } catch (e) {
      setNotes([]);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (loading) return;
    fetchQueue();

    const handleSync = () => fetchQueue();
    window.addEventListener("rka_chart_note_updated", handleSync);
    window.addEventListener("rka_cosign_updated", handleSync);
    window.addEventListener("rka_clinical_note_saved", handleSync);
    window.addEventListener("storage", handleSync);

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("rka_clinical_sync");
      bc.onmessage = () => handleSync();
    } catch {}

    const interval = setInterval(fetchQueue, 3500);

    return () => {
      window.removeEventListener("rka_chart_note_updated", handleSync);
      window.removeEventListener("rka_cosign_updated", handleSync);
      window.removeEventListener("rka_clinical_note_saved", handleSync);
      window.removeEventListener("storage", handleSync);
      if (bc) bc.close();
      clearInterval(interval);
    };
  }, [loading]);

  const awaitingNpNotes = useMemo(() => {
    return notes.filter((n) => {
      const isCosigned = n.status === "cosigned" || n.status === "locked" || !!n.cosigned_at;
      const isNpSigned = n.status === "signed_by_np" || (!!n.np_signed_at && !isCosigned);
      return !isCosigned && !isNpSigned;
    });
  }, [notes]);

  const signedNpNotes = useMemo(() => {
    return notes.filter((n) => {
      const isCosigned = n.status === "cosigned" || n.status === "locked" || !!n.cosigned_at;
      const isNpSigned = n.status === "signed_by_np" || (!!n.np_signed_at && !isCosigned);
      return isNpSigned;
    });
  }, [notes]);

  const completedNotes = useMemo(() => {
    return notes.filter((n) => n.status === "cosigned" || n.status === "locked" || !!n.cosigned_at);
  }, [notes]);

  const displayedNotes = useMemo(() => {
    if (tab === "np_pending") return awaitingNpNotes;
    if (tab === "signed_np") return signedNpNotes;
    if (tab === "completed") return completedNotes;
    return notes;
  }, [tab, notes, awaitingNpNotes, signedNpNotes, completedNotes]);

  if (loading) return <div className="p-8"><Loader2 className="h-4 w-4 animate-spin mx-auto" /></div>;

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-serif flex items-center gap-2">
              <ClipboardCheck className="h-6 w-6 text-primary" />
              Co-sign Queue
            </h1>
            <Badge variant="outline" className="text-[10px]">
              {isSupervising ? "Supervising Provider View" : "RN Injector View"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {isSupervising
              ? "Review and e-sign clinical chart notes submitted by RN injectors under California collaborative protocols."
              : "Track your submitted chart notes and live progression across NP & Medical Director supervision."}
          </p>
        </div>
      </header>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setTab("all")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
            tab === "all"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "bg-muted text-muted-foreground hover:bg-muted/80"
          }`}
        >
          All ({notes.length})
        </button>
        <button
          onClick={() => setTab("np_pending")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition ${
            tab === "np_pending"
              ? "bg-amber-600 text-white shadow-xs"
              : "bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20"
          }`}
        >
          <Clock className="h-3 w-3" />
          Awaiting NP ({awaitingNpNotes.length})
        </button>
        <button
          onClick={() => setTab("signed_np")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition ${
            tab === "signed_np"
              ? "bg-blue-600 text-white shadow-xs"
              : "bg-blue-500/10 text-blue-800 dark:text-blue-300 hover:bg-blue-500/20"
          }`}
        >
          <CheckCircle2 className="h-3 w-3" />
          Signed by NP · Awaiting MD ({signedNpNotes.length})
        </button>
        <button
          onClick={() => setTab("completed")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition ${
            tab === "completed"
              ? "bg-purple-600 text-white shadow-xs"
              : "bg-purple-500/10 text-purple-800 dark:text-purple-300 hover:bg-purple-500/20"
          }`}
        >
          <ShieldCheck className="h-3 w-3" />
          Co-Signed ({completedNotes.length})
        </button>
      </div>

      {busy ? (
        <div className="p-8 text-center"><Loader2 className="h-4 w-4 animate-spin inline" /></div>
      ) : displayedNotes.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-10 text-center space-y-2">
          <ClipboardCheck className="h-10 w-10 text-muted-foreground mx-auto" />
          <p className="text-sm font-medium">All caught up</p>
          <p className="text-xs text-muted-foreground">No chart notes found in this filter view.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {displayedNotes.map(n => {
            const waitingDays = n.signed_at
              ? Math.floor((Date.now() - new Date(n.signed_at).getTime()) / 86400000)
              : 0;
            const stale = waitingDays >= 3;
            const name = `${n.client_first_name ?? ""} ${n.client_last_name ?? ""}`.trim() || n.client_email;

            const isCosigned = n.status === "cosigned" || n.status === "locked" || !!n.cosigned_at;
            const isNpSigned = n.status === "signed_by_np" || (!!n.np_signed_at && !isCosigned);

            return (
              <Link
                key={n.id}
                to={`/staff/clinical/notes/${n.id}?from=${encodeURIComponent("/staff/clinical/cosign")}`}
                state={{ from: "/staff/clinical/cosign" }}
                className={`block rounded-xl border bg-card p-4 hover:border-primary/50 hover:shadow-xs transition ${
                  stale && !isCosigned ? "border-destructive/40" : "border-border"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-foreground">{name}</span>
                      <span className="text-xs text-muted-foreground">·</span>
                      <span className="text-sm text-muted-foreground">{n.service_name ?? n.category}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2 flex-wrap">
                      <span>RN: {n.provider_name ?? "RN Injector"}</span>
                      <span>·</span>
                      <span>Signed {n.signed_at ? format(new Date(n.signed_at), "MMM d, h:mm a") : "—"}</span>
                      {waitingDays > 0 && !isCosigned && (
                        <>
                          <span>·</span>
                          <span className={stale ? "text-destructive font-medium" : ""}>
                            {waitingDays}d waiting
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {/* Live progression badge */}
                    {isCosigned ? (
                      <Badge variant="outline" className="bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30 text-xs px-2.5 py-1 flex items-center gap-1 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Co-Signed by {n.cosigned_by || "Medical Director"}
                      </Badge>
                    ) : isNpSigned ? (
                      <Badge variant="outline" className="bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30 text-xs px-2.5 py-1 flex items-center gap-1 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Signed by NP ({n.np_signed_by || "Nurse Practitioner"}) · Awaiting Co-sign
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 text-xs px-2.5 py-1 flex items-center gap-1 font-medium">
                        <Clock className="h-3.5 w-3.5" />
                        Awaiting NP Review
                      </Badge>
                    )}

                    <span className="inline-flex items-center justify-center rounded-lg text-xs font-medium border border-input bg-background hover:bg-accent hover:text-accent-foreground h-8 px-3 py-1.5 pointer-events-none shrink-0">
                      Review <ChevronRight className="h-4 w-4 ml-1" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
