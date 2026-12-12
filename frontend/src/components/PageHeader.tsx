import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  rightSlot?: React.ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  backHref,
  rightSlot,
}: PageHeaderProps) {
  return (
    <header className="mb-5 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {backHref && (
          <Link
            href={backHref}
            aria-label="Kembali"
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[#E2E8DF] bg-white text-[#162619] shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-colors hover:border-[#C8E6D0] hover:bg-[#F6F8F4]"
          >
            <ArrowLeft className="size-[18px]" />
          </Link>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-[19px] font-bold tracking-tight text-[#162619] lg:text-[22px]">
            {title}
          </h1>
          {subtitle && (
            <p className="truncate text-[12px] text-[#546658]">{subtitle}</p>
          )}
        </div>
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </header>
  );
}
