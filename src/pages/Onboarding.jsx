import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Sparkles, ArrowRight, Check } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { ensureUserProfile, ensureUserConsent, updateUserProfile } from "@/lib/userProfile";
import AvatarUploader from "@/components/shared/AvatarUploader";
import LegalLinks from "@/components/legal/LegalLinks";
import { AGE_BAND_IDS, bandLabel } from "@/lib/ageBands";

const INTERESTS = ["Adventure", "Animals", "Friendship", "Nature", "Bedtime", "Learning", "Family", "Funny", "Science", "Art", "Kindness", "Imagination"];
const CATEGORIES = ["Picture Book", "Chapter Book", "Guide", "Anthology"];
const AGE_GROUPS = AGE_BAND_IDS;
const LEVELS = ["Beginner", "Intermediate", "Advanced"];

export default function Onboarding() {
  const { user } = useAuth();
  const { setting, loading: settingLoading } = useSiteSetting();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState(null);
  const [interests, setInterests] = useState([]);
  const [goalType, setGoalType] = useState("none");
  const [goalValue, setGoalValue] = useState(2);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [favoriteCategories, setFavoriteCategories] = useState([]);
  const [ageGroup, setAgeGroup] = useState("");
  const [readingLevel, setReadingLevel] = useState("");

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      const pending = JSON.parse(sessionStorage.getItem("pendingRegistration") || "null");
      const p = await ensureUserProfile(user.id, { displayName: pending?.displayName || user.full_name || "" });
      await ensureUserConsent(user.id, pending || {});
      sessionStorage.removeItem("pendingRegistration");
      if (cancelled) return;
      setProfile(p);
      setInterests(p?.interests || []);
      setAvatarUrl(p?.avatarUrl || "");
      setFavoriteCategories(p?.favoriteCategories || []);
      setAgeGroup(p?.ageGroup || "");
      setReadingLevel(p?.readingLevel || "");
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  const finish = async (overrides = {}) => {
    setSaving(true);
    try {
      await updateUserProfile(profile.id, {
        interests,
        readingGoalType: goalType,
        readingGoalValue: Number(goalValue) || 0,
        avatarUrl,
        favoriteCategories,
        ageGroup,
        readingLevel,
        onboardingCompleted: true,
        ...overrides,
      });
      navigate("/progress");
    } catch {
      setSaving(false);
    }
  };

  if (settingLoading || loading || !profile) return <PageLoader />;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-xl py-10">
        <div className="flex items-center justify-center gap-2 mb-8">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? "w-8 bg-primary" : "w-4 bg-border"}`} />
          ))}
        </div>

        {step === 0 && (
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/10 text-primary mb-5">
              <Sparkles className="w-8 h-8" />
            </div>
            <h1 className="text-3xl font-extrabold text-foreground">Welcome{profile.displayName ? `, ${profile.displayName}` : ""}!</h1>
            <p className="text-muted-foreground mt-3 max-w-md mx-auto">
              Let's set up your reading corner. It takes a minute, and you can skip anything — your stories are ready whenever you are.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
              <Button onClick={() => setStep(1)} size="lg">Get started <ArrowRight className="w-4 h-4 ml-2" /></Button>
              <Button variant="ghost" onClick={() => finish()} disabled={saving}>Skip for now</Button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-foreground">What do you love to read?</h2>
              <p className="text-sm text-muted-foreground">Pick a few topics so we can suggest stories you'll enjoy.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {INTERESTS.map((i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setInterests((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]))}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                    interests.includes(i) ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground/70 border-border hover:border-primary"
                  }`}
                >
                  {i}
                </button>
              ))}
            </div>
            <div>
              <Label className="mb-2 block">Weekly reading goal (optional)</Label>
              <div className="flex gap-3 items-end">
                <select value={goalType} onChange={(e) => setGoalType(e.target.value)} className="flex-1 h-10 rounded-lg border border-input bg-card px-3 text-sm">
                  <option value="none">No goal</option>
                  <option value="books">Books per week</option>
                  <option value="minutes">Minutes per week</option>
                </select>
                {goalType !== "none" && <Input type="number" min="1" value={goalValue} onChange={(e) => setGoalValue(e.target.value)} className="w-28" />}
              </div>
            </div>
            <div className="flex justify-between pt-2">
              <Button variant="ghost" onClick={() => finish()} disabled={saving}>Skip</Button>
              <Button onClick={() => setStep(2)} disabled={saving}>Continue <ArrowRight className="w-4 h-4 ml-2" /></Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-foreground">Make it yours</h2>
              <p className="text-sm text-muted-foreground">All optional — add a photo and your favorites.</p>
            </div>
            <AvatarUploader value={avatarUrl} onChange={setAvatarUrl} />
            <div>
              <Label className="mb-2 block">Favorite categories</Label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setFavoriteCategories((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]))}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                      favoriteCategories.includes(c) ? "bg-primary text-primary-foreground border-primary" : "bg-card text-foreground/70 border-border hover:border-primary"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Age group</Label>
                <select value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} className="w-full h-10 rounded-lg border border-input bg-card px-3 text-sm">
                  <option value="">Prefer not to say</option>
                  {AGE_GROUPS.map((g) => <option key={g} value={g}>{bandLabel(g)}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Reading level</Label>
                <select value={readingLevel} onChange={(e) => setReadingLevel(e.target.value)} className="w-full h-10 rounded-lg border border-input bg-card px-3 text-sm">
                  <option value="">Prefer not to say</option>
                  {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </div>
            <div className="flex justify-between pt-2">
              <Button variant="ghost" onClick={() => finish()} disabled={saving}>Skip</Button>
              <Button onClick={() => finish()} disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Check className="w-4 h-4 mr-2" />}
                Finish
              </Button>
            </div>
            <LegalLinks action="saving your profile" className="text-center" />
          </div>
        )}
      </div>
    </PageShell>
  );
}