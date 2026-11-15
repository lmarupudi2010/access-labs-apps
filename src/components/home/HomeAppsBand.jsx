import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import AppsSection from "@/components/home/AppsSection";

// Family safety & wellness apps, in their own section below the four pillars.
// The three paid apps live here rather than in the hero, so the top of the page
// makes one promise (reading) and the apps appear once that promise is clear.
export default function HomeAppsBand({ setting }) {
  const [apps, setApps] = useState([]);

  useEffect(() => {
    let alive = true;
    base44.entities.App.filter({ isPublished: true }, "sortOrder", 12)
      .then((rows) => {
        if (alive) setApps(Array.isArray(rows) ? rows : rows?.items || []);
      })
      .catch(() => {
        if (alive) setApps([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (apps.length === 0) return null;
  return <AppsSection setting={setting} apps={apps} />;
}