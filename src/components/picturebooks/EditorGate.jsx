import React from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";

// Shown instead of the publishing screens when the signed-in account is not an
// admin and is not on the EditorAccess list.
export default function EditorGate({ signedIn }) {
  return (
    <div className="p-6 md:p-10">
      <div className="mx-auto max-w-xl rounded-3xl border border-border bg-card p-8 text-center soft-shadow">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-foreground">Editors only</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {signedIn
            ? "This account is not on the picture-book editor list. Ask an admin to add your email, then try again."
            : "Sign in with an editor account to publish picture books."}
        </p>
        <Link
          to="/editor-login"
          className="mt-5 inline-flex items-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Editor sign in
        </Link>
      </div>
    </div>
  );
}