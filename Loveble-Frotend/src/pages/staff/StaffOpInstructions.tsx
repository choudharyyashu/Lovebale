import { useEffect, useState } from "react";
import { apiQuery, authService, ApiClient } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Save, Sparkles, CheckCircle2, Clock, FileText } from "lucide-react";
import { toast } from "sonner";

type Row = {
  id?: string;
  service_id: string;
  service_name: string;
  category: string;
  title: string;
  body_markdown: string;
  version?: number;
};

type Kind = "pre" | "post";

const COPY = {
  pre: {
    heading: "Before Treatment (Pre-Op) Instructions",
    blurb:
      "Edit the before-visit instructions sent to clients ahead of their appointment. Markdown supported (## heading, ### sub-heading, - bullets).",
    defaultTitle: "Pre-Treatment Instructions",
    table: "service_pre_op_instructions",
    badge: "Before Visit",
  },
  post: {
    heading: "After Treatment (Post-Op) Instructions",
    blurb:
      "Edit the after-care instructions provided to the client following treatment. Markdown supported (## heading, ### sub-heading, - bullets).",
    defaultTitle: "After-Care Instructions",
    table: "service_post_op_instructions",
    badge: "After Care",
  },
} as const;

export default function StaffOpInstructions({
  kind: initialKind = "pre",
  embedded = false,
}: {
  kind?: Kind;
  embedded?: boolean;
}) {
  const { isAdmin, isMedicalDirector, user } = useAuth();
  const [currentKind, setCurrentKind] = useState<Kind>(initialKind);
  const [rows, setRows] = useState<Row[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const cfg = COPY[currentKind];

  const load = async () => {
    setLoading(true);
    const { data: services } = await apiQuery
      .from("services")
      .select("id, name, category_id, is_active, service_categories(slug, display_order), display_order")
      .eq("is_active", true);

    const { data: existing } = await apiQuery(cfg.table as any).select("*");
    const byId = new Map((existing ?? []).map((p: any) => [p.service_id, p]));

    const merged: Row[] = (services ?? [])
      .sort(
        (a: any, b: any) =>
          ((a.service_categories?.display_order ?? 0) - (b.service_categories?.display_order ?? 0)) ||
          ((a.display_order ?? 0) - (b.display_order ?? 0))
      )
      .map((s: any) => {
        const p: any = byId.get(s.id);
        return {
          id: p?.id,
          service_id: s.id,
          service_name: s.name,
          category: s.service_categories?.slug ?? "General",
          title: p?.title ?? cfg.defaultTitle,
          body_markdown: p?.body_markdown ?? "",
          version: p?.version,
        };
      });

    setRows(merged);
    if (!activeId && merged.length) {
      setActiveId(merged[0].service_id);
    } else if (activeId && !merged.some((r) => r.service_id === activeId) && merged.length) {
      setActiveId(merged[0].service_id);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [currentKind]);

  if (!isAdmin && !isMedicalDirector) {
    return <div className="p-8 text-sm text-muted-foreground">Admin &amp; Medical Director access required.</div>;
  }

  const active = rows.find((r) => r.service_id === activeId);

  const save = async () => {
    if (!active) return;
    setBusy(true);
    const payload = {
      service_id: active.service_id,
      title: active.title.trim() || cfg.defaultTitle,
      body_markdown: active.body_markdown,
      last_edited_by: user?.id ?? null,
    };
    const { error } = await apiQuery(cfg.table as any).upsert(payload, { onConflict: "service_id" });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`${cfg.badge} instructions saved for ${active.service_name}`);
    load();
  };

  return (
    <div className={embedded ? "space-y-4" : "max-w-7xl mx-auto p-4 md:p-8 space-y-4"}>
      {/* Sub-tab Navigation Switcher: Before Treatment vs After Treatment */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3">
        <div>
          <h2 className="text-xl font-serif">{cfg.heading}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{cfg.blurb}</p>
        </div>
        <Tabs
          value={currentKind}
          onValueChange={(v) => setCurrentKind(v as Kind)}
          className="w-full sm:w-auto"
        >
          <TabsList className="grid grid-cols-2 w-full sm:w-80 h-9 p-1 bg-muted/60">
            <TabsTrigger value="pre" className="text-xs font-medium">
              Before Treatment
            </TabsTrigger>
            <TabsTrigger value="post" className="text-xs font-medium">
              After Treatment
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {loading ? (
        <div className="flex items-center justify-center p-12 text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading service instructions...
        </div>
      ) : (
        <div className="grid md:grid-cols-[280px_1fr] gap-4">
          {/* Services List on Left */}
          <aside className="rounded-xl border border-border bg-card p-2 max-h-[70vh] overflow-y-auto space-y-1">
            <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Offered Services ({rows.length})
            </div>
            {rows.map((r) => {
              const hasContent = Boolean(r.body_markdown && r.body_markdown.trim().length > 0);
              return (
                <button
                  key={r.service_id}
                  onClick={() => setActiveId(r.service_id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm transition ${
                    activeId === r.service_id
                      ? "bg-primary/10 text-foreground font-medium border border-primary/20"
                      : "hover:bg-muted text-muted-foreground"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-foreground">{r.service_name}</span>
                    {hasContent && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground capitalize mt-0.5">
                    {r.category} {hasContent ? "· Configured" : "· Default"}
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Active Service Editor on Right */}
          {active ? (
            <section className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between flex-wrap gap-2 border-b pb-3">
                <div>
                  <h3 className="font-semibold text-base text-foreground">{active.service_name}</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Badge variant="outline" className="text-[10px] uppercase">
                      {cfg.badge}
                    </Badge>
                    <span className="text-xs text-muted-foreground">Category: {active.category}</span>
                  </div>
                </div>
                <Button onClick={save} disabled={busy} size="sm" className="gap-1.5 shadow-sm">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Instructions
                </Button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Instruction Heading</label>
                <Input
                  value={active.title}
                  onChange={(e) =>
                    setRows((rs) =>
                      rs.map((r) =>
                        r.service_id === active.service_id ? { ...r, title: e.target.value } : r
                      )
                    )
                  }
                  placeholder="e.g., Pre-Treatment Instructions"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Instruction Content (Markdown Supported)
                  </label>
                  <span className="text-[11px] text-muted-foreground">## headings, - bullet points</span>
                </div>
                <Textarea
                  rows={14}
                  className="font-mono text-xs leading-relaxed"
                  value={active.body_markdown}
                  onChange={(e) =>
                    setRows((rs) =>
                      rs.map((r) =>
                        r.service_id === active.service_id
                          ? { ...r, body_markdown: e.target.value }
                          : r
                      )
                    )
                  }
                  placeholder={`Write ${cfg.badge.toLowerCase()} instructions for ${active.service_name}...`}
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <p className="text-xs text-muted-foreground">
                  Instructions will automatically be sent to clients booking <strong>{active.service_name}</strong>.
                </p>
                <Button onClick={save} disabled={busy} size="sm" className="gap-1.5">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Changes
                </Button>
              </div>
            </section>
          ) : (
            <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
              Select a service from the left list to view and edit its instructions.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
