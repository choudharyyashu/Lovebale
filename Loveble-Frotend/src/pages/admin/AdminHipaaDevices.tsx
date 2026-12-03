// Radiantilyk Aesthetic EMR — HIPAA IT Device & Media Register (§164.310(d))
import { useEffect, useState, useMemo } from "react";
import { hipaaDeviceService, HipaaItDevice, CreateHipaaDevicePayload } from "@/services/api/hipaaDeviceService";
import { staffService } from "@/services/api/staffService";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import {
  Laptop, Smartphone, Tablet, Monitor, HardDrive, Plus, Search, Pencil, Trash2,
  ShieldCheck, ShieldAlert, Lock, Unlock, CheckCircle2, AlertTriangle, Loader2, RefreshCw, XCircle
} from "lucide-react";
import { usePageMeta } from "@/hooks/usePageMeta";

const DEVICE_TYPES = ["Laptop", "Desktop", "iPad/Tablet", "Work Phone", "Other"];

const STATUS_BADGES: Record<string, { label: string; style: string }> = {
  active: { label: "Active", style: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" },
  lost_stolen: { label: "Lost / Stolen", style: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30" },
  decommissioned: { label: "Decommissioned", style: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30" },
  disposed: { label: "Disposed / Wiped", style: "bg-muted text-muted-foreground border-muted-foreground/30" },
};

const getDeviceIcon = (type: string) => {
  switch (type?.toLowerCase()) {
    case "laptop": return Laptop;
    case "work phone": return Smartphone;
    case "ipad/tablet": return Tablet;
    case "desktop": return Monitor;
    default: return HardDrive;
  }
};

export default function AdminHipaaDevices() {
  usePageMeta({ title: "HIPAA IT Device & Media Register · Admin" });
  const { user, isAdmin, isPrivacyOfficer } = useAuth();

  const [devices, setDevices] = useState<HipaaItDevice[]>([]);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  // Modal States
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<HipaaItDevice | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<CreateHipaaDevicePayload>({
    deviceName: "",
    deviceType: "Laptop",
    serialNumber: "",
    assignedUserId: "",
    assignedUserName: "",
    manufacturer: "",
    model: "",
    operatingSystem: "",
    isEncrypted: true,
    screenLockEnabled: true,
    status: "active",
    dateAssigned: new Date().toISOString().slice(0, 10),
  });

  // Decommission Modal State
  const [decommissionOpen, setDecommissionOpen] = useState(false);
  const [decommissionDevice, setDecommissionDevice] = useState<HipaaItDevice | null>(null);
  const [decommissionStatus, setDecommissionStatus] = useState<"decommissioned" | "disposed" | "lost_stolen">("decommissioned");
  const [disposalMethod, setDisposalMethod] = useState("Factory Data Wipe + DoD 5220.22-M Overwrite");
  const [disposalNotes, setDisposalNotes] = useState("");
  const [decommissioning, setDecommissioning] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [devs, staff] = await Promise.all([
        hipaaDeviceService.listDevices({ status: statusFilter, deviceType: typeFilter, search }),
        staffService.getStaffProfiles(false).catch(() => []),
      ]);
      setDevices(devs || []);
      setStaffList(Array.isArray(staff) ? staff : []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load HIPAA IT device registry");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, typeFilter]);

  const openCreateModal = () => {
    setEditingDevice(null);
    setForm({
      deviceName: "",
      deviceType: "Laptop",
      serialNumber: "",
      assignedUserId: "",
      assignedUserName: "",
      manufacturer: "",
      model: "",
      operatingSystem: "",
      isEncrypted: true,
      screenLockEnabled: true,
      status: "active",
      dateAssigned: new Date().toISOString().slice(0, 10),
    });
    setModalOpen(true);
  };

  const openEditModal = (dev: HipaaItDevice) => {
    setEditingDevice(dev);
    setForm({
      deviceName: dev.deviceName,
      deviceType: dev.deviceType,
      serialNumber: dev.serialNumber,
      assignedUserId: dev.assignedUserId || "",
      assignedUserName: dev.assignedUserName || "",
      manufacturer: dev.manufacturer || "",
      model: dev.model || "",
      operatingSystem: dev.operatingSystem || "",
      isEncrypted: dev.isEncrypted,
      screenLockEnabled: dev.screenLockEnabled,
      status: dev.status,
      dateAssigned: dev.dateAssigned ? dev.dateAssigned.slice(0, 10) : "",
    });
    setModalOpen(true);
  };

  const handleSaveDevice = async () => {
    if (!form.deviceName.trim()) return toast.error("Device Name is required");
    if (!form.serialNumber.trim()) return toast.error("Serial Number / Asset ID is required");

    setSaving(true);
    try {
      if (editingDevice) {
        await hipaaDeviceService.updateDevice(editingDevice.id, form);
        toast.success(`Updated device ${form.deviceName}`);
      } else {
        await hipaaDeviceService.createDevice(form);
        toast.success(`Registered new HIPAA IT Device ${form.deviceName}`);
      }
      setModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || "Error saving HIPAA IT device");
    } finally {
      setSaving(false);
    }
  };

  const openDecommissionModal = (dev: HipaaItDevice) => {
    setDecommissionDevice(dev);
    setDecommissionStatus("decommissioned");
    setDisposalMethod("Factory Data Wipe + Physical Drive Destruction");
    setDisposalNotes("");
    setDecommissionOpen(true);
  };

  const handleConfirmDecommission = async () => {
    if (!decommissionDevice) return;
    setDecommissioning(true);
    try {
      await hipaaDeviceService.decommissionOrDisposeDevice(decommissionDevice.id, {
        status: decommissionStatus,
        disposalMethod,
        disposalNotes,
        decommissionDate: new Date().toISOString().slice(0, 10),
        disposalDate: new Date().toISOString().slice(0, 10),
      });
      toast.success(`Device status updated to ${decommissionStatus}`);
      setDecommissionOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || "Error updating device lifecycle status");
    } finally {
      setDecommissioning(false);
    }
  };

  // Filtered devices list
  const filteredDevices = useMemo(() => {
    return devices.filter((d) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        d.deviceName.toLowerCase().includes(q) ||
        d.serialNumber.toLowerCase().includes(q) ||
        (d.assignedUserName || "").toLowerCase().includes(q) ||
        (d.manufacturer || "").toLowerCase().includes(q)
      );
    });
  }, [devices, search]);

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 md:p-8 space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-foreground">
              IT Devices &amp; Media Register
            </h1>
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-xs px-2.5 py-0.5 font-semibold rounded-full">
              <ShieldCheck className="h-3.5 w-3.5 mr-1" /> Active Safeguards
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Manage practice laptops, iPads, staff work phones, full-disk encryption, and disposal logs.
          </p>
        </div>

        <Button onClick={openCreateModal} className="h-9 text-xs rounded-xl font-semibold gap-1.5 shrink-0">
          <Plus className="h-4 w-4" /> Register New IT Device
        </Button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-card p-3 rounded-2xl border border-border shadow-2xs">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search device, serial, staff..."
            className="pl-9 h-9 text-xs rounded-xl border-border bg-background"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 text-xs w-[130px] rounded-xl border-border">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="lost_stolen">Lost / Stolen</SelectItem>
              <SelectItem value="decommissioned">Decommissioned</SelectItem>
              <SelectItem value="disposed">Disposed</SelectItem>
            </SelectContent>
          </Select>

          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-9 text-xs w-[140px] rounded-xl border-border">
              <SelectValue placeholder="Device Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {DEVICE_TYPES.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button variant="outline" size="icon" onClick={loadData} className="h-9 w-9 rounded-xl border-border shrink-0">
            <RefreshCw className="h-4 w-4 text-muted-foreground" />
          </Button>
        </div>
      </div>

      {/* Device Table */}
      {loading ? (
        <div className="py-16 text-center border border-border rounded-2xl bg-card">
          <Loader2 className="h-7 w-7 animate-spin text-primary mx-auto mb-2" />
          <p className="text-xs text-muted-foreground">Loading HIPAA IT Device Register...</p>
        </div>
      ) : filteredDevices.length === 0 ? (
        <Card className="p-12 text-center border border-dashed border-border rounded-2xl bg-card">
          <Laptop className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-foreground">No HIPAA IT Devices Registered</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
            No IT devices match your search. Register staff laptops, iPads, or work phones to maintain audit readiness.
          </p>
          <Button size="sm" onClick={openCreateModal} className="mt-4 rounded-xl text-xs font-semibold">
            <Plus className="h-3.5 w-3.5 mr-1.5" /> Register IT Device
          </Button>
        </Card>
      ) : (
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Device &amp; Type</th>
                  <th className="p-3.5">Serial / Asset ID</th>
                  <th className="p-3.5">Assigned Staff</th>
                  <th className="p-3.5">Encryption (AES)</th>
                  <th className="p-3.5">Screen Lock</th>
                  <th className="p-3.5">Lifecycle Status</th>
                  <th className="p-3.5">Assigned Date</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredDevices.map((dev) => {
                  const Icon = getDeviceIcon(dev.deviceType);
                  const badgeInfo = STATUS_BADGES[dev.status] || STATUS_BADGES.active;

                  return (
                    <tr key={dev.id} className="hover:bg-muted/30 transition-colors">
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="font-semibold text-foreground">{dev.deviceName}</div>
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              {dev.manufacturer} {dev.model} • {dev.deviceType}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="p-3.5 font-mono text-[11px] text-foreground font-medium">
                        {dev.serialNumber}
                      </td>

                      <td className="p-3.5 font-medium text-foreground">
                        {dev.assignedUserName || "— Unassigned —"}
                      </td>

                      <td className="p-3.5">
                        {dev.isEncrypted ? (
                          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px]">
                            <ShieldCheck className="h-3 w-3 mr-1" /> Encrypted
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30 text-[10px]">
                            <ShieldAlert className="h-3 w-3 mr-1" /> Unencrypted
                          </Badge>
                        )}
                      </td>

                      <td className="p-3.5">
                        {dev.screenLockEnabled ? (
                          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px]">
                            <Lock className="h-3 w-3 mr-1" /> Enabled (&le;5m)
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 text-[10px]">
                            <Unlock className="h-3 w-3 mr-1" /> Disabled
                          </Badge>
                        )}
                      </td>

                      <td className="p-3.5">
                        <Badge variant="outline" className={`${badgeInfo.style} text-[10px]`}>
                          {badgeInfo.label}
                        </Badge>
                      </td>

                      <td className="p-3.5 text-muted-foreground font-mono text-[11px]">
                        {dev.dateAssigned ? dev.dateAssigned.slice(0, 10) : "—"}
                      </td>

                      <td className="p-3.5 text-right space-x-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7 rounded-lg" onClick={() => openEditModal(dev)}>
                          <Pencil className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 rounded-lg text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                          onClick={() => openDecommissionModal(dev)}
                          title="Decommission / Dispose Device"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Register / Edit Device Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="p-6 bg-muted/30 border-b border-border">
            <DialogTitle className="font-serif text-lg font-medium text-foreground">
              {editingDevice ? "Edit HIPAA IT Device" : "Register New HIPAA IT Device"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-0.5">
              Enter hardware serials, security encryption parameters, and staff assignment.
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 space-y-4 text-xs max-h-[70vh] overflow-y-auto">
            <div className="space-y-1.5">
              <Label className="font-semibold">Device Name / Hostname</Label>
              <Input
                value={form.deviceName}
                onChange={(e) => setForm({ ...form, deviceName: e.target.value })}
                placeholder="e.g. San Jose Clinic - iPad 02"
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="font-semibold">Device Type</Label>
                <Select value={form.deviceType} onValueChange={(v) => setForm({ ...form, deviceType: v })}>
                  <SelectTrigger className="h-9 text-xs rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DEVICE_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="font-semibold">Serial Number / Asset Tag</Label>
                <Input
                  value={form.serialNumber}
                  onChange={(e) => setForm({ ...form, serialNumber: e.target.value })}
                  placeholder="e.g. F9DK3091L"
                  className="h-9 text-xs font-mono rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="font-semibold">Manufacturer</Label>
                <Input
                  value={form.manufacturer || ""}
                  onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                  placeholder="Apple / Dell / Lenovo"
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="font-semibold">Model / OS</Label>
                <Input
                  value={form.model || ""}
                  onChange={(e) => setForm({ ...form, model: e.target.value })}
                  placeholder="iPad Pro 11 / macOS Sonoma"
                  className="h-9 text-xs rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="font-semibold">Assigned Staff User</Label>
              <Select
                value={form.assignedUserId || "unassigned"}
                onValueChange={(v) => {
                  const staffObj = staffList.find((s: any) => s.user_id === v || s.userId === v || s.id === v);
                  const name = staffObj ? (staffObj.fullName || staffObj.full_name || staffObj.name) : "";
                  setForm({
                    ...form,
                    assignedUserId: v === "unassigned" ? "" : v,
                    assignedUserName: name,
                  });
                }}
              >
                <SelectTrigger className="h-9 text-xs rounded-xl">
                  <SelectValue placeholder="Select Staff Member" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">— Unassigned (Clinic Pool) —</SelectItem>
                  {staffList.map((s: any) => (
                    <SelectItem key={s.id || s.user_id} value={s.user_id || s.userId || s.id}>
                      {s.fullName || s.full_name || s.name || s.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Security Safeguard Switches */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border">
                <div>
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" /> Full-Disk Encryption Enabled (AES-256)
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    FileVault / BitLocker / iOS Hardware Encryption
                  </div>
                </div>
                <Switch
                  checked={form.isEncrypted}
                  onCheckedChange={(checked) => setForm({ ...form, isEncrypted: checked })}
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border">
                <div>
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <Lock className="h-4 w-4 text-emerald-600" /> Auto Screen-Lock Enabled (&le;5 Minutes)
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    Requires PIN / Passcode / Biometric lock
                  </div>
                </div>
                <Switch
                  checked={form.screenLockEnabled}
                  onCheckedChange={(checked) => setForm({ ...form, screenLockEnabled: checked })}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="p-4 bg-muted/30 border-t border-border flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)} disabled={saving} className="h-8 text-xs font-medium rounded-xl">
              Cancel
            </Button>
            <Button size="sm" onClick={handleSaveDevice} disabled={saving} className="h-8 text-xs font-semibold rounded-xl">
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
              {editingDevice ? "Update Device" : "Save IT Device"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Decommission & Disposal Modal */}
      <Dialog open={decommissionOpen} onOpenChange={setDecommissionOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl p-0 overflow-hidden">
          <DialogHeader className="p-6 bg-amber-500/10 border-b border-amber-500/20">
            <DialogTitle className="font-serif text-lg font-medium text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" /> Decommission / Wipe IT Device
            </DialogTitle>
            <DialogDescription className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
              Record disposal log and data wipe evidence per HIPAA §164.310(d)(2)(i).
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 space-y-4 text-xs">
            <div className="space-y-1.5">
              <Label className="font-semibold">Lifecycle Status</Label>
              <Select value={decommissionStatus} onValueChange={(v: any) => setDecommissionStatus(v)}>
                <SelectTrigger className="h-9 text-xs rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="decommissioned">Decommissioned (Retired from active use)</SelectItem>
                  <SelectItem value="disposed">Disposed / Wiped (Factory Data Wipe + Recycled)</SelectItem>
                  <SelectItem value="lost_stolen">Reported Lost / Stolen</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="font-semibold">Disposal / Wipe Method</Label>
              <Input
                value={disposalMethod}
                onChange={(e) => setDisposalMethod(e.target.value)}
                placeholder="Factory Data Reset, Cryptographic Erase, Shrew/DiskWipe"
                className="h-9 text-xs rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="font-semibold">Disposal Evidence &amp; Notes</Label>
              <Textarea
                value={disposalNotes}
                onChange={(e) => setDisposalNotes(e.target.value)}
                placeholder="Enter wipe receipt ID, physical destruction details, or breach incident ID..."
                className="text-xs rounded-xl min-h-[80px]"
              />
            </div>
          </div>

          <DialogFooter className="p-4 bg-muted/30 border-t border-border flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setDecommissionOpen(false)} disabled={decommissioning} className="h-8 text-xs font-medium rounded-xl">
              Cancel
            </Button>
            <Button size="sm" variant="destructive" onClick={handleConfirmDecommission} disabled={decommissioning} className="h-8 text-xs font-semibold rounded-xl">
              {decommissioning && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
              Confirm Status Change
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
