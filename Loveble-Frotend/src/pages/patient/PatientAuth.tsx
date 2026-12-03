import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authService } from "@/services/api";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { useAuth, resolveLandingRoute, AppRole } from "@/hooks/useAuth";

export default function PatientAuth() {
  const navigate = useNavigate();
  const { user, roles, loading: authLoading, refreshCurrentUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  // Auto-redirect ONLY if logged in user is a patient
  useEffect(() => {
    if (user && !authLoading && roles.includes("patient")) {
      navigate("/account", { replace: true });
    }
  }, [user, authLoading, roles, navigate]);

  const fillClientDemoCredentials = () => {
    setForm({ email: "patient01@gmail.com", password: "12345678" });
    toast.info("Demo credentials filled — click Sign in to proceed.");
  };

  const handleForgotPassword = async () => {
    const cleanEmail = form.email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast.error("Please enter your email address first.");
      return;
    }
    setLoading(true);
    const { error } = await authService.resetPasswordForEmail(cleanEmail);
    setLoading(false);
    if (error) {
      toast.error(error.message || "Could not send password reset email.");
    } else {
      toast.success("If an account exists, password reset instructions have been sent.");
    }
  };

  const submit = async (e?: React.FormEvent) => {
    if (e?.preventDefault) e.preventDefault();
    setLoading(true);

    const cleanEmail = form.email.trim().toLowerCase();
    const pass = form.password;

    const { data, error } = await authService.signInWithPassword({
      email: cleanEmail,
      password: pass,
    });

    setLoading(false);
    if (error) {
      const msg = error.message?.toLowerCase() ?? "";
      if (msg.includes("invalid") || msg.includes("credentials") || msg.includes("not found")) {
        toast.error("We couldn't sign you in. Please check your email and password.");
      } else {
        toast.error(error.message);
      }
      return;
    }

    // Check if forced password change is required
    if ((data as any)?.mustChangePassword) {
      navigate("/account/change-password", { replace: true });
      return;
    }

    await refreshCurrentUser();
    const userRoles: AppRole[] = (data as any)?.user?.roles || (data as any)?.roles || [];
    const target = userRoles.includes("patient")
      ? "/account"
      : resolveLandingRoute(userRoles);
    toast.success("Signed in successfully.");
    navigate(target, { replace: true });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col justify-between">
      <SiteHeader />
      <main className="flex-1 flex items-center justify-center px-4 py-4 md:py-6">
        <div className="w-full max-w-sm sm:max-w-[370px] bg-card/80 backdrop-blur-sm border border-border rounded-2xl p-3.5 sm:p-4 shadow-sm">
          <div className="text-center mb-4">
            <h1 className="font-serif text-xl sm:text-2xl font-normal tracking-tight">Radiantilyk Aesthetic</h1>
            <div className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 text-[10px] uppercase font-bold tracking-wider">
              <span>👤 Patient &amp; Client Portal</span>
            </div>
          </div>

          <div className="mb-3 rounded-xl border border-primary/20 bg-primary/5 p-2.5 text-xs">
            <div className="font-semibold text-foreground mb-0.5 flex items-center justify-between text-[11px]">
              <span>⚡ Quick Demo User</span>
              <span className="text-[9px] text-muted-foreground font-normal">Pass: <code className="bg-muted px-1 rounded text-foreground font-mono">12345678</code></span>
            </div>
            <button
              type="button"
              onClick={fillClientDemoCredentials}
              className="w-full mt-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-background hover:bg-secondary/60 transition text-left text-xs font-medium cursor-pointer flex items-center justify-between"
            >
              <div>
                👤 <strong>Demo Patient Account</strong>
                <span className="text-[10px] text-muted-foreground ml-1.5 font-mono">patient01@gmail.com</span>
              </div>
              <span className="text-[9px] bg-secondary text-secondary-foreground font-semibold px-1.5 py-0.5 rounded">User</span>
            </button>
          </div>

          <form onSubmit={submit} className="space-y-3">
            <div>
              <Label htmlFor="email" className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Email</Label>
              <Input id="email" type="email" autoFocus autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-0.5 h-8.5 text-xs" />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Password</Label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-[10px] text-primary hover:underline font-medium"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative mt-0.5">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="h-8.5 text-xs pr-8"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition p-0.5"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <Button type="submit" disabled={loading} className="w-full rounded-full h-8.5 text-xs font-medium mt-1">
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Sign in"}
            </Button>
          </form>

          <div className="mt-4 text-center text-xs text-muted-foreground">
            <span>New patient? </span>
            <Link to="/book" className="text-primary font-semibold hover:underline">
              Book an Appointment
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
