import React from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Smartphone,
  FileText,
  Printer,
  Newspaper,
  Settings,
  Mail,
  Star,
  ExternalLink,
  ShieldCheck,
  Globe,
  LogOut,
  Layers,
  FileUp,
  FileDown,
  FolderUp,
  Cloud,
  ClipboardCheck,
  ClipboardList,
  Wand2,
  Users,
  Download,
  Upload,
  KeyRound,
  LineChart,
  Headphones,
  GraduationCap,
  School,
  Gift,
  Gauge,
  MessageCircleQuestion,
  Sparkles,
  Languages,
  ImageOff,
  Quote,
  ListChecks,
  QrCode,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

const NAV = [
  { to: "/admin", label: "Dashboard", Icon: LayoutDashboard, end: true },
  { to: "/admin/books", label: "Books", Icon: BookOpen },
  { to: "/admin/covers", label: "Covers to replace", Icon: ImageOff },
  { to: "/admin/readinglevels", label: "Reading Levels", Icon: Gauge },
  { to: "/admin/phonics", label: "Learn to Read", Icon: Sparkles },
  { to: "/admin/standards", label: "Standards", Icon: GraduationCap },
  { to: "/admin/bookquestions", label: "Let's Talk Quizzes", Icon: MessageCircleQuestion },
  { to: "/admin/bookimport", label: "Book Import (CSV)", Icon: Upload },
  { to: "/admin/bookpages", label: "Book Pages", Icon: Layers },
  { to: "/admin/pdfimport", label: "PDF Import", Icon: FileUp },
  { to: "/admin/compress-pdf", label: "Compress a PDF", Icon: FileDown },
  { to: "/admin/massintake", label: "Mass Intake", Icon: FolderUp },
  { to: "/admin/drivesync", label: "Drive Sync", Icon: Cloud },
  { to: "/admin/production", label: "Production Tracker", Icon: ClipboardCheck },
  { to: "/admin/intake", label: "Intake Dashboard", Icon: ClipboardList },
  { to: "/storybooks", label: "Storybook Studio", Icon: Wand2 },
  { to: "/admin/apps", label: "Apps", Icon: Smartphone },
  { to: "/admin/digitalproducts", label: "Digital Products", Icon: FileText },
  { to: "/admin/printables", label: "Printables", Icon: Printer },
  { to: "/admin/safetyprintables", label: "Safety Printables", Icon: ShieldCheck },
  { to: "/admin/tpt", label: "TpT Prep (export)", Icon: Download },
  { to: "/admin/gifts", label: "Gift queue", Icon: Gift },
  { to: "/admin/countries", label: "Countries", Icon: Globe },
  { to: "/admin/accesscodes", label: "Access Codes", Icon: KeyRound },
  { to: "/admin/blogposts", label: "Blog Posts", Icon: Newspaper },
  { to: "/admin/messages", label: "Messages", Icon: Mail },
  { to: "/admin/reviews", label: "Reviews", Icon: Star },
  { to: "/admin/testimonials", label: "Testimonials", Icon: Quote },
  { to: "/admin/searchconsole", label: "Search Console", Icon: LineChart },
  { to: "/admin/narrationcoverage", label: "Narration Coverage", Icon: Headphones },
  { to: "/admin/catalog-health", label: "Catalog Health", Icon: ListChecks },
  { to: "/admin/coloring-qr", label: "Coloring QR scans", Icon: QrCode },
  { to: "/admin/coloring-qr-trends", label: "QR scan trends", Icon: TrendingUp },
  { to: "/admin/picture-books", label: "Picture Book Publishing", Icon: BookOpen },
  { to: "/admin/memberships", label: "Memberships", Icon: Users },
  { to: "/admin/teachers", label: "Teachers", Icon: GraduationCap },
  { to: "/admin/schoolenquiries", label: "School Quotes", Icon: School },
  { to: "/translate", label: "Translation studio", Icon: Languages },
  { to: "/admin/subscribers", label: "Subscribers", Icon: Users },
  { to: "/admin/downloads", label: "Top Downloads", Icon: Download },
  { to: "/admin/site", label: "Site Settings", Icon: Settings },
  { to: "/admin/reports/content-gap", label: "Gap reports", Icon: FileText },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  if (user && user.role !== "admin") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <p className="text-foreground font-semibold">This page is for the site admin.</p>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-muted/30 flex">
      <aside className="w-64 shrink-0 bg-card border-r border-border flex flex-col sticky top-0 h-screen">
        <div className="p-5 border-b border-border">
          <Link to="/admin" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <div className="font-extrabold text-foreground leading-tight">Access Labs</div>
              <div className="text-xs text-muted-foreground">Admin Panel</div>
            </div>
          </Link>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV.map(({ to, label, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground/70 hover:bg-muted hover:text-foreground"
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-border space-y-1">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-foreground/70 hover:bg-muted hover:text-foreground"
          >
            <ExternalLink className="w-4 h-4" /> View Site
          </a>
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-muted-foreground truncate">
            <span className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
              {(user?.full_name || user?.email || "A").charAt(0).toUpperCase()}
            </span>
            <span className="truncate">{user?.email || "Signed in"}</span>
          </div>
          <button
            onClick={() => logout(false)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-foreground/70 hover:bg-muted hover:text-foreground"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>
      <main className="flex-1 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}