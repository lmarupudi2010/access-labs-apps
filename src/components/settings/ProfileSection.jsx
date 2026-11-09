import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import AvatarUploader from "@/components/shared/AvatarUploader";
import { useToast } from "@/components/ui/use-toast";
import { AGE_BAND_IDS, bandLabel } from "@/lib/ageBands";

const AGE_GROUPS = AGE_BAND_IDS;

export default function ProfileSection({ profile, onSave }) {
  const [displayName, setDisplayName] = useState(profile?.displayName || "");
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || "");
  const [ageGroup, setAgeGroup] = useState(profile?.ageGroup || "");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const save = async () => {
    setSaving(true);
    try {
      await onSave({ displayName: displayName.trim(), avatarUrl, ageGroup });
      toast({ title: "Profile updated" });
    } catch {
      toast({ title: "Could not save profile", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <AvatarUploader value={avatarUrl} onChange={setAvatarUrl} />
      <div className="space-y-2">
        <Label htmlFor="displayName">Display name</Label>
        <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your name" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ageGroup">Age group</Label>
        <select id="ageGroup" value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} className="w-full h-10 rounded-lg border border-input bg-card px-3 text-sm">
          <option value="">Prefer not to say</option>
          {AGE_GROUPS.map((g) => <option key={g} value={g}>{bandLabel(g)}</option>)}
        </select>
      </div>
      <Button onClick={save} disabled={saving}>
        {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        Save profile
      </Button>
    </div>
  );
}