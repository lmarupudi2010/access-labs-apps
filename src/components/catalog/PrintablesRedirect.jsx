import React from "react";
import { Navigate, useLocation } from "react-router-dom";

// One free printables page only: /free-unpaid-printables. The old catalogue address keeps
// working and carries any filter it was given straight across, so a shared link
// still opens the sheets it pointed at.
export default function PrintablesRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: "/free-unpaid-printables", search, hash }} replace />;
}