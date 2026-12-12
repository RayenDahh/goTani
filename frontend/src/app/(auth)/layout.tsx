import React from "react";

export default function AuthGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#F6F8F4] text-[#162619]">{children}</div>
  );
}
