import React, { useEffect, useState } from "react";
import { User } from "lucide-react";
import { loadProfileOptions } from "@/lib/readerProfiles";

// The one picture a profile has: an illustration already used by the book
// catalogue. Nothing is uploaded, so no photograph can end up here.
export default function ProfileAvatar({ avatarKey, className = "w-10 h-10" }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    let alive = true;
    loadProfileOptions().then((options) => {
      if (!alive) return;
      const found = (options.avatars || []).find((a) => a.key === avatarKey);
      setUrl(found ? found.url : null);
    });
    return () => {
      alive = false;
    };
  }, [avatarKey]);

  return (
    <span
      className={`${className} rounded-full overflow-hidden bg-muted inline-flex items-center justify-center shrink-0 border border-border`}
    >
      {url ? (
        <img src={url} alt="" className="w-full h-full object-cover" loading="lazy" />
      ) : (
        <User className="w-1/2 h-1/2 text-muted-foreground" aria-hidden="true" />
      )}
    </span>
  );
}