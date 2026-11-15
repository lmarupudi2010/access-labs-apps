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
  Gift,
  Gauge,
  MessageCircleQuestion,
  Sparkles,
  Languages,
  ImageOff,
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

const NAV = [
  { to: "/Admin", label: "Dashboard", Icon: LayoutDashboard, end: true },
  { to: "/Admin/Books", label: "Books", Icon: BookOpen },
  { to: "/Admin/Covers", label: "Covers to replace", Icon: ImageOff },
  { to: "/Admin/ReadingLevels", label: "Reading Levels", Icon: Gauge },
  { to: "/Admin/Phonics", label: "Learn to Read", Icon: Sparkles },
  { to: "/Admin/Standards", label: "Standards", Icon: GraduationCap },
  { to: "/Admin/BookQuestions", label: "Story Questions", Icon: MessageCircleQuestion },
  { to: "/Admin/BookImport", label: "Book Import (CSV)", Icon: Upload },
  { to: "/Admin/BookPages", label: "Book Pages", Icon: Layers },
  { to: "/Admin/PdfImport", label: "PDF Import", Icon: FileUp },
  { to: "/Admin/DriveSync", label: "Drive Sync", Icon: Cloud },
  { to: "/Admin/Production", label: "Production Tracker", Icon: ClipboardCheck },
  { to: "/Admin/Intake", label: "Intake Dashboard", Icon: ClipboardList },
  { to: "/Storybooks", label: "Storybook Studio", Icon: Wand2 },
  { to: "/Admin/Apps", label: "Apps", Icon: Smartphone },
  { to: "/Admin/DigitalProducts", label: "Digital Products", Icon: FileText },
  { to: "/Admin/Printables", label: "Printables", Icon: Printer },
  { to: "/Admin/SafetyPrintables", label: "Safety Printables", Icon: ShieldCheck },
  { to: "/Admin/Tpt", label: "TpT Prep (export)", Icon: Download },
  { to: "/Admin/Gifts", label: "Gift queue", Icon: Gift },
  { to: "/Admin/Countries", label: "Countries", Icon: Globe },
  { to: "/Admin/AccessCodes", label: "Access Codes", Icon: KeyRound },
  { to: "/Admin/BlogPosts", label: "Blog Posts", Icon: Newspaper },
  { to: "/Admin/Messages", label: "Messages", Icon: Mail },
  { to: "/Admin/Reviews", label: "Reviews", Icon: Star },
  { to: "/Admin/SearchConsole", label: "Search Console", Icon: LineChart },
  { to: "/Admin/NarrationCoverage", label: "Narration Coverage", Icon: Headphones },
  { to: "/Admin/Memberships", label: "Memberships", Icon: Users },
  { to: "/Admin/Teachers", label: "Teachers", Icon: GraduationCap },
  { to: "/Translate", label: "Translation studio", Icon: Languages },
  { to: "/Admin/Subscribers", label: "Subscribers", Icon: Users },
  { to: "/Admin/Downloads", label: "Top Downloads", Icon: Download },
  { to: "/Admin/Site", label: "Site Settings", Icon: Settings },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen bg-muted/30 flex">
      <aside className="w-64 shrink-0 bg-card border-r border-border flex flex-col sticky top-0 h-screen">
        <div className="p-5 border-b border-border">
          <Link to="/Admin" className="flex items-center gap-2.5">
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