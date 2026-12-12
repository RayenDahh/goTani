import React from "react";

interface BrandLogoProps {
  variant?: "light" | "dark" | "icon";
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
}

const SIZE_MAP = {
  sm: { icon: 22, text: "text-[14px]" },
  md: { icon: 28, text: "text-[18px]" },
  lg: { icon: 36, text: "text-[22px]" },
};

export function BrandLogo({
  variant = "dark",
  size = "md",
  showSubtitle = false,
}: BrandLogoProps) {
  const { icon, text } = SIZE_MAP[size];
  const isLight = variant === "light";

  return (
    <div className="inline-flex items-center gap-2.5">
      <svg
        width={icon}
        height={icon}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect
          width="36"
          height="36"
          rx="10"
          fill={isLight ? "rgba(255,255,255,0.16)" : "#1E6B38"}
        />
        {/* Geometric G arc */}
        <path
          d="M25.5 18.2C25.5 22.5 22.1 25.8 17.8 25.8C13.4 25.8 10 22.4 10 18C10 13.6 13.4 10.2 17.8 10.2C20.1 10.2 22.1 11.1 23.5 12.6"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M18.2 18.2H25.5"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        {/* Rising green leaf sprout */}
        <path
          d="M19.5 15.8C20.3 12.2 23.2 10.1 26.8 10.2C26.4 13.6 23.8 16 19.5 15.8Z"
          fill="#4ADE80"
        />
        {/* Golden AI Spark */}
        <path
          d="M27.2 6.5L27.9 8.3L29.7 9L27.9 9.7L27.2 11.5L26.5 9.7L24.7 9L26.5 8.3L27.2 6.5Z"
          fill="#FBBF24"
        />
      </svg>

      {variant !== "icon" && (
        <div className="flex flex-col leading-none">
          <span
            className={`font-bold tracking-tight ${text} ${
              isLight ? "text-white" : "text-[#143D22]"
            }`}
          >
            GoTani
          </span>
          {showSubtitle && (
            <span
              className={`mt-0.5 text-[9px] font-semibold tracking-[0.12em] uppercase ${
                isLight ? "text-[#A7E0B8]" : "text-[#546658]"
              }`}
            >
              AI-Agentic Farming
            </span>
          )}
        </div>
      )}
    </div>
  );
}
