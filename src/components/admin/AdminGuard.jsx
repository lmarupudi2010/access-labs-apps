import React, { useEffect, useState } from "react";
import { Navigate, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import AdminAccessDenied from "@/components/admin/AdminAccessDenied";

const SECONDS_BEFORE_RETURN = 6;

// The one gate in front of every admin screen. It reads the account's own role:
// only an admin account loads the admin pages, and anyone else gets a clear
// access-denied screen and is sent back to the site. A signed-out visitor is
// sent to the login page.
export default function AdminGuard() {
  const { user, isAuthenticated, isLoadingAuth, authChecked } = useAuth();
  const navigate = useNavigate();
  const isAdmin = isAuthenticated && user?.role === "admin";
  const [seconds, setSeconds] = useState(SECONDS_BEFORE_RETURN);

  useEffect(() => {
    if (isAdmin) return undefined;
    const tick = setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    const leave = setTimeout(() => navigate("/", { replace: true }), SECONDS_BEFORE_RETURN * 1000);
    return () => {
      clearInterval(tick);
      clearTimeout(leave);
    };
  }, [isAdmin, navigate]);

  if (isLoadingAuth || !authChecked) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-800" />
      </div>
    );
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (!isAdmin) return <AdminAccessDenied seconds={seconds} />;

  return <Outlet />;
}