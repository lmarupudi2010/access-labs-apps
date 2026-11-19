import React from "react";
import { Link } from "react-router-dom";
import {
  RotateCcw,
  BookOpen,
  Sparkles,
  MessageCircle,
  Heart,
  Lightbulb,
  ListChecks,
} from "lucide-react";

// End-of-book screen for imported storybooks. Renders the AI-generated activity
// content (vocabulary, discussion questions, what we learn, parents' notes)
// stored as JSON on the Storybook. Falls back to a friendly empty state when
// activities weren't generated.

function parseActivity(activityContent) {
  if (!activityContent) return null;
  if (typeof activityContent === "object") return activityContent;
  try {
    return JSON.parse(activityContent);
  } catch {
    return null;
  }
}

function Section({ icon, title, children }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 soft-shadow">
      <div className="flex items-center gap-2 mb-3 font-bold text-accent-foreground">
        <span className="text-accent">{icon}</span>
        {title}
      </div>
      {children}
    </div>
  );
}

export default function ActivityScreen({ book, onReadAgain }) {
  const activity = parseActivity(book?.activityContent);

  return (
    <div className="flex flex-col items-center text-center py-10 px-4 animate-fade-up">
      <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-accent/20 text-accent mb-6">
        <Sparkles className="w-12 h-12" />
      </div>
      <h2 className="text-3xl md:text-4xl font-extrabold text-foreground">
        You finished “{book?.title}”!
      </h2>
      <p className="mt-3 text-muted-foreground max-w-md">
        Wonderful reading. Here are a few gentle things to talk about together.
      </p>

      {activity ? (
        <div className="mt-8 w-full max-w-2xl space-y-5 text-left">
          {activity.vocabulary && activity.vocabulary.length > 0 && (
            <Section icon={<ListChecks className="w-5 h-5" />} title="Vocabulary words">
              <ul className="space-y-2">
                {activity.vocabulary.map((v, i) => (
                  <li key={i} className="text-foreground">
                    <span className="font-bold">{v.word}</span> — {v.definition}
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {activity.discussionQuestions && activity.discussionQuestions.length > 0 && (
            <Section icon={<MessageCircle className="w-5 h-5" />} title="Let’s talk about it">
              <ol className="space-y-2 list-decimal list-inside text-foreground">
                {activity.discussionQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ol>
            </Section>
          )}
          {activity.whatWeLearn && activity.whatWeLearn.length > 0 && (
            <Section icon={<Lightbulb className="w-5 h-5" />} title="What we learn from the story">
              <ul className="space-y-2 list-disc list-inside text-foreground">
                {activity.whatWeLearn.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </Section>
          )}
          {activity.parentsNotes && (
            <Section icon={<Heart className="w-5 h-5" />} title="A note for grown-ups">
              <p className="text-foreground">{activity.parentsNotes}</p>
            </Section>
          )}
        </div>
      ) : (
        <p className="mt-6 text-muted-foreground max-w-md">
          Activities for this story will appear here soon.
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onReadAgain}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
        >
          <RotateCcw className="w-5 h-5" /> Read Again
        </button>
        <Link
          to="/storybooks"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
        >
          <BookOpen className="w-5 h-5" /> My Storybooks
        </Link>
      </div>
    </div>
  );
}