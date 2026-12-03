import { Link, NavLink } from "react-router-dom";
import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { MapPin, Phone, Menu, X, Mail, UserCheck, Instagram, Facebook, Globe, Navigation } from "lucide-react";
import rkaLogo from "@/assets/rka-logo.webp";
import ThemeToggle from "@/components/ThemeToggle";
import NewsletterSignup from "@/components/NewsletterSignup";
import { useAuth } from "@/hooks/useAuth";

export const SiteHeader = ({ isPortal = false }: { isPortal?: boolean }) => {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { user, isAdmin, isPrivacyOfficer, isStaff } = useAuth();

  const accountPath = !user
    ? "/staff/login"
    : isAdmin
    ? "/staff/admin"
    : isPrivacyOfficer
    ? "/staff/security-officer"
    : isStaff
    ? "/staff/today"
    : "/account";

  useEffect(() => { setOpen(false); }, [location.pathname]);

  const skipToMain: React.MouseEventHandler<HTMLAnchorElement> = (e) => {
    e.preventDefault();
    const main = document.querySelector("main") as HTMLElement | null;
    if (!main) return;
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    main.focus({ preventScroll: false });
    main.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  return (
    <>
      <a
        href="#main-content"
        onClick={skipToMain}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:shadow-elegant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 bg-background/90 backdrop-blur-md border-b border-border transition-colors">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <img
              src={rkaLogo}
              alt="Radiantilyk Aesthetic"
              className="h-10 w-10 object-contain rounded-full shadow-soft group-hover:scale-105 transition-transform"
            />
            <div className="flex flex-col">
              <span className="font-serif text-lg tracking-tight font-medium text-foreground group-hover:text-primary transition-colors">
                Radiantilyk Aesthetic
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-medium">
                  MEDSPA
                </span>
                <span className="text-[10px] text-muted-foreground font-medium flex items-center gap-1">
                  <MapPin className="h-2.5 w-2.5 text-primary" />
                  San Jose · 2100 Curtner Ave, Ste 1B
                </span>
              </div>
            </div>
          </Link>
          <nav className="hidden md:flex items-center gap-8 text-sm">
            {!isPortal && (
              <>
                <NavLink to="/" end className={({ isActive }) => isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground transition"}>Home</NavLink>
                <NavLink to="/services" className={({ isActive }) => isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground transition"}>Services & Pricing</NavLink>
                <NavLink to="/model" className={({ isActive }) => isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground transition"}>Model Application</NavLink>
                <NavLink to="/account/auth" className={({ isActive }) => isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground transition"}>My Account</NavLink>
              </>
            )}
            <ThemeToggle />
            <NavLink to="/book" className="rounded-full bg-primary px-5 py-2 text-primary-foreground hover:opacity-90 transition shadow-soft">Book Appointment</NavLink>
          </nav>
          <div className="md:hidden flex items-center gap-2 shrink-0">
            <Link to="/book" className="rounded-full bg-primary px-3.5 py-2 text-sm text-primary-foreground">Book</Link>
            <button
              type="button"
              onClick={() => setOpen(v => !v)}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              className="relative z-50 inline-flex items-center justify-center h-12 w-12 -mr-2 rounded-full border border-border bg-background text-foreground active:scale-95 touch-manipulation"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>


        {open && (
          <div className="md:hidden border-t border-border bg-background">
            <nav className="container mx-auto px-4 py-3 flex flex-col text-sm">
              {!isPortal && (
                <>
                  <NavLink to="/" end className="py-3 border-b border-border">Home</NavLink>
                  <NavLink to="/services" className="py-3 border-b border-border">Services & Pricing</NavLink>
                  <NavLink to="/account/auth" className="py-3 border-b border-border">My Account</NavLink>
                  <NavLink to="/model" className="py-3 border-b border-border">Become a Model</NavLink>
                  <NavLink to="/faq" className="py-3 border-b border-border">FAQ</NavLink>
                </>
              )}
              <NavLink to="/book" className="py-3 border-b border-border">Book Appointment</NavLink>

              <a href="tel:4083511873" className="py-3 flex items-center gap-2 text-muted-foreground border-b border-border"><Phone className="h-3.5 w-3.5" /> Call 408 · 351 · 1873</a>
              <a href="sms:+14083511873" className="py-3 flex items-center gap-2 text-muted-foreground border-b border-border">💬 Text us</a>
              <div className="py-3 flex items-center justify-between">
                <span className="text-muted-foreground">Appearance</span>
                <ThemeToggle />
              </div>
            </nav>
          </div>
        )}
      </header>
    </>
  );
};

export const SiteFooter = () => (
  <footer className="border-t border-border bg-background text-foreground pt-4 pb-4 transition-colors duration-300">
    <div className="container mx-auto px-6 md:px-10 grid gap-6 grid-cols-1 sm:grid-cols-2 md:grid-cols-4 items-start text-xs">
      {/* Column 1: Brand Info */}
      <div className="space-y-2 flex flex-col items-center text-center">
        <div className="flex flex-col items-center gap-2">
          <img src={rkaLogo} alt="Radiantilyk Aesthetic" className="h-10 w-10 rounded-full object-cover border border-border" />
          <div className="flex flex-col items-center">
            <div className="font-serif text-lg font-medium text-foreground leading-tight">Radiantilyk Aesthetic</div>
            <div className="text-[10px] uppercase tracking-widest text-primary font-semibold">MEDSPA</div>
          </div>
        </div>
        <p className="text-muted-foreground text-[11px] leading-relaxed italic max-w-xs m-0">
          A quiet ritual of refinement. Luxury medspa in San Jose.
        </p>
        <div className="flex items-center justify-center gap-3 pt-1">
          <a href="https://instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram" className="p-2 rounded-full border border-border bg-card hover:bg-primary hover:text-primary-foreground transition text-primary">
            <Instagram className="h-3.5 w-3.5" />
          </a>
          <a href="https://facebook.com" target="_blank" rel="noreferrer" aria-label="Facebook" className="p-2 rounded-full border border-border bg-card hover:bg-primary hover:text-primary-foreground transition text-primary">
            <Facebook className="h-3.5 w-3.5" />
          </a>
          <a href="https://g.page/r/CSd3Q5ZmyEyKEBM/review" target="_blank" rel="noreferrer" aria-label="Google Reviews" className="p-2 rounded-full border border-border bg-card hover:bg-primary hover:text-primary-foreground transition text-primary">
            <Globe className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Column 2: Studio Location */}
      <div className="space-y-1.5 flex flex-col items-center text-center">
        <div className="font-serif text-sm font-semibold text-foreground uppercase tracking-wider">San Jose Studio</div>
        <p className="text-muted-foreground text-[11px] leading-relaxed">
          2100 Curtner Ave, Ste 18<br />
          San Jose, CA 95124
        </p>
        <a
          href="https://maps.google.com/?q=2100+Curtner+Ave+Ste+18+San+Jose+CA+95124"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-secondary hover:bg-accent text-secondary-foreground font-medium text-[11px] transition shadow-xs mt-1"
        >
          <Navigation className="h-3 w-3 text-primary" />
          Get Directions
        </a>
      </div>

      {/* Column 3: Contact */}
      <div className="space-y-1.5 flex flex-col items-center text-center">
        <div className="font-serif text-sm font-semibold text-foreground uppercase tracking-wider mb-1">Contact</div>
        <a href="tel:4083511873" className="flex items-center justify-center gap-2 text-muted-foreground hover:text-foreground transition text-[11px]">
          <Phone className="h-3.5 w-3.5 text-primary" />
          Call 408 · 351 · 1873
        </a>
        <a href="sms:+14083511873" className="flex items-center justify-center gap-2 text-muted-foreground hover:text-foreground transition text-[11px]">
          <Mail className="h-3.5 w-3.5 text-primary" />
          Text us (408 · 351 · 1873)
        </a>
        <a href="mailto:kv@rkaglow.com" className="flex items-center justify-center gap-2 text-muted-foreground hover:text-foreground transition text-[11px]">
          <Mail className="h-3.5 w-3.5 text-primary" />
          kv@rkaglow.com
        </a>
        <Link to="/waitlist" className="flex items-center justify-center gap-2 text-muted-foreground hover:text-foreground transition text-[11px] pt-1">
          <UserCheck className="h-3.5 w-3.5 text-primary" />
          Join the waitlist
        </Link>
      </div>

      {/* Column 4: Staff & Provider Access */}
      <div className="space-y-1.5 flex flex-col items-center text-center">
        <div className="font-serif text-sm font-semibold text-foreground uppercase tracking-wider mb-1">Staff &amp; Provider Access</div>
        <Link to="/staff/login" className="flex items-center justify-center gap-1.5 text-muted-foreground hover:text-primary transition text-[11px] font-medium py-0.5">
          <span>🩺 Staff Portal</span>
        </Link>
        <Link to="/admin/login" className="flex items-center justify-center gap-1.5 text-muted-foreground hover:text-primary transition text-[11px] font-medium py-0.5">
          <span>👑 Admin Portal</span>
        </Link>
      </div>
    </div>

    {/* Newsletter Container */}
    <div className="container mx-auto px-6 mt-4 pb-4">
      <div className="rounded-xl border border-border bg-card/80 backdrop-blur p-3 md:p-4 max-w-3xl mx-auto shadow-sm">
        <NewsletterSignup />
      </div>
    </div>

    {/* Footer Bottom Bar */}
    <div className="border-t border-border pt-4 text-center text-[11px] text-muted-foreground flex flex-wrap items-center justify-center gap-2 sm:gap-4 px-4">
      <span>© {new Date().getFullYear()} Radiantilyk Aesthetic</span>
      <span>·</span>
      <Link to="/faq" className="hover:text-foreground">FAQ</Link>
      <span>·</span>
      <Link to="/journal" className="hover:text-foreground">Journal</Link>
      <span>·</span>
      <Link to="/account?tab=profile" className="hover:text-foreground">Refer & earn</Link>
      <span>·</span>
      <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
      <span>·</span>
      <Link to="/terms" className="hover:text-foreground">Terms</Link>
    </div>
  </footer>
);

