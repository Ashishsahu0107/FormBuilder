interface BrandLogoProps {
  variant?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  subtitle?: string;
}

export function BrandLogo({
  variant = "light",
  size = "md",
  subtitle,
}: BrandLogoProps) {
  const iconDim =
    size === "sm" ? "w-8 h-8" : size === "lg" ? "w-11 h-11" : "w-9 h-9";
  const textSize =
    size === "sm" ? "text-base" : size === "lg" ? "text-xl" : "text-lg";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        className={`${iconDim} shrink-0 drop-shadow-xs`}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id="formflow_brand_grad"
            x1="0"
            y1="0"
            x2="40"
            y2="40"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="11" fill="url(#formflow_brand_grad)" />
        {/* Stylized Document + Flow Lines */}
        <rect
          x="10"
          y="9"
          width="20"
          height="22"
          rx="4"
          fill="white"
          fillOpacity="0.16"
          stroke="white"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <path
          d="M14.5 15.5H25.5"
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M14.5 20.5H22.5"
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M14.5 25.5H19"
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Check / Flow Accent Dot */}
        <circle cx="25.5" cy="25" r="3" fill="#34D399" />
      </svg>

      <div className="leading-tight">
        <span
          className={`${textSize} font-bold tracking-tight block ${
            variant === "dark"
              ? "text-white"
              : "bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent"
          }`}
        >
          FormFlow
        </span>
        {subtitle && (
          <span
            className={`block text-[10px] leading-none mt-0.5 ${
              variant === "dark" ? "text-slate-400" : "text-gray-500"
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
