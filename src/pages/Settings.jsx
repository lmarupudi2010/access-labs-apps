import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import {
  ensureUserProfile,
  updateUserProfile,
  ensureUserConsent,
  updateUserConsent,
} from "@/lib/userProfile";
import ProfileSection from "@/components/settings/ProfileSection";
import SecuritySection from "@/components/settings/SecuritySection";
import PreferencesSection from "@/components/settings/PreferencesSection";
import ConsentSection from "@/components/settings/ConsentSection";
import ReminderSection from "@/components/settings/ReminderSection";
import DataSection from "@/components/settings/DataSection";
import ProfileBadges from "@/components/settings/ProfileBadges";

function Section({ title, description, children }) {
  return (
    <section className="bg-card rounded-2xl border border-border p-6 soft-shadow">
      <h2 className="text-xl font-bold text-foreground">{title}</h2>
      {description && <p className="text-sm text-muted-foreground mt-1 mb-5">{description}</p>}
      {children}
    </section>
  );
}

export default function Settings() {
  const { user } = useAuth();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [profile, setProfile] = useState(null);
  const [consent, setConsent] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const p = await ensureUserProfile(user.id, { displayName: user.full_name || "" });
      const c = await ensureUserConsent(user.id);
      if (cancelled) return;
      setProfile(p);
      setConsent(c);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  const saveProfile = async (data) => {
    const updated = await updateUserProfile(profile.id, data);
    setProfile({ ...profile, ...updated });
  };
  const savePreferences = async (data) => {
    const updated = await updateUserProfile(profile.id, data);
    setProfile({ ...profile, ...updated });
  };
  const saveConsent = async (data) => {
    const updated = await updateUserConsent(consent.id, data);
    setConsent({ ...consent, ...updated });
  };

  if (settingLoading || loading || !profile) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-3xl py-10 space-y-8">
        <div>
          <h1 className="text-3xl font-extrabold text-foreground">Account settings</h1>
          <p className="text-muted-foreground mt-1">Manage your profile, security, preferences, and data.</p>
        </div>
        <Section title="Profile" description="Your display name, avatar, and age group.">
          <ProfileSection profile={profile} onSave={saveProfile} />
        </Section>
        <Section title="Reading Badges" description="Badges you've earned by completing stories. Updates automatically as you read.">
          <ProfileBadges />
        </Section>
        <Section title="Security" description="Email verification and password.">
          <SecuritySection user={user} />
        </Section>
        <Section title="Preferences" description="Interests, reading goals, and notifications.">
          <PreferencesSection profile={profile} onSave={savePreferences} />
        </Section>
        <Section
          title="Reading reminders"
          description="A short daily email at the time and on the days you pick, with each child's streak and the book to read next. Switch it off whenever you like."
        >
          <ReminderSection profile={profile} onSave={savePreferences} />
        </Section>
        <Section title="Consent" description="Marketing opt-in and policy acknowledgements.">
          <ConsentSection consent={consent} onSave={saveConsent} />
        </Section>
        <Section title="Data controls" description="Export or delete your data.">
          <DataSection userId={user.id} profile={profile} consent={consent} onDeleted={() => { setProfile(null); setConsent(null); }} />
        </Section>
      </div>
    </PageShell>
  );
}