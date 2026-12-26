import React, { useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { callProfiles, loadProfileOptions } from "@/lib/readerProfiles";
import { Button } from "@/components/ui/button";
import LegalLinks from "@/components/legal/LegalLinks";
import { Input } from "@/components/ui/input";

// Creating a profile: a nickname, one picture from the catalogue, one age band.
// There is deliberately no other field — no email, no birthday, no photo upload.
export default function ProfileForm({ profileCount = 0, onCreated }) {
  const [options, setOptions] = useState({ avatars: [], ageBands: [], maxProfiles: 1 });
  const [open, setOpen] = useState(false);
  const [nickname, setNickname] = useState("");
  const [avatarKey, setAvatarKey] = useState("");
  const [ageBand, setAgeBand] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    loadProfileOptions().then((loaded) => {
      if (!alive) return;
      setOptions(loaded);
      setAvatarKey((current) => current || (loaded.avatars?.[0]?.key ?? ""));
      setAgeBand((current) => current || (loaded.ageBands?.[0] ?? ""));
    });
    return () => {
      alive = false;
    };
  }, []);

  const limit = options.maxProfiles || 1;
  const full = profileCount >= limit;

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await callProfiles("create", { nickname, avatarKey, ageBand });
      if (result.profile) {
        setNickname("");
        setOpen(false);
        onCreated?.(result.profile);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (full) {
    return (
      <p className="text-sm text-muted-foreground">
        You can have up to {limit} child profile{limit === 1 ? "" : "s"}.
      </p>
    );
  }

  if (!open) {
    return (
      <Button type="button" variant="outline" onClick={() => setOpen(true)} className="rounded-xl">
        <Plus className="w-4 h-4 mr-1.5" /> Add a child profile
      </Button>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
      <div>
        <label htmlFor="profile-nickname" className="block text-sm font-bold text-foreground mb-1.5">
          Nickname
        </label>
        <Input
          id="profile-nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={24}
          placeholder="e.g. Sam"
          autoComplete="off"
          required
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Up to 24 characters. Nothing else about your child is stored.
        </p>
      </div>

      <fieldset>
        <legend className="block text-sm font-bold text-foreground mb-1.5">Choose a picture</legend>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {(options.avatars || []).map((avatar) => {
            const selected = avatar.key === avatarKey;
            return (
              <button
                key={avatar.key}
                type="button"
                onClick={() => setAvatarKey(avatar.key)}
                aria-pressed={selected}
                aria-label={`Picture ${avatar.key}`}
                className={`aspect-square rounded-xl overflow-hidden border-2 transition-colors ${
                  selected ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/50"
                }`}
              >
                <img src={avatar.url} alt="" className="w-full h-full object-cover" loading="lazy" />
              </button>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="profile-age" className="block text-sm font-bold text-foreground mb-1.5">
          Age band
        </label>
        <select
          id="profile-age"
          value={ageBand}
          onChange={(e) => setAgeBand(e.target.value)}
          className="w-full h-10 rounded-xl border border-input bg-card px-3 text-sm text-foreground"
        >
          {(options.ageBands || []).map((band) => (
            <option key={band} value={band}>
              {band}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || !nickname.trim()} className="rounded-xl">
          {busy && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />} Create profile
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)} className="rounded-xl">
          Cancel
        </Button>
      </div>
      {/* A child profile is personal data, so the policy sits right under the
          button that creates it. */}
      <LegalLinks action="saving this profile" className="mt-3" />
    </form>
  );
}