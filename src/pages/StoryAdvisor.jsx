import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, Send, Loader2, BookOpen } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import PageShell from "@/components/layout/PageShell";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import MessageBubble from "@/components/agents/MessageBubble";

const AGENT_NAME = "story_advisor";

export default function StoryAdvisor() {
  const { setting } = useSiteSetting();
  const { isAuthenticated } = useAuth();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const scrollRef = useRef(null);

  // Load or create a conversation for this agent once signed in.
  useEffect(() => {
    if (isAuthenticated === false) return;
    let cancelled = false;
    (async () => {
      try {
        const existing = await base44.agents.listConversations({ agent_name: AGENT_NAME });
        let conv = existing && existing[0];
        if (!conv) {
          conv = await base44.agents.createConversation({
            agent_name: AGENT_NAME,
            metadata: { name: "Story Advisor" },
          });
        }
        if (cancelled) return;
        setConversation(conv);
        setMessages(conv.messages || []);
      } catch (e) {
        if (!cancelled) setError("Couldn't open the advisor conversation. Please try again.");
      }
    })();
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  // Subscribe to streaming updates.
  useEffect(() => {
    if (!conversation) return;
    const unsubscribe = base44.agents.subscribeToConversation(conversation.id, (data) => {
      setMessages(data.messages || []);
      setBusy(false);
    });
    return () => unsubscribe();
  }, [conversation]);

  // Auto-scroll to bottom on new messages.
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || !conversation || busy) return;
    setInput("");
    setBusy(true);
    setError(null);
    try {
      await base44.agents.addMessage(conversation, { role: "user", content: text });
    } catch (err) {
      setBusy(false);
      setError("Couldn't send your message. Please try again.");
    }
  };

  const starterPrompts = [
    "What should I read next?",
    "Suggest a story like the ones I've already finished.",
    "Recommend something new and different for me.",
  ];

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-3xl py-8 md:py-12">
        <div className="flex items-center gap-3 mb-6">
          <span className="w-11 h-11 rounded-2xl bg-accent/15 text-accent-foreground flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </span>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-foreground">Story Advisor</h1>
            <p className="text-sm text-muted-foreground">Personalized story picks based on your reading progress.</p>
          </div>
        </div>

        {!isAuthenticated ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-10 text-center">
            <BookOpen className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <h2 className="text-lg font-bold text-foreground">Sign in to get recommendations</h2>
            <p className="text-sm text-muted-foreground mt-1 mb-5">Story Advisor uses your reading history to suggest your next story.</p>
            <Link to="/login" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors">
              Sign in
            </Link>
          </div>
        ) : (
          <div className="flex flex-col h-[70vh] rounded-2xl border border-border bg-card soft-shadow overflow-hidden">
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-background/40">
              {messages.length === 0 && !error && (
                <div className="text-center py-10">
                  <Sparkles className="w-8 h-8 mx-auto text-accent mb-3" />
                  <p className="text-foreground font-semibold">Hi! I'm your Story Advisor.</p>
                  <p className="text-sm text-muted-foreground mt-1 mb-5">Tell me what you're in the mood for, or try one of these:</p>
                  <div className="flex flex-col gap-2 max-w-sm mx-auto">
                    {starterPrompts.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setInput(p)}
                        className="text-left px-4 py-2.5 rounded-xl border border-border bg-card hover:bg-muted text-sm text-foreground/80 transition-colors"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m, idx) => (
                <MessageBubble key={idx} message={m} />
              ))}
              {busy && (
                <div className="flex justify-start">
                  <div className="bg-card border border-border rounded-2xl rounded-bl-md px-4 py-3">
                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  </div>
                </div>
              )}
              {error && (
                <p className="text-sm text-destructive text-center">{error}</p>
              )}
            </div>

            <form onSubmit={send} className="border-t border-border p-3 md:p-4 bg-card flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(e);
                  }
                }}
                rows={1}
                placeholder="Ask for a story recommendation…"
                className="flex-1 resize-none px-4 py-2.5 rounded-xl border border-border bg-background text-sm outline-none focus:border-primary transition-colors max-h-32"
                disabled={busy}
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 shrink-0"
                aria-label="Send message"
              >
                {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              </button>
            </form>
          </div>
        )}
      </div>
    </PageShell>
  );
}