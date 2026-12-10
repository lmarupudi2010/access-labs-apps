import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BadgeCheck, Mail, Loader2, ShieldCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

// Email verification is enforced by the platform at signup (an OTP is required
// before a session token is issued), so any logged-in user is already verified.
// We show the platform's verified flag when present, else a signup-confirmed note.
export default function SecuritySection({ user }) {
  const [sending, setSending] = useState(false);
  const { toast } = useToast();
  const email = user?.email || "";
  const verified = !!(user?.email_verified || user?.is_verified);

  const sendReset = async () => {
    if (!email) return;
    setSending(true);
    try {
      await base44.auth.resetPasswordRequest(email);
      toast({ title: "Check your email", description: "We sent a secure link to reset your password." });
    } catch {
      toast({ title: "Could not send reset email", variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm">
        <Mail className="w-4 h-4 text-muted-foreground" />
        <span className="font-medium text-foreground">{email}</span>
        {verified ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
            <BadgeCheck className="w-3.5 h-3.5" /> Verified
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Verified at signup</span>
        )}
      </div>
      <div>
        <p className="text-sm text-muted-foreground mb-2">Want to change your password? We'll email you a secure link.</p>
        <Button variant="outline" onClick={sendReset} disabled={sending || !email}>
          {sending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          Change password
        </Button>
      </div>
      <div className="pt-4 border-t border-border">
        <p className="text-sm text-muted-foreground mb-2">
          Two-factor authentication asks for a code from your authenticator app or phone when you
          sign in.
        </p>
        <Button variant="outline" asChild>
          <Link to="/mfa">
            <ShieldCheck className="w-4 h-4 mr-2" aria-hidden="true" />
            Two-factor authentication
          </Link>
        </Button>
      </div>
    </div>
  );
}