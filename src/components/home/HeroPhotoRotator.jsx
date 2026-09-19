import React, { useEffect, useState } from "react";
import { Image } from "@/components/ui/image";

const PHOTOS = [
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/743c63bd8_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/8a61a5c87_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/ebd83280e_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/7b20aeaa4_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/01ed03895_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/6b1914667_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/1355bc875_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/c5354bd47_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/279806490_generated_image.png",
  "https://media.base44.com/images/public/6a3249c8a143df5d4a35ec1f/8948f50dd_generated_image.png",
];

const ROTATE_MS = 5 * 60 * 1000;

export default function HeroPhotoRotator() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setActive((i) => (i + 1) % PHOTOS.length);
    }, ROTATE_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="relative rounded-3xl overflow-hidden soft-shadow-lg bg-muted h-[360px] md:h-[480px]">
      {PHOTOS.map((src, i) => (
        <div
          key={src}
          className={`absolute inset-0 transition-opacity duration-1000 ${
            i === active ? "opacity-100" : "opacity-0"
          }`}
        >
          <Image
            src={src}
            alt="A parent reading a storybook to a child"
            className="w-full h-full object-cover"
            fittingType="fill"
          />
        </div>
      ))}
    </div>
  );
}