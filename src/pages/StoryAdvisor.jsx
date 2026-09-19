import { Sparkles } from "lucide-react";
import AgentChat from "@/components/agents/AgentChat";

export default function StoryAdvisor() {
  return (
    <AgentChat
      agentName="story_advisor"
      title="Story Advisor"
      subtitle="Personalized story picks based on your reading progress."
      icon={Sparkles}
      placeholder="Ask for a story recommendation…"
      starterPrompts={[
        "What should I read next?",
        "Suggest a story like the ones I've already finished.",
        "Recommend something new and different for me.",
      ]}
    />
  );
}