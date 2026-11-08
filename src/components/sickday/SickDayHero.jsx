import React from "react";
import { ShieldCheck, EyeOff, Ban, Lock } from "lucide-react";
import { Image } from "@/components/ui/image";

const PROMISES = [
  { Icon: EyeOff, text: "No location tracking" },
  { Icon: Ban, text: "No SOS or alert features" },
  { Icon: Lock, text: "Private to your family" },
  { Icon: ShieldCheck, text: "Analytics only with your permission" },
];

export default function SickDayHero() {
  return (
    <header className="sdp-hero sdp-in sdp-d1">
      <div>
        <span className="sdp-tag">
          <ShieldCheck className="w-3.5 h-3.5" strokeWidth={2} /> Sick Day Care Planner
        </span>
        <h1>A calm plan for a sick day at home</h1>
        <p>
          Track symptoms, medications and who is caring for your child through the day, then print
          it for a caregiver or doctor. It saves privately to your family profile, so you can come
          back and update it.
        </p>
        <div className="sdp-prom">
          {PROMISES.map(({ Icon, text }) => (
            <span key={text} className="sdp-chip">
              <Icon className="w-4 h-4" strokeWidth={2} /> {text}
            </span>
          ))}
        </div>
      </div>
      <Image
        src="https://media.base44.com/images/public/6aac5b702d3cebcc19353126/6f5fc4b43_generated_2fab1597.jpg"
        alt="A cozy sick-day bedside scene with tea and a thermometer"
        className="sdp-hero-img"
        fittingType="fill"
      />
    </header>
  );
}