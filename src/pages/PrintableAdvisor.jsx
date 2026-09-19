import { Scissors } from "lucide-react";
import AgentChat from "@/components/agents/AgentChat";

export default function PrintableAdvisor() {
  return (
    <AgentChat
      agentName="printable_advisor"
      title="Printable Advisor"
      subtitle="Custom activity picks that fit your family."
      icon={Scissors}
      placeholder="Tell us what your family loves…"
      starterPrompts={[
        "Suggest a printable for a rainy-day activity.",
        "What printables suit a 5-year-old who loves animals?",
        "Recommend coloring pages and worksheets for early readers.",
      ]}
    />
  );
}