import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Check, Trash2, RotateCcw, Loader2, Star, BookOpen, Smartphone, FileText, Pencil, ShieldCheck } from "lucide-react";
import { format } from "date-fns";
import { hasText } from "@/lib/homeUtils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StarInput } from "@/components/reviews/StarRating";

const TARGET_ICON = {
  Book: BookOpen,
  App: Smartphone,
  Printable: FileText,
  SafetyPrintable: ShieldCheck,
};

export default function AdminReviews() {
  const { toast } = useToast();
  const [reviews, setReviews] = useState([]);
  const [names, setNames] = useState({});
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("pending");
  const [editing, setEditing] = useState(null);
  const [editRating, setEditRating] = useState(0);
  const [editName, setEditName] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [editTip, setEditTip] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [revs, books, apps, printables, safety] = await Promise.all([
        base44.entities.Review.list("-created_date", 500).catch(() => []),
        base44.entities.Book.list().catch(() => []),
        base44.entities.App.list().catch(() => []),
        base44.entities.Printable.list().catch(() => []),
        base44.entities.SafetyPrintable.list().catch(() => []),
      ]);
      const map = {};
      (books || []).forEach((b) => { map[b.id] = b.title; });
      (apps || []).forEach((a) => { map[a.id] = a.name; });
      (printables || []).forEach((p) => { map[p.id] = p.title; });
      (safety || []).forEach((s) => { map[s.id] = s.title; });
      setNames(map);
      setReviews(revs || []);
    } catch {
      setReviews([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const pending = reviews.filter((r) => !r.isApproved);
  const approved = reviews.filter((r) => r.isApproved);
  const list = tab === "pending" ? pending : approved;

  const approve = async (r) => {
    try {
      await base44.entities.Review.update(r.id, { isApproved: true });
      toast({ title: "Review approved" });
      setReviews((p) => p.map((x) => (x.id === r.id ? { ...x, isApproved: true } : x)));
    } catch (e) {
      toast({ title: "Failed to approve", description: e.message, variant: "destructive" });
    }
  };

  const reject = async (r) => {
    try {
      await base44.entities.Review.delete(r.id);
      toast({ title: "Review rejected" });
      setReviews((p) => p.filter((x) => x.id !== r.id));
    } catch (e) {
      toast({ title: "Failed to reject", description: e.message, variant: "destructive" });
    }
  };

  const unapprove = async (r) => {
    try {
      await base44.entities.Review.update(r.id, { isApproved: false });
      toast({ title: "Moved back to pending" });
      setReviews((p) => p.map((x) => (x.id === r.id ? { ...x, isApproved: false } : x)));
    } catch (e) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    }
  };

  const openEdit = (r) => {
    setEditing(r);
    setEditRating(r.rating || 0);
    setEditName(r.reviewerName || "");
    setEditTitle(r.title || "");
    setEditBody(r.body || "");
    setEditTip(r.readingTip || "");
  };

  const closeEdit = () => setEditing(null);

  const saveEdit = async () => {
    if (!editing) return;
    if (!editName.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    if (!editRating) {
      toast({ title: "Rating is required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const updates = {
        rating: editRating,
        reviewerName: editName.trim(),
        title: editTitle.trim(),
        body: editBody.trim(),
        readingTip: editTip.trim(),
      };
      await base44.entities.Review.update(editing.id, updates);
      toast({ title: "Review updated" });
      setReviews((p) => p.map((x) => (x.id === editing.id ? { ...x, ...updates } : x)));
      setEditing(null);
    } catch (e) {
      toast({ title: "Failed to update", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const tabBtn = (active) =>
    `px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
      active ? "bg-primary text-primary-foreground" : "bg-card border border-border text-foreground/70 hover:bg-muted"
    }`;

  return (
    <div className="p-8">
      <h1 className="text-2xl font-extrabold text-foreground mb-1">Reviews</h1>
      <p className="text-muted-foreground mb-6">Approve or reject reviews before they appear on product pages.</p>

      <div className="flex gap-2 mb-5">
        <button onClick={() => setTab("pending")} className={tabBtn(tab === "pending")}>
          Pending ({pending.length})
        </button>
        <button onClick={() => setTab("approved")} className={tabBtn(tab === "approved")}>
          Approved ({approved.length})
        </button>
      </div>

      <div className="rounded-2xl bg-card border border-border soft-shadow overflow-hidden">
        {loading ? (
          <div className="p-10 text-center">
            <Loader2 className="w-5 h-5 animate-spin inline text-muted-foreground" />
          </div>
        ) : list.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">
            {tab === "pending" ? "No reviews awaiting approval." : "No approved reviews yet."}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {list.map((r) => {
              const TargetIcon = TARGET_ICON[r.targetType] || Star;
              return (
                <div key={r.id} className="p-4 hover:bg-muted/30">
                  <div className="flex items-start gap-3">
                    <span className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                      {(r.reviewerName || "A").charAt(0).toUpperCase()}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-foreground text-sm">{r.reviewerName}</span>
                        <span className="inline-flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${i <= (r.rating || 0) ? "fill-accent text-accent" : "text-muted-foreground/30"}`}
                            />
                          ))}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <TargetIcon className="w-3.5 h-3.5" /> {names[r.targetId] || r.targetType}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {r.created_date ? format(new Date(r.created_date), "MMM d, yyyy") : ""}
                        </span>
                      </div>
                      {hasText(r.title) && <div className="font-semibold text-foreground mt-1">{r.title}</div>}
                      {hasText(r.body) && (
                        <p className="text-sm text-muted-foreground mt-0.5 whitespace-pre-wrap">{r.body}</p>
                      )}
                      {hasText(r.readingTip) && (
                        <p className="text-sm text-foreground/80 mt-1 whitespace-pre-wrap">
                          <span className="font-semibold">Reading tip:</span> {r.readingTip}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {tab === "pending" ? (
                        <>
                          <button
                            onClick={() => openEdit(r)}
                            className="p-2 rounded-lg hover:bg-muted text-foreground/70"
                            aria-label="Edit"
                            title="Edit before approving"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => approve(r)}
                            className="p-2 rounded-lg hover:bg-muted text-primary"
                            aria-label="Approve"
                            title="Approve"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => reject(r)}
                            className="p-2 rounded-lg hover:bg-muted text-foreground/70 hover:text-destructive"
                            aria-label="Reject"
                            title="Reject"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => unapprove(r)}
                            className="p-2 rounded-lg hover:bg-muted text-foreground/70"
                            aria-label="Move to pending"
                            title="Move to pending"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => reject(r)}
                            className="p-2 rounded-lg hover:bg-muted text-foreground/70 hover:text-destructive"
                            aria-label="Delete"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && closeEdit()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit review</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground">
                For: <span className="font-semibold text-foreground">{names[editing.targetId] || editing.targetType}</span>
              </div>
              <div>
                <Label className="text-sm font-medium">Rating</Label>
                <div className="mt-1.5">
                  <StarInput value={editRating} onChange={setEditRating} />
                </div>
              </div>
              <div>
                <Label htmlFor="ed-name" className="text-sm font-medium">Name</Label>
                <Input id="ed-name" value={editName} onChange={(e) => setEditName(e.target.value)} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="ed-title" className="text-sm font-medium">Title</Label>
                <Input id="ed-title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="ed-body" className="text-sm font-medium">Review</Label>
                <Textarea id="ed-body" value={editBody} onChange={(e) => setEditBody(e.target.value)} rows={4} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="ed-tip" className="text-sm font-medium">Reading tip</Label>
                <Textarea id="ed-tip" value={editTip} onChange={(e) => setEditTip(e.target.value)} rows={3} className="mt-1.5" />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <button
              type="button"
              onClick={closeEdit}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-card border border-border text-foreground/70 hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveEdit}
              disabled={saving}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}