"use client";

import React from "react";

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#143D22]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function RichAiText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; content: string }[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    const Tag = isOrdered ? "ol" : "ul";
    blocks.push(
      <Tag
        key={`list-${keyPrefix}`}
        className={`space-y-1 pl-4 text-[12.5px] leading-[19px] text-[#162619] ${
          isOrdered ? "list-decimal" : "list-disc"
        }`}
      >
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInlineBold(item.content)}</li>
        ))}
      </Tag>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    const bulletMatch = /^[-*•]\s+(.+)$/.exec(line);
    const orderedMatch = /^\d+[.)]\s+(.+)$/.exec(line);

    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0].ordered) {
        flushList(idx);
      }
      listItems.push({ ordered: false, content: bulletMatch[1] });
      return;
    }

    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) {
        flushList(idx);
      }
      listItems.push({ ordered: true, content: orderedMatch[1] });
      return;
    }

    flushList(idx);
    blocks.push(
      <p key={`p-${idx}`} className="text-[12.5px] leading-[19px] text-[#162619]">
        {renderInlineBold(line)}
      </p>
    );
  });

  flushList(lines.length);

  return <div className="space-y-2 pt-1">{blocks}</div>;
}
