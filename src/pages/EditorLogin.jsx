import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, LogIn, Mail, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import AuthLayout from "@/components/AuthLayout";
import GoogleIcon from "@/components/GoogleIcon";
import MfaFlow from "@/components/MfaFlow";
import { MfaScreen } from "@/components/MfaParts";
import { loginWithMfa } from "@/lib/authMfa";
import { signInWithProvider } from "@/lib/authMfaFlow";
import { useAuth } from "@/lib/AuthContext";
import { applySeo } from "@/lib/seo";

const RETURN_TO = "/admin/picture-books";

// The editors' own door. It uses the app's Base44 sign-in (with the second step
// when the account requires it) and lands straight in the publishing screens.
// Readers never need an account: the picture books are open to everyone.
export default function EditorLogin() {
  useEffect(() => {
    applySeo({ title: "Editor sign in | Access Labs Apps", description: "Editor sign in for picture book publishing.", path: "/editor-login" });
  }, []);
  const { isAuthenticated, user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState(null);

  useEffect(() => {
    applySeo({
      title: "Editor sign in",
      description: "Sign in to publish picture books.",
      path: "/editor-login",
    });
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await loginWithMfa(email, password);
      if (result?.mfa_required) {
        setChallenge(result);
        return;
      }
      window.location.href = RETURN_TO;
    } catch (err) {
      setError(err.message || "That email and password did not sign in.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    try {
      await signInWithProvider("google", RETURN_TO);
    } catch (err) {
      setError(err.message || "Google sign-in could not start.");
    }
  };

  if (challenge) {
    return (
      <MfaScreen>
        <MfaFlow challenge={challenge} returnTo={RETURN_TO} />
      </MfaScreen>
    );
  }

  return (
    <AuthLayout
      icon={LogIn}
      title="Editor sign in"
      subtitle="Picture book publishing"
      footer={
        <span className="block text-center">
          Readers do not need an account — the picture books are free to read on the{" "}
          <Link to="/picture-books" className="font-medium text-primary hover:underline">
            picture books shelf
          </Link>
          .
        </span>
      }
    >
      {isAuthenticated ? (
        <div className="mb-5 rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
          You are signed in as {user?.email || "your account"}.{" "}
          <Link to={RETURN_TO} className="font-semibold text-primary hover:underline">
            Go to Picture Book Publishing
          </Link>
        </div>
      ) : null}

      <Button variant="outline" className="mb-6 h-12 w-full text-sm font-medium" onClick={handleGoogle}>
        <GoogleIcon className="mr-2 h-5 w-5" />
        Continue with Google
      </Button>

      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-3 text-muted-foreground">or</span>
        </div>
      </div>

      {error ? (
        <div className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="editor-email">Email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="editor-email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-12 pl-10"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="editor-password">Password</Label>
            <Link to="/forgot-password" className="text-xs text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="editor-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-12 pl-10"
              required
            />
          </div>
        </div>
        <Button type="submit" className="h-12 w-full font-medium" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Signing in…
            </>
          ) : (
            "Sign in to publish"
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}