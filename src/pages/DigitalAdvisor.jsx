import { Gift } from "lucide-react";
import AgentChat from "@/components/agents/AgentChat";

export default function DigitalAdvisor() {
  return (
    <AgentChat
      agentName="digital_advisor"
      title="Digital Advisor"
      subtitle="Discover exclusive downloads and your member benefits."
      icon={Gift}
      placeholder="Ask what your membership unlocks…"
      starterPrompts={[
        "What digital products am I missing out on?",
        "Show me my current access and subscription benefits.",
        "Recommend exclusive downloads for my family.",
      ]}
    />
  );
}