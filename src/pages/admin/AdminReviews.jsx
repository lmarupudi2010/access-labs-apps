import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Check, Trash2, RotateCcw, Loader2, Star, BookOpen, Smartphone, FileText, Pencil, ShieldCheck, BadgeCheck, Flag, X, EyeOff } from "lucide-react";
import { format } from "date-fns";
import { hasText } from "@/lib/homeUtils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StarInput } from "@/components/reviews/StarRating";
import ReviewsSheetExport from "@/components/admin/ReviewsSheetExport";
import PrintableFeedbackAdmin from "@/components/admin/PrintableFeedbackAdmin";

const TARGET_ICON = {
  Book: BookOpen,
  App: Smartphone,
  Printable: FileText,
  SafetyPrintable: ShieldCheck,
};

export default function AdminReviews() {
  const { toast } = useToast();
  const [reviews, setReviews] = useState([]);
  const [reports, setReports] = useState([]);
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
  const [deletingReview, setDeletingReview] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [revs, books, apps, printables, safety, reportRows] = await Promise.all([
        base44.entities.Review.list("-created_date", 500).catch(() => []),
        base44.entities.Book.list().catch(() => []),
        base44.entities.App.list().catch(() => []),
        base44.entities.Printable.list().catch(() => []),
        base44.entities.SafetyPrintable.list().catch(() => []),
        base44.entities.ReviewReport.list("-created_date", 200).catch(() => []),
      ]);
      const map = {};
      (books || []).forEach((b) => { map[b.id] = b.title; });
      (apps || []).forEach((a) => { map[a.id] = a.name; });
      (printables || []).forEach((p) => { map[p.id] = p.title; });
      (safety || []).forEach((s) => { map[s.id] = s.title; });
      setNames(map);
      setReviews(revs || []);
      setReports(reportRows || []);
    } catch {
      setReviews([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // status is the source of truth; isApproved is the legacy mirror written alongside it.
  const statusOf = (r) => r.status || (r.isApproved ? "approved" : "pending");
  const pending = reviews.filter((r) => statusOf(r) === "pending");
  const approved = reviews.filter((r) => statusOf(r) === "approved");
  const hidden = reviews.filter((r) => statusOf(r) === "hidden");
  const list = tab === "pending" ? pending : tab === "approved" ? approved : hidden;
  const reviewById = {};
  const reportCount = {};
  reviews.forEach((r) => {
    reviewById[r.id] = r;
  });
  reports.forEach((rep) => {
    reportCount[rep.review_id] = (reportCount[rep.review_id] || 0) + 1;
  });

  const dismissReport = async (rep) => {
    try {
      await base44.entities.ReviewReport.delete(rep.id);
      setReports((p) => p.filter((x) => x.id !== rep.id));
    } catch (e) {
      toast({ title: "Failed to dismiss", description: e.message, variant: "destructive" });
    }
  };

  // Deleting a reported review clears the reports that pointed at it too.
  const deleteReportedReview = async () => {
    if (!deletingReview) return;
    setDeletingBusy(true);
    try {
      const linked = reports.filter((x) => x.review_id === deletingReview.id);
      for (const rep of linked) {
        await base44.entities.ReviewReport.delete(rep.id);
      }
      await base44.entities.Review.delete(deletingReview.id);
      setReviews((p) => p.filter((x) => x.id !== deletingReview.id));
      setReports((p) => p.filter((x) => x.review_id !== deletingReview.id));
      toast({ title: "Review deleted" });
      setDeletingReview(null);
    } catch (e) {
      toast({ title: "Failed to delete", description: e.message, variant: "destructive" });
    } finally {
      setDeletingBusy(false);
    }
  };

  const setStatus = async (r, status, message) => {
    try {
      await base44.entities.Review.update(r.id, {
        status,
        isApproved: status === "approved",
      });
      toast({ title: message });
      setReviews((p) =>
        p.map((x) => (x.id === r.id ? { ...x, status, isApproved: status === "approved" } : x))
      );
    } catch (e) {
      toast({ title: "Failed to update", description: e.message, variant: "destructive" });
    }
  };

  const approve = (r) => setStatus(r, "approved", "Review approved");
  const hide = (r) => setStatus(r, "hidden", "Review hidden");
  const unapprove = (r) => setStatus(r, "pending", "Moved back to pending");
  const restore = (r) => setStatus(r, "pending", "Moved back to pending");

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
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground mb-1">Reviews</h1>
          <p className="text-muted-foreground">
            Approve a review to show it on its book or product page, or hide it to take it off the site
            without deleting it.
          </p>
        </div>
        <ReviewsSheetExport />
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        <button onClick={() => setTab("pending")} className={tabBtn(tab === "pending")}>
          Pending ({pending.length})
        </button>
        <button onClick={() => setTab("approved")} className={tabBtn(tab === "approved")}>
          Approved ({approved.length})
        </button>
        <button onClick={() => setTab("hidden")} className={tabBtn(tab === "hidden")}>
          Hidden ({hidden.length})
        </button>
        <button onClick={() => setTab("reports")} className={tabBtn(tab === "reports")}>
          Reported ({reports.length})
        </button>
      </div>

      <div className="rounded-2xl bg-card border border-border soft-shadow overflow-hidden">
        {loading ? (
          <div className="p-10 text-center">
            <Loader2 className="w-5 h-5 animate-spin inline text-muted-foreground" />
          </div>
        ) : tab === "reports" ? (
          reports.length === 0 ? (
            <div className="p-10 text-center text-muted-foreground">No reported reviews.</div>
          ) : (
            <div className="divide-y divide-border">
              {reports.map((rep) => {
                const reported = reviewById[rep.review_id];
                return (
                  <div key={rep.id} className="p-4 hover:bg-muted/30">
                    <div className="flex items-start gap-3">
                      <span className="w-9 h-9 rounded-full bg-destructive/10 text-destructive flex items-center justify-center shrink-0">
                        <Flag className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
                          <span className="font-bold text-foreground text-sm">Reported review</span>
                          <span>{names[rep.target_id] || rep.target_type || ""}</span>
                          <span>· by {rep.reviewer_name || "unknown"}</span>
                          {rep.created_date && <span>{format(new Date(rep.created_date), "MMM d, yyyy")}</span>}
                          {hasText(rep.reported_by_email) && <span>· reported by {rep.reported_by_email}</span>}
                        </div>
                        {hasText(rep.reason) && (
                          <p className="text-sm text-foreground mt-1 whitespace-pre-wrap">
                            <span className="font-semibold">Reason:</span> {rep.reason}
                          </p>
                        )}
                        {reported ? (
                          <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">
                            {hasText(reported.title) ? `${reported.title} — ` : ""}
                            {hasText(reported.body) ? reported.body : "No review text."}
                          </p>
                        ) : (
                          <p className="text-sm text-muted-foreground mt-1">This review is no longer on the site.</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {reported && (
                          <button
                            onClick={() => setDeletingReview(reported)}
                            className="p-2 rounded-lg hover:bg-muted text-destructive"
                            aria-label="Delete review"
                            title="Delete this review"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => dismissReport(rep)}
                          className="p-2 rounded-lg hover:bg-muted text-foreground/70"
                          aria-label="Dismiss report"
                          title="Dismiss the report and keep the review"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : list.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">
            {tab === "pending"
              ? "No reviews awaiting approval."
              : tab === "approved"
                ? "No approved reviews yet."
                : "No hidden reviews."}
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
                        {reportCount[r.id] > 0 && (
                          <button
                            onClick={() => setTab("reports")}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-destructive/10 text-destructive text-xs font-bold"
                            title="See the reports for this review"
                          >
                            <Flag className="w-3.5 h-3.5" /> Reported ({reportCount[r.id]})
                          </button>
                        )}
                        {r.verified_purchase ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                            <BadgeCheck className="w-3.5 h-3.5" /> Verified purchase
                          </span>
                        ) : r.is_verified ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                            <BadgeCheck className="w-3.5 h-3.5" /> Verified reader
                          </span>
                        ) : !r.user_id ? (
                          <span className="text-xs italic text-muted-foreground">
                            No account &mdash; hidden on the site
                          </span>
                        ) : null}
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
                      {tab === "pending" && (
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
                            title="Approve and show on the site"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => hide(r)}
                            className="p-2 rounded-lg hover:bg-muted text-foreground/70 hover:text-destructive"
                            aria-label="Hide"
                            title="Hide — keeps the review, removes it from the site"
                          >
                            <EyeOff className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      {tab === "approved" && (
                        <>
                          <button
                            onClick={() => unapprove(r)}
                            className="p-2 rounded-lg hover:bg-muted text-foreground/70"
                            aria-label="Move to pending"
                            title="Move back to pending"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => hide(r)}
                            className="p-2 rounded-lg hover:bg-muted text-foreground/70 hover:text-destructive"
                            aria-label="Hide"
                            title="Hide — keeps the review, removes it from the site"
                          >
                            <EyeOff className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      {tab === "hidden" && (
                        <button
                          onClick={() => restore(r)}
                          className="p-2 rounded-lg hover:bg-muted text-primary"
                          aria-label="Restore"
                          title="Move back to pending"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* The no-account notes parents leave under a printable, shown on that
          sheet's page once approved here. */}
      <PrintableFeedbackAdmin />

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

      <Dialog open={!!deletingReview} onOpenChange={(o) => !o && setDeletingReview(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete this review?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {deletingReview?.title || deletingReview?.body || "This review"} by{" "}
            {deletingReview?.reviewerName || "a reader"} will be removed from{" "}
            {names[deletingReview?.targetId] || deletingReview?.targetType}, along with{" "}
            {reportCount[deletingReview?.id] === 1 ? "its report" : "its reports"}. This cannot be
            undone.
          </p>
          <DialogFooter className="gap-2">
            <button
              type="button"
              onClick={() => setDeletingReview(null)}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-card border border-border text-foreground/70 hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={deleteReportedReview}
              disabled={deletingBusy}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-60"
            >
              {deletingBusy ? "Deleting..." : "Delete review"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}