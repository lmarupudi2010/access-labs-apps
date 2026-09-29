import React from "react";
import SubscribersTable from "@/components/admin/SubscribersTable";
import TopDownloads from "@/components/admin/TopDownloads";

export default function AdminSubscribers() {
  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-foreground mb-1">Subscribers</h1>
        <p className="text-muted-foreground">
          Families on the newsletter list — the only personal data the site collects, and only with consent.
        </p>
      </div>
      <SubscribersTable />
      <TopDownloads limit={8} />
    </div>
  );
}