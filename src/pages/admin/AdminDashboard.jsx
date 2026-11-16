import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { BookOpen, BookMarked, Library, Palette, Smartphone, FileText, Newspaper, Mail, Settings, Star, Printer, ChevronRight, Users, Download, Upload } from "lucide-react";
import StatTile from "@/components/admin/StatTile";
import PaymentStatusCard from "@/components/admin/PaymentStatusCard";

const LINKS = [
  { to: "/Admin/Books", label: "Books", Icon: BookOpen },
  { to: "/Admin/BookImport", label: "Import Books (CSV)", Icon: Upload },
  { to: "/Admin/Subscribers", label: "Subscribers", Icon: Users },
  { to: "/Admin/Downloads", label: "Top Downloads", Icon: Download },
  { to: "/Admin/Apps", label: "Apps", Icon: Smartphone },
  { to: "/Admin/DigitalProducts", label: "Digital Products", Icon: FileText },
  { to: "/Admin/Printables", label: "Printables", Icon: Printer },
  { to: "/Admin/BlogPosts", label: "Blog Posts", Icon: Newspaper },
  { to: "/Admin/Messages", label: "Messages", Icon: Mail },
  { to: "/Admin/Reviews", label: "Reviews", Icon: Star },
  { to: "/Admin/Site", label: "Site Settings", Icon: Settings },
];

export default function AdminDashboard() {
  const [counts, setCounts] = useState({ storyBooks: 0, coloringBooks: 0, digitalBooks: 0, booksInUse: 0, apps: 0, digital: 0, printables: 0, posts: 0, unread: 0, pendingReviews: 0, subscribers: 0, downloads: 0 });

  useEffect(() => {
    (async () => {
      // The library figures come from server counts, so the dashboard never has
      // to load every book record to total them up.
      const [storyBooks, coloringBooks, booksInUse, apps, digital, printables, posts, messages, pendingReviews, subscribers] = await Promise.all([
        base44.entities.Book.count({ isPublished: true, category: { $nin: ["Coloring Book", "Book Collection"] } }).catch(() => 0),
        base44.entities.Book.count({ isPublished: true, category: "Coloring Book" }).catch(() => 0),
        base44.entities.Book.count({ isPublished: true }).catch(() => 0),
        base44.entities.App.list().catch(() => []),
        base44.entities.DigitalProduct.list().catch(() => []),
        base44.entities.Printable.list().catch(() => []),
        base44.entities.BlogPost.list().catch(() => []),
        base44.entities.ContactMessage.filter({ isRead: false }).catch(() => []),
        base44.entities.Review.filter({ status: "pending" }).catch(() => []),
        base44.entities.NewsletterSubscriber.list().catch(() => []),
      ]);
      // A digital book is a published digital edition — an eBook or a book
      // collection — never a printable sheet or pack.
      const isDigitalBook = (p) =>
        p.isPublished !== false && ["eBook", "Book Collection"].includes(p.category);
      setCounts({
        storyBooks,
        coloringBooks,
        booksInUse,
        digitalBooks: digital.filter(isDigitalBook).length,
        apps: apps.length,
        digital: digital.length,
        printables: printables.length,
        posts: posts.length,
        unread: messages.length,
        pendingReviews: pendingReviews.length,
        subscribers: subscribers.length,
        downloads: printables.reduce((sum, p) => sum + Number(p.download_count || 0), 0),
      });
    })();
  }, []);

  const tiles = [
    { to: "/Admin/Books", label: "Story Books", value: counts.storyBooks, Icon: BookOpen },
    { to: "/Admin/Books", label: "Coloring Books", value: counts.coloringBooks, Icon: Palette },
    { to: "/Admin/DigitalProducts", label: "Digital Books", value: counts.digitalBooks, Icon: BookMarked },
    { to: "/Admin/Books", label: "Books In Use", value: counts.booksInUse, Icon: Library },
    { to: "/Admin/Apps", label: "Apps", value: counts.apps, Icon: Smartphone },
    { to: "/Admin/DigitalProducts", label: "Digital Products", value: counts.digital, Icon: FileText },
    { to: "/Admin/BlogPosts", label: "Blog Posts", value: counts.posts, Icon: Newspaper },
    { to: "/Admin/Printables", label: "Printables", value: counts.printables, Icon: Printer },
    { to: "/Admin/Subscribers", label: "Subscribers", value: counts.subscribers, Icon: Users },
    { to: "/Admin/Downloads", label: "Printable Downloads", value: counts.downloads, Icon: Download },
    { to: "/Admin/Messages", label: "Unread Messages", value: counts.unread, Icon: Mail, accent: true },
    { to: "/Admin/Reviews", label: "Pending Reviews", value: counts.pendingReviews, Icon: Star, accent: true },
  ];

  return (
    <div className="p-8">
      <h1 className="text-2xl font-extrabold text-foreground mb-1">Dashboard</h1>
      <p className="text-muted-foreground mb-8">Manage your site content.</p>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 max-w-4xl">
        {tiles.map((t) => (
          <StatTile key={t.to} {...t} />
        ))}
      </div>

      <h2 className="text-lg font-bold text-foreground mt-12 mb-4">System Status</h2>
      <div className="max-w-4xl mb-8">
        <PaymentStatusCard />
      </div>

      <h2 className="text-lg font-bold text-foreground mb-4">Quick Links</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl">
        {LINKS.map((l) => (
          <Link
            key={l.to}
            to={l.to}
            className="flex items-center gap-3 rounded-xl bg-card border border-border p-4 hover:border-primary transition-colors"
          >
            <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <l.Icon className="w-5 h-5" />
            </span>
            <span className="font-semibold text-foreground">{l.label}</span>
            <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
          </Link>
        ))}
      </div>
    </div>
  );
}