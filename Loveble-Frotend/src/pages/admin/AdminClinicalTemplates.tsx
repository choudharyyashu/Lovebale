import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSearchParams } from "react-router-dom";
import { FileText, ClipboardList, ShieldCheck } from "lucide-react";
import StaffConsents from "../staff/StaffConsents";
import StaffOpInstructions from "../staff/StaffOpInstructions";

const VALID = new Set(["consents", "instructions"]);

export default function AdminClinicalTemplates() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("tab") || "consents";
  const tab = VALID.has(raw) ? raw : (raw === "pre-op" || raw === "post-op" ? "instructions" : "consents");

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <header className="border-b pb-4">
        <h1 className="font-serif text-2xl md:text-3xl flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-primary" /> Clinical Templates &amp; Forms
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage informed consent forms and service-specific patient instructions (before &amp; after treatment).
        </p>
      </header>

      <Tabs
        value={tab}
        onValueChange={(v) => {
          const next = new URLSearchParams(params);
          next.set("tab", v);
          setParams(next, { replace: true });
        }}
        className="w-full space-y-6"
      >
        <TabsList className="grid grid-cols-2 w-full max-w-md h-11 p-1 bg-muted/60 rounded-lg">
          <TabsTrigger value="consents" className="text-sm font-medium gap-2">
            <FileText className="h-4 w-4" /> Consent Forms
          </TabsTrigger>
          <TabsTrigger value="instructions" className="text-sm font-medium gap-2">
            <ClipboardList className="h-4 w-4" /> Patient Instructions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="consents" className="mt-0">
          <StaffConsents />
        </TabsContent>

        <TabsContent value="instructions" className="mt-0">
          <StaffOpInstructions embedded />
        </TabsContent>
      </Tabs>
    </div>
  );
}
