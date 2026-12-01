"use client";

import { MODULE_IDS, type ModuleId, type ModuleStatus } from "@/lib/fsm";
import type { ModuleProgress } from "@/generated/prisma/client";
import { MODULE_META, STATUS_BADGE } from "./constants";

interface StudyPathHeaderProps {
  currentState: string;
  topicTitle: string | null;
  moduleProgresses: ModuleProgress[];
  onResetSession: () => void;
  isBusy: boolean;
}

export function StudyPathHeader({
  currentState,
  topicTitle,
  moduleProgresses,
  onResetSession,
  isBusy,
}: StudyPathHeaderProps) {
  const statusMap = new Map<ModuleId, ModuleStatus>();
  for (const item of moduleProgresses) {
    statusMap.set(item.moduleId as ModuleId, item.status as ModuleStatus);
  }

  return (
    <header className="border-b border-stone-200 bg-white/95 backdrop-blur-sm sticky top-0 z-20">
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-600 font-bold text-white shadow-xs">
              M
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-stone-900">
                Mindanians <span className="text-xs font-normal text-stone-500">v2.0</span>
              </h1>
              <p className="text-xs text-stone-500 line-clamp-1">
                {topicTitle ?? "Studio Menulis Argumentatif Mandiri"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetSession}
            disabled={isBusy}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Sesi Baru
          </button>
        </div>

        {currentState !== "STATE_ONBOARDING" && (
          <nav aria-label="Peta Progres Modul" className="mt-3 flex flex-wrap gap-2">
            {MODULE_IDS.map((moduleId) => {
              const status: ModuleStatus =
                currentState === "STATE_DIAGNOSTIC"
                  ? "locked"
                  : (statusMap.get(moduleId) ?? "locked");
              const badge = STATUS_BADGE[status];
              return (
                <div
                  key={moduleId}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${badge.className}`}
                >
                  <span className="font-medium">{MODULE_META[moduleId].shortLabel}</span>
                  <span className="opacity-75">• {badge.label}</span>
                </div>
              );
            })}
          </nav>
        )}
      </div>
    </header>
  );
}
