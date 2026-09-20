import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function ConsentSection({ consent, onSave }) {
  const [newsletter, setNewsletter] = useState(!!consent?.newsletterOptIn);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const save = async () => {
    setSaving(true);
    try {
      await onSave({ newsletterOptIn: newsletter });
      toast({ title: "Consent updated" });
    } catch {
      toast({ title: "Could not update consent", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-medium text-foreground">Newsletter & marketing</p>
          <p className="text-xs text-muted-foreground">Receive occasional emails about new books and features.</p>
        </div>
        <Switch checked={newsletter} onCheckedChange={setNewsletter} />
      </div>
      <div className="text-xs text-muted-foreground space-y-1 pt-3 border-t border-border">
        <p>Terms accepted: {consent?.termsAcceptedAt ? new Date(consent.termsAcceptedAt).toLocaleString() : "—"}</p>
        <p>Privacy accepted: {consent?.privacyAcceptedAt ? new Date(consent.privacyAcceptedAt).toLocaleString() : "—"}</p>
      </div>
      <Button onClick={save} disabled={saving}>
        {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        Save consent
      </Button>
    </div>
  );
}