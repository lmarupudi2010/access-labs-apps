import { useEffect } from "react";
import { useAuth } from "@/lib/AuthContext";
import { redeemPendingAccessCode } from "@/lib/pendingAccessCode";

// A new member who entered a code before signing up has it applied on their
// first signed-in page, so nobody ever types it twice. The reader route applies
// its own code (and then re-checks the book), so it is left alone here.
export default function PendingAccessCodeSync() {
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (window.location.pathname.startsWith("/read-along/")) return;
    redeemPendingAccessCode();
  }, [isAuthenticated, user?.id]);

  return null;
}