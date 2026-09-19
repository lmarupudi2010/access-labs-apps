import { BookOpen } from "lucide-react";
import AgentChat from "@/components/agents/AgentChat";

export default function ReadAlongCompanion() {
  return (
    <AgentChat
      agentName="read_along_companion"
      title="Read-Along Companion"
      subtitle="Read your books together — page by page, with pictures and narration."
      icon={BookOpen}
      placeholder="Tell me which book you'd like to read…"
      starterPrompts={[
        "Let's read one of my books together.",
        "Which of my books can we read along with?",
        "Continue my read-along from where I left off.",
      ]}
    />
  );
}