import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Mail, MailOpen, Trash2, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function AdminMessages() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewing, setViewing] = useState(null);

  const fetchRows = () => {
    setLoading(true);
    base44.entities.ContactMessage
      .list("-created_date", 500)
      .then((r) => setRows(r || []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchRows();
  }, []);

  const openMessage = async (msg) => {
    setViewing(msg);
    if (!msg.isRead) {
      try {
        await base44.entities.ContactMessage.update(msg.id, { isRead: true });
        setRows((p) => p.map((m) => (m.id === msg.id ? { ...m, isRead: true } : m)));
      } catch {}
    }
  };

  const remove = async (msg) => {
    try {
      await base44.entities.ContactMessage.delete(msg.id);
      toast({ title: "Message deleted" });
      if (viewing?.id === msg.id) setViewing(null);
      fetchRows();
    } catch (e) {
      toast({ title: "Delete failed", description: e.message, variant: "destructive" });
    }
  };

  return (
    <div className="p-8">
      <h1 className="text-2xl font-extrabold text-foreground mb-6">Messages</h1>
      <div className="rounded-2xl bg-card border border-border soft-shadow overflow-hidden">
        {loading ? (
          <div className="p-10 text-center">
            <Loader2 className="w-5 h-5 animate-spin inline text-muted-foreground" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-muted-foreground">No messages yet.</div>
        ) : (
          <div className="divide-y divide-border">
            {rows.map((m) => (
              <div key={m.id} className="flex items-center gap-4 p-4 hover:bg-muted/30">
                <button onClick={() => openMessage(m)} className="shrink-0" aria-label="Open message">
                  {m.isRead ? (
                    <MailOpen className="w-5 h-5 text-muted-foreground" />
                  ) : (
                    <Mail className="w-5 h-5 text-primary" />
                  )}
                </button>
                <button onClick={() => openMessage(m)} className="flex-1 min-w-0 text-left">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm ${m.isRead ? "font-medium text-foreground" : "font-bold text-foreground"}`}>
                      {m.name}
                    </span>
                    {!m.isRead && (
                      <span className="px-2 py-0.5 rounded-full bg-accent text-accent-foreground text-[10px] font-bold uppercase">
                        Unread
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground truncate">
                    {m.subject ? `${m.subject} — ` : ""}
                    {m.message}
                  </div>
                </button>
                <div className="hidden sm:block text-xs text-muted-foreground whitespace-nowrap">
                  {m.created_date ? new Date(m.created_date).toLocaleDateString() : ""}
                </div>
                <button
                  onClick={() => remove(m)}
                  className="p-2 rounded-lg hover:bg-muted text-foreground/70 hover:text-destructive"
                  aria-label="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!viewing} onOpenChange={(o) => { if (!o) setViewing(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{viewing?.subject || "(No subject)"}</DialogTitle>
            <DialogDescription>
              From {viewing?.name} &lt;{viewing?.email}&gt;
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-foreground/80 whitespace-pre-wrap">{viewing?.message}</p>
          <div className="flex justify-between items-center pt-2">
            <span className="text-xs text-muted-foreground">
              {viewing?.created_date ? new Date(viewing.created_date).toLocaleString() : ""}
            </span>
            <Button variant="destructive" onClick={() => viewing && remove(viewing)}>
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}