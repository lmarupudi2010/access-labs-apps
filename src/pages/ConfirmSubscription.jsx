import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, AlertTriangle, BookOpen, Download } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { applySeo } from "@/lib/seo";

// The landing page for the double opt-in link. It confirms the subscriber and
// hands over the free starter for their band.
export default function ConfirmSubscription() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const { setting, loading: settingLoading } = useSiteSetting();
  const [state, setState] = useState({ status: token ? "checking" : "invalid" });

  useEffect(() => {
    applySeo({
      title: "Confirm your email",
      description: "Confirm your email address to start your free starter and welcome series.",
      path: "/confirm-subscription",
    });
  }, []);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    base44.functions
      .invoke("confirmNewsletter", { token })
      .then((res) => {
        if (cancelled) return;
        const data = res.data || {};
        setState(data.ok ? { status: "confirmed", data } : { status: "invalid" });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "invalid" });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (settingLoading) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-2xl py-14">
        <div className="rounded-3xl border border-border bg-card p-6 soft-shadow sm:p-8">
          {state.status === "checking" && (
            <p className="flex items-center gap-2 font-semibold text-foreground">
              <Loader2 className="h-5 w-5 animate-spin text-primary" /> Confirming your email…
            </p>
          )}

          {state.status === "invalid" && (
            <>
              <p className="flex items-center gap-2 font-bold text-foreground">
                <AlertTriangle className="h-5 w-5 text-accent" /> That link has expired
              </p>
              <p className="mt-2 text-muted-foreground">
                The confirmation link is no longer valid. Enter your email again on any starter form and
                we will send a fresh one.
              </p>
              <Link
                to="/"
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Back to the home page
              </Link>
            </>
          )}

          {state.status === "confirmed" && (
            <>
              <p className="flex items-center gap-2 font-bold text-foreground">
                <CheckCircle2 className="h-5 w-5 text-primary" /> You&rsquo;re confirmed
              </p>
              <p className="mt-2 text-muted-foreground">
                {state.data.alreadyConfirmed
                  ? "This address was already confirmed — your welcome series is running."
                  : "That&rsquo;s your place saved. Your welcome series starts now: the starter, then how read-alongs work, the best books for your age band, and how to read every story."}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {state.data.starter?.readAlong && (
                  <Link
                    to={state.data.starter.readAlong.path}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    <BookOpen className="h-4 w-4" /> Open {state.data.starter.readAlong.title}
                  </Link>
                )}
                {state.data.starter?.printable?.url && (
                  <a
                    href={state.data.starter.printable.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-coral px-5 py-3 font-semibold text-coral-foreground hover:bg-coral/90"
                  >
                    <Download className="h-4 w-4" /> Download the printable pack
                  </a>
                )}
                {/* Ages 9–12 get the free first-pages preview instead of a free
                    read-along; it is never called a free read-along. */}
                {state.data.starter?.preview && (
                  <Link
                    to={state.data.starter.preview.path}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    <BookOpen className="h-4 w-4" /> Read the first pages free
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </PageShell>
  );
}