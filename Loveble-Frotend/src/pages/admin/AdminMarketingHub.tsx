import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { ApiClient, apiQuery } from "@/services/api";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { 
  Megaphone, Plus, Sparkles, Send, Calendar, Users, Star, MessageSquare, 
  Tag, Gift, ArrowRight, ExternalLink, RefreshCw, Trash2, CheckCircle2, 
  Clock, MapPin, Layers, Loader2, ShieldCheck
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

type AudienceType = "everyone" | "service" | "location" | "date_range";

export default function AdminMarketingHub() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const rawTab = params.get("tab") || "campaigns";
  const tab = ["campaigns", "reviews", "offers"].includes(rawTab) ? rawTab : "campaigns";

  // Shared Data State
  const [services, setServices] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [loadingServices, setLoadingServices] = useState(false);

  // Campaigns State
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);
  const [isCampaignModalOpen, setIsCampaignModalOpen] = useState(false);
  const [savingCampaign, setSavingCampaign] = useState(false);
  
  // Campaign Form State
  const [campName, setCampName] = useState("");
  const [campSubject, setCampSubject] = useState("");
  const [campMessage, setCampMessage] = useState("Hi {{first_name}},\n\nSpecial offer from Radiantilyk! Book your next appointment this month and enjoy 15% off.\n\nWarmly,\nRadiantilyk Team");
  const [audienceType, setAudienceType] = useState<AudienceType>("everyone");
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sendMode, setSendMode] = useState<"now" | "schedule">("now");
  const [scheduledAt, setScheduledAt] = useState("");
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // AI Assist State (Optional small button inside modal)
  const [aiPrompt, setAiPrompt] = useState("");
  const [showAiInput, setShowAiInput] = useState(false);
  const [aiDrafting, setAiDrafting] = useState(false);

  // Reviews State
  const [reviewsData, setReviewsData] = useState<any>(null);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [togglingAutoReview, setTogglingAutoReview] = useState(false);

  // Offers State
  const [offersData, setOffersData] = useState<any>(null);
  const [loadingOffers, setLoadingOffers] = useState(true);
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
  const [savingPromo, setSavingPromo] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [promoType, setPromoType] = useState<"percent" | "fixed">("percent");
  const [promoValue, setPromoValue] = useState("15");
  const [promoExpiry, setPromoExpiry] = useState("");

  // Birthday Settings Form
  const [autoBirthday, setAutoBirthday] = useState(true);
  const [bdayDiscount, setBdayDiscount] = useState("$50 Credit");
  const [bdayMessage, setBdayMessage] = useState("Happy Birthday {{first_name}}! Enjoy $50 off your treatment this month.");
  const [savingBirthday, setSavingBirthday] = useState(false);

  // Fetch Services & Locations from Website APIs
  useEffect(() => {
    (async () => {
      setLoadingServices(true);
      const [svcRes, locRes] = await Promise.all([
        ApiClient.get("services/public"),
        ApiClient.get("locations"),
      ]);
      if (svcRes.data?.data) {
        const flat: any[] = [];
        svcRes.data.data.forEach((cat: any) => {
          if (cat.services) flat.push(...cat.services);
        });
        setServices(flat);
      }
      if (locRes.data?.data) {
        setLocations(locRes.data.data);
      }
      setLoadingServices(false);
    })();
  }, []);

  // Fetch Campaigns
  const fetchCampaigns = async () => {
    setLoadingCampaigns(true);
    try {
      const res = await ApiClient.get("marketing/campaigns");
      const list = res.data?.data || (Array.isArray(res.data) ? res.data : []);
      if (list.length > 0) setCampaigns(list);
    } catch {
      // safe fallback
    } finally {
      setLoadingCampaigns(false);
    }
  };

  // Fetch Reviews
  const fetchReviews = async () => {
    setLoadingReviews(true);
    try {
      const res = await ApiClient.get("marketing/reviews");
      const data = res.data?.data || (res.data?.reviews ? res.data : null);
      if (data) {
        setReviewsData(data);
      }
    } catch (err: any) {
      toast.error("Failed to load reviews data");
    } finally {
      setLoadingReviews(false);
    }
  };

  // Fetch Offers
  const fetchOffers = async () => {
    setLoadingOffers(true);
    try {
      const res = await ApiClient.get("marketing/offers");
      const data = res.data?.data || res.data;
      if (data && (data.promos || data.birthdaySettings)) {
        setOffersData(data);
        if (data.birthdaySettings) {
          setAutoBirthday(data.birthdaySettings.autoBirthdayEnabled !== false);
          setBdayDiscount(data.birthdaySettings.birthdayOfferDiscount || "$50 Credit");
          setBdayMessage(data.birthdaySettings.birthdayMessage || "");
        }
      }
    } catch {
      // safe fallback
    } finally {
      setLoadingOffers(false);
    }
  };

  useEffect(() => {
    if (tab === "campaigns") fetchCampaigns();
    if (tab === "reviews") fetchReviews();
    if (tab === "offers") fetchOffers();
  }, [tab]);

  // Live Recipient Audience Preview
  useEffect(() => {
    if (!isCampaignModalOpen) return;
    const updatePreview = async () => {
      setPreviewLoading(true);
      const res = await ApiClient.post("marketing/preview-audience", {
        body: {
          audienceType,
          serviceId: selectedServiceId || undefined,
          locationId: selectedLocationId || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
      });
      if (res.data?.data) {
        setPreviewCount(res.data.data.eligibleCount ?? 0);
      }
      setPreviewLoading(false);
    };
    updatePreview();
  }, [audienceType, selectedServiceId, selectedLocationId, startDate, endDate, isCampaignModalOpen]);

  // Handle Campaign Submit
  const handleSaveCampaign = async () => {
    if (!campName.trim() || !campSubject.trim() || !campMessage.trim()) {
      toast.error("Please fill in campaign name, subject line, and message");
      return;
    }
    setSavingCampaign(true);
    const payload = {
      name: campName,
      subject: campSubject,
      bodyMarkdown: campMessage,
      audienceType,
      audienceParams: {
        serviceId: selectedServiceId || undefined,
        locationId: selectedLocationId || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      },
      status: sendMode === "now" ? "sent" : "scheduled",
      scheduledAt: sendMode === "schedule" ? scheduledAt : null,
    };
    const res = await ApiClient.post("marketing/campaigns", { body: payload });
    setSavingCampaign(false);
    if (res.data?.success) {
      toast.success(sendMode === "now" ? "Campaign broadcast sent!" : "Campaign scheduled successfully");
      setIsCampaignModalOpen(false);
      resetCampaignForm();
      fetchCampaigns();
    } else {
      toast.error(res.error || "Failed to create campaign");
    }
  };

  const resetCampaignForm = () => {
    setCampName("");
    setCampSubject("");
    setCampMessage("Hi {{first_name}},\n\nSpecial offer from Radiantilyk! Book your next appointment this month and enjoy 15% off.\n\nWarmly,\nRadiantilyk Team");
    setAudienceType("everyone");
    setSelectedServiceId("");
    setSelectedLocationId("");
    setStartDate("");
    setEndDate("");
    setSendMode("now");
    setScheduledAt("");
    setShowAiInput(false);
    setAiPrompt("");
  };

  // Small Optional AI Assistant
  const handleAiDraft = async () => {
    if (!aiPrompt.trim()) {
      toast.error("Enter a short prompt (e.g., Botox spring sale)");
      return;
    }
    setAiDrafting(true);
    const res = await ApiClient.post("ai-draft-newsletter", {
      body: { prompt: aiPrompt, generateImage: false },
    });
    setAiDrafting(false);
    if (res.data?.draft) {
      setCampSubject(res.data.draft.subject || campSubject);
      setCampMessage(res.data.draft.body_markdown || campMessage);
      toast.success("AI draft generated!");
      setShowAiInput(false);
    } else {
      toast.error("AI drafting unavailable, using template.");
    }
  };

  // Toggle Auto Review Requests
  const handleToggleAutoReviews = async (enabled: boolean) => {
    setTogglingAutoReview(true);
    const res = await ApiClient.post("marketing/reviews/toggle", { body: { enabled } });
    setTogglingAutoReview(false);
    if (res.data?.success) {
      setReviewsData((prev: any) => ({ ...prev, autoReviewEnabled: enabled }));
      toast.success(`Automatic Review Requests turned ${enabled ? "ON" : "OFF"}`);
    }
  };

  // Resend Review Request
  const handleResendReview = async (appointmentId: string) => {
    const res = await ApiClient.post("marketing/reviews/resend", { body: { appointmentId } });
    if (res.data?.success) {
      toast.success(res.data.data?.message || "Review request re-sent to patient!");
      fetchReviews();
    } else {
      toast.error(res.error || "Failed to re-send review request");
    }
  };

  // Save Promo Code
  const handleSavePromo = async () => {
    if (!promoCode.trim() || !promoValue) {
      toast.error("Please enter a valid promo code and discount amount");
      return;
    }
    setSavingPromo(true);
    const res = await ApiClient.post("marketing/promos", {
      body: {
        code: promoCode,
        discountType: promoType,
        discountValue: Number(promoValue),
        expiresAt: promoExpiry || null,
        isActive: true,
      },
    });
    setSavingPromo(false);
    if (res.data?.success) {
      toast.success(`Promo Code '${promoCode.toUpperCase()}' created!`);
      setIsPromoModalOpen(false);
      setPromoCode("");
      setPromoValue("15");
      setPromoExpiry("");
      fetchOffers();
    } else {
      toast.error(res.error || "Failed to create promo code");
    }
  };

  // Toggle Promo Active
  const handleTogglePromo = async (id: string, currentActive: boolean) => {
    const res = await ApiClient.patch(`marketing/promos/${id}`, { body: { isActive: !currentActive } });
    if (res.data?.success) {
      toast.success(`Promo code ${!currentActive ? "activated" : "deactivated"}`);
      fetchOffers();
    }
  };

  // Save Birthday Settings
  const handleSaveBirthday = async () => {
    setSavingBirthday(true);
    const res = await ApiClient.post("marketing/birthday-settings", {
      body: {
        autoBirthdayEnabled: autoBirthday,
        birthdayOfferDiscount: bdayDiscount,
        birthdayMessage: bdayMessage,
      },
    });
    setSavingBirthday(false);
    if (res.data?.success) {
      toast.success("Birthday Offer settings saved!");
      fetchOffers();
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="font-serif text-2xl md:text-3xl text-foreground flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-primary" /> Marketing &amp; Offers
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage client messaging campaigns, automatic review requests, and promotional codes.
          </p>
        </div>

        {tab === "campaigns" && (
          <Button onClick={() => setIsCampaignModalOpen(true)} className="gap-2 shadow-sm">
            <Plus className="h-4 w-4" /> New Campaign
          </Button>
        )}
        {tab === "offers" && (
          <Button onClick={() => setIsPromoModalOpen(true)} className="gap-2 shadow-sm">
            <Plus className="h-4 w-4" /> Create Promo Code
          </Button>
        )}
      </header>

      {/* Primary 3 Navigation Tabs */}
      <Tabs
        value={tab}
        onValueChange={(v) => {
          const next = new URLSearchParams(params);
          next.set("tab", v);
          setParams(next, { replace: true });
        }}
        className="w-full"
      >
        <TabsList className="grid grid-cols-3 w-full max-w-md h-11 p-1 bg-muted/60 rounded-lg">
          <TabsTrigger value="campaigns" className="text-sm font-medium gap-2">
            <Megaphone className="h-4 w-4" /> Campaigns
          </TabsTrigger>
          <TabsTrigger value="reviews" className="text-sm font-medium gap-2">
            <Star className="h-4 w-4" /> Reviews
          </TabsTrigger>
          <TabsTrigger value="offers" className="text-sm font-medium gap-2">
            <Tag className="h-4 w-4" /> Offers
          </TabsTrigger>
        </TabsList>

        {/* ==================================================================== */}
        {/* TAB 1: CAMPAIGNS */}
        {/* ==================================================================== */}
        <TabsContent value="campaigns" className="space-y-6 mt-6">
          {loadingCampaigns ? (
            <div className="flex items-center justify-center p-12 text-muted-foreground gap-2">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading campaigns...
            </div>
          ) : campaigns.length === 0 ? (
            <Card className="text-center p-8 md:p-12 border-dashed">
              <Megaphone className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-40" />
              <h3 className="text-lg font-medium">No Campaigns Broadcast Yet</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                Broadcast email notifications and special promotions directly to your opted-in clients.
              </p>
              <Button onClick={() => setIsCampaignModalOpen(true)} className="mt-4 gap-2">
                <Plus className="h-4 w-4" /> Create First Campaign
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {campaigns.map((c: any) => (
                <Card key={c.id} className="relative overflow-hidden hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={c.status === "sent" ? "default" : c.status === "scheduled" ? "secondary" : "outline"} className="capitalize">
                        {c.status === "sent" ? "Sent Broadcast" : c.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {c.createdAt ? format(new Date(c.createdAt), "MMM d, yyyy") : "Recently"}
                      </span>
                    </div>
                    <CardTitle className="text-lg font-semibold mt-2">{c.name}</CardTitle>
                    <CardDescription className="line-clamp-1">{c.subject}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="text-xs bg-muted/40 p-2.5 rounded-md text-muted-foreground space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-foreground">Audience:</span>
                        <span className="capitalize">{c.audienceType.replace("_", " ")}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-foreground">Opted-in Recipients:</span>
                        <span>{c.recipientCount || 0} clients</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-muted-foreground">
                        {c.scheduledAt ? `Scheduled: ${format(new Date(c.scheduledAt), "PPp")}` : c.lastRunAt ? `Sent on ${format(new Date(c.lastRunAt), "PP")}` : "Draft ready"}
                      </span>
                      {c.status !== "sent" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            ApiClient.patch(`marketing/campaigns/${c.id}`, { body: { status: "sent" } });
                            toast.success("Broadcast sent to recipients!");
                            fetchCampaigns();
                          }}
                          className="gap-1 text-xs"
                        >
                          <Send className="h-3 w-3" /> Send Now
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* CREATE CAMPAIGN MODAL */}
          <Dialog open={isCampaignModalOpen} onOpenChange={setIsCampaignModalOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Megaphone className="h-5 w-5 text-primary" /> Create Marketing Campaign
                </DialogTitle>
                <DialogDescription>
                  Broadcast special offers and announcements to eligible opted-in patients.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2">
                {/* Campaign Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Campaign Name</label>
                  <Input placeholder="e.g., Fall Botox Special" value={campName} onChange={(e) => setCampName(e.target.value)} />
                </div>

                {/* Audience Selection */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Target Audience</label>
                  <Select value={audienceType} onValueChange={(v: AudienceType) => setAudienceType(v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select Audience" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="everyone">All Eligible Clients (Opted-in)</SelectItem>
                      <SelectItem value="service">By Service Offered</SelectItem>
                      <SelectItem value="location">By Clinic Location</SelectItem>
                      <SelectItem value="date_range">By Appointment Date Range</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Conditional Audience Filters */}
                {audienceType === "service" && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Select Service</label>
                    <Select value={selectedServiceId} onValueChange={setSelectedServiceId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Pick a service" />
                      </SelectTrigger>
                      <SelectContent>
                        {services.map((s) => (
                          <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {audienceType === "location" && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Select Location</label>
                    <Select value={selectedLocationId} onValueChange={setSelectedLocationId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Pick a location" />
                      </SelectTrigger>
                      <SelectContent>
                        {locations.map((loc) => (
                          <SelectItem key={loc.id} value={loc.id}>{loc.name} ({loc.city})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {audienceType === "date_range" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium">From Date</label>
                      <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium">To Date</label>
                      <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                    </div>
                  </div>
                )}

                {/* Live Recipient Preview Badge */}
                <div className="bg-primary/5 border border-primary/20 p-3 rounded-lg flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm text-foreground">
                    <Users className="h-4 w-4 text-primary" />
                    <span className="font-medium">Eligible Opted-In Recipients:</span>
                  </div>
                  {previewLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  ) : (
                    <Badge variant="secondary" className="font-semibold text-primary">
                      {previewCount ?? 0} Clients
                    </Badge>
                  )}
                </div>

                {/* Subject Line */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Subject Line</label>
                  <Input placeholder="e.g., Exclusive 15% Off Your Next Visit" value={campSubject} onChange={(e) => setCampSubject(e.target.value)} />
                </div>

                {/* Optional AI Assistant Inline Toggle */}
                {!showAiInput ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAiInput(true)}
                    className="text-xs text-primary gap-1.5 p-0 h-auto font-medium hover:bg-transparent"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Generate content with AI ✨
                  </Button>
                ) : (
                  <div className="bg-muted/40 p-3 rounded-lg border space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="flex items-center gap-1"><Sparkles className="h-3.5 w-3.5 text-primary" /> AI Campaign Drafter</span>
                      <button onClick={() => setShowAiInput(false)} className="text-muted-foreground hover:text-foreground">✕</button>
                    </div>
                    <div className="flex gap-2">
                      <Input placeholder="e.g., Write a friendly spring Botox reminder" value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} className="text-xs h-8" />
                      <Button type="button" size="sm" onClick={handleAiDraft} disabled={aiDrafting} className="text-xs h-8 whitespace-nowrap">
                        {aiDrafting ? <Loader2 className="h-3 w-3 animate-spin" /> : "Draft"}
                      </Button>
                    </div>
                  </div>
                )}

                {/* Message Body */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Message Body</label>
                  <Textarea rows={5} value={campMessage} onChange={(e) => setCampMessage(e.target.value)} />
                  <p className="text-[11px] text-muted-foreground">Available tags: <code className="bg-muted px-1 rounded text-[10px]">&#123;&#123;first_name&#125;&#125;</code></p>
                </div>

                {/* Send Mode */}
                <div className="space-y-2 pt-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Delivery Schedule</label>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input type="radio" name="sendMode" checked={sendMode === "now"} onChange={() => setSendMode("now")} />
                      <span>Send Broadcast Now</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input type="radio" name="sendMode" checked={sendMode === "schedule"} onChange={() => setSendMode("schedule")} />
                      <span>Schedule for Later</span>
                    </label>
                  </div>

                  {sendMode === "schedule" && (
                    <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} className="mt-2 text-xs" />
                  )}
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCampaignModalOpen(false)}>Cancel</Button>
                <Button onClick={handleSaveCampaign} disabled={savingCampaign} className="gap-2">
                  {savingCampaign ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {sendMode === "now" ? "Send Campaign Now" : "Schedule Campaign"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* ==================================================================== */}
        {/* TAB 2: REVIEWS */}
        {/* ==================================================================== */}
        <TabsContent value="reviews" className="space-y-6 mt-6">
          {loadingReviews ? (
            <div className="flex items-center justify-center p-12 text-muted-foreground gap-2">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading reviews workflow...
            </div>
          ) : (
            <>
              {/* Top Toggle Switch */}
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-primary" /> Automatic Google Review Requests
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Automatically sends a review invitation link to patients after their appointment is marked <Badge variant="outline" className="text-[10px]">COMPLETED</Badge>.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium">
                      {reviewsData?.autoReviewEnabled ? "Active (ON)" : "Paused (OFF)"}
                    </span>
                    <Switch
                      checked={reviewsData?.autoReviewEnabled}
                      onCheckedChange={handleToggleAutoReviews}
                      disabled={togglingAutoReview}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* KPI Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="p-4 pb-2">
                    <CardDescription className="text-xs font-medium">Requests Sent</CardDescription>
                    <CardTitle className="text-2xl font-bold text-foreground">
                      {reviewsData?.metrics?.requestsSent ?? 0}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader className="p-4 pb-2">
                    <CardDescription className="text-xs font-medium">Awaiting Feedback</CardDescription>
                    <CardTitle className="text-2xl font-bold text-amber-600">
                      {reviewsData?.metrics?.awaitingFeedback ?? 0}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader className="p-4 pb-2">
                    <CardDescription className="text-xs font-medium">Average Rating</CardDescription>
                    <CardTitle className="text-2xl font-bold text-primary flex items-center gap-1">
                      {reviewsData?.metrics?.averageRating || "5.0"} <Star className="h-5 w-5 fill-primary" />
                    </CardTitle>
                  </CardHeader>
                </Card>
              </div>

              {/* Reviews Table */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg font-semibold">Reviews Log</CardTitle>
                  <CardDescription>
                    Track review requests and patient ratings across clinic locations.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground border-y">
                      <tr>
                        <th className="p-3 pl-4">Patient</th>
                        <th className="p-3">Location</th>
                        <th className="p-3">Rating</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right pr-4">Resend</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {!reviewsData?.reviews || reviewsData.reviews.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-6 text-center text-muted-foreground text-sm">
                            No review requests found yet.
                          </td>
                        </tr>
                      ) : (
                        reviewsData.reviews.map((r: any) => (
                          <tr key={r.id} className="hover:bg-muted/30 transition-colors">
                            <td className="p-3 pl-4 font-medium">
                              <div>{r.patientName}</div>
                            </td>
                            <td className="p-3">
                              <div className="flex items-center gap-1.5">
                                <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                                <span className="text-xs font-medium">{r.locationName}</span>
                              </div>
                            </td>
                            <td className="p-3">
                              {r.status === "reviewed" && r.rating ? (
                                <div className="flex items-center gap-1 text-amber-500">
                                  {Array.from({ length: r.rating }).map((_, i) => (
                                    <Star key={i} className="h-3.5 w-3.5 fill-amber-500" />
                                  ))}
                                  <span className="text-xs text-foreground font-medium ml-1">({r.rating})</span>
                                </div>
                              ) : (
                                <span className="text-muted-foreground text-xs font-mono">—</span>
                              )}
                            </td>
                            <td className="p-3">
                              <Badge
                                variant={r.status === "reviewed" ? "default" : "secondary"}
                                className="capitalize text-[11px]"
                              >
                                {r.status === "reviewed" ? "Reviewed" : "Sent"}
                              </Badge>
                            </td>
                            <td className="p-3 text-right pr-4">
                              {r.status !== "reviewed" ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleResendReview(r.id)}
                                  className="h-7 text-xs gap-1"
                                >
                                  <RefreshCw className="h-3 w-3" /> Resend
                                </Button>
                              ) : (
                                <span className="text-xs text-muted-foreground">Reviewed</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* ==================================================================== */}
        {/* TAB 3: OFFERS */}
        {/* ==================================================================== */}
        <TabsContent value="offers" className="space-y-6 mt-6">
          {loadingOffers ? (
            <div className="flex items-center justify-center p-12 text-muted-foreground gap-2">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading promo codes &amp; offers...
            </div>
          ) : (
            <>
              {/* Promo Codes Section */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div>
                    <CardTitle className="text-lg font-semibold flex items-center gap-2">
                      <Tag className="h-5 w-5 text-primary" /> Promotional Discount Codes
                    </CardTitle>
                    <CardDescription>
                      Create and manage active promo codes for client booking checkout.
                    </CardDescription>
                  </div>
                  <Button onClick={() => setIsPromoModalOpen(true)} size="sm" className="gap-1.5">
                    <Plus className="h-4 w-4" /> Create Code
                  </Button>
                </CardHeader>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground border-y">
                      <tr>
                        <th className="p-3 pl-4">Promo Code</th>
                        <th className="p-3">Discount</th>
                        <th className="p-3">Expiration</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right pr-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {offersData?.promos?.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-6 text-center text-muted-foreground text-sm">
                            No promo codes active. Click "Create Code" to add a new promotion.
                          </td>
                        </tr>
                      ) : (
                        offersData?.promos?.map((p: any) => (
                          <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                            <td className="p-3 pl-4">
                              <Badge variant="outline" className="font-mono text-sm px-2.5 py-0.5 border-primary/40 text-primary">
                                {p.code}
                              </Badge>
                            </td>
                            <td className="p-3 font-semibold">
                              {p.discountType === "percent" ? `${p.discountValue}% OFF` : `$${p.discountValue} OFF`}
                            </td>
                            <td className="p-3 text-xs text-muted-foreground">
                              {p.expiresAt ? format(new Date(p.expiresAt), "MMM d, yyyy") : "No Expiration"}
                            </td>
                            <td className="p-3">
                              <Switch
                                checked={p.isActive}
                                onCheckedChange={() => handleTogglePromo(p.id, p.isActive)}
                              />
                            </td>
                            <td className="p-3 text-right pr-4">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={async () => {
                                  await ApiClient.delete(`marketing/promos/${p.id}`);
                                  toast.success("Promo code deleted");
                                  fetchOffers();
                                }}
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </CardContent>
              </Card>

              {/* Birthday Offer Section */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg font-semibold flex items-center gap-2">
                      <Gift className="h-5 w-5 text-primary" /> Automatic Birthday Offer
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-muted-foreground">Enabled</span>
                      <Switch checked={autoBirthday} onCheckedChange={setAutoBirthday} />
                    </div>
                  </div>
                  <CardDescription>
                    Automatically sends a birthday surprise discount to opted-in patients during their birth month.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Birthday Discount / Credit</label>
                      <Input value={bdayDiscount} onChange={(e) => setBdayDiscount(e.target.value)} placeholder="e.g., $50 Credit" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Birthday Email Message</label>
                    <Textarea rows={3} value={bdayMessage} onChange={(e) => setBdayMessage(e.target.value)} />
                  </div>

                  <Button onClick={handleSaveBirthday} disabled={savingBirthday} size="sm" className="gap-2">
                    {savingBirthday ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Save Birthday Settings
                  </Button>
                </CardContent>
              </Card>

              {/* Links to Existing Modules (No Duplication) */}
              <Card className="bg-muted/30 border-dashed">
                <CardContent className="p-4 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <Layers className="h-4 w-4 text-primary" /> Packages &amp; Gift Card Management
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      Treatment packages and gift cards are managed in their dedicated EMR admin sections.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate("/admin/treatment-plans")}
                      className="gap-1.5 text-xs whitespace-nowrap"
                    >
                      Manage Treatment Packages <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate("/admin/rewards")}
                      className="gap-1.5 text-xs whitespace-nowrap"
                    >
                      Manage Gift Cards <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {/* CREATE PROMO CODE MODAL */}
          <Dialog open={isPromoModalOpen} onOpenChange={setIsPromoModalOpen}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Tag className="h-5 w-5 text-primary" /> Create Promo Code
                </DialogTitle>
                <DialogDescription>
                  Generate a discount promo code for checkout.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Promo Code</label>
                  <Input placeholder="e.g., GLOW2026" value={promoCode} onChange={(e) => setPromoCode(e.target.value)} className="font-mono uppercase" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Type</label>
                    <Select value={promoType} onValueChange={(v: "percent" | "fixed") => setPromoType(v)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percent">Percentage (%)</SelectItem>
                        <SelectItem value="fixed">Fixed Dollar ($)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Value</label>
                    <Input type="number" value={promoValue} onChange={(e) => setPromoValue(e.target.value)} placeholder="15" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Expiration Date (Optional)</label>
                  <Input type="date" value={promoExpiry} onChange={(e) => setPromoExpiry(e.target.value)} />
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setIsPromoModalOpen(false)}>Cancel</Button>
                <Button onClick={handleSavePromo} disabled={savingPromo}>
                  {savingPromo ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Promo Code"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>
      </Tabs>
    </div>
  );
}
