"use client";

/**
 * CalcES-style scientific symbol keypad. Data lives in `lib/math/keypad.ts`;
 * this file is only the tabbed renderer.
 */

import { useState } from "react";
import { KEYPAD_CATEGORIES, type KeypadKey } from "@/lib/math/keypad";

interface ScratchpadKeypadProps {
  onInsert: (key: KeypadKey) => void;
}

export function ScratchpadKeypad({ onInsert }: ScratchpadKeypadProps) {
  const [activeTab, setActiveTab] = useState(KEYPAD_CATEGORIES[0].id);
  const category =
    KEYPAD_CATEGORIES.find((c) => c.id === activeTab) ?? KEYPAD_CATEGORIES[0];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1" role="tablist" aria-label="Kategori simbol">
        {KEYPAD_CATEGORIES.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.id === activeTab}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
              tab.id === activeTab
                ? "bg-stone-900 text-white"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200"
            }`}
          >
            {tab.title}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-6 gap-1 sm:grid-cols-8">
        {category.keys.map((key) => (
          <button
            key={`${category.id}-${key.label}`}
            type="button"
            onClick={() => onInsert(key)}
            title={key.insert}
            className="rounded-lg border border-stone-200 bg-white px-1 py-1.5 text-xs font-medium text-stone-800 transition hover:border-amber-400 hover:bg-amber-50"
          >
            {key.label}
          </button>
        ))}
      </div>
    </div>
  );
}
