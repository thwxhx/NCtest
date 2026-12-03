'use client';

import React, { useMemo, useState } from 'react';
import { Flame, ArrowRight, X } from 'lucide-react';
import type { MemeConfig, PlatformSettings } from '@/types/database';

interface CookedMemeWidgetProps {
  totalPendingCount: number;
  upcomingWindowCount: number;
  settings: PlatformSettings | null;
  memeConfigs: MemeConfig[];
}

export function CookedMemeWidget({
  totalPendingCount,
  upcomingWindowCount,
  settings,
  memeConfigs,
}: CookedMemeWidgetProps) {
  const [manuallyOpened, setManuallyOpened] = useState(false);

  const featureEnabled = settings?.meme_feature_enabled ?? true;
  const autoEnabled = settings?.meme_auto_reveal_enabled ?? true;
  const autoThreshold = settings?.meme_auto_reveal_threshold ?? 4;

  const isAutoTriggered =
    featureEnabled && autoEnabled && upcomingWindowCount >= autoThreshold;

  const isRevealed = isAutoTriggered || manuallyOpened;

  const matchedMeme = useMemo(() => {
    if (memeConfigs.length === 0) return null;
    const count = isAutoTriggered && !manuallyOpened ? upcomingWindowCount : totalPendingCount;
    const exact = memeConfigs.find(
      (m) =>
        !m.is_default &&
        count >= m.min_pending &&
        (m.max_pending === null || count <= m.max_pending)
    );
    if (exact) return exact;
    return memeConfigs.find((m) => m.is_default) || memeConfigs[0];
  }, [memeConfigs, totalPendingCount, upcomingWindowCount, isAutoTriggered, manuallyOpened]);

  return (
    <div className="rounded-xl border border-brand-border bg-brand-sidebar p-5 flex flex-col justify-between min-h-[220px]">
      {!isRevealed ? (
        <>
          <div>
            <h3 className="text-lg font-semibold text-brand-text leading-snug">
              Small steps.
              <br />
              Big progress.
            </h3>
            <p className="text-xs text-brand-muted mt-1.5">
              Stay consistent with your semester deadlines.
            </p>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2">
            {featureEnabled ? (
              <button
                type="button"
                onClick={() => setManuallyOpened(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-accent text-white text-xs font-medium hover:bg-brand-accent-hover transition-colors"
              >
                How Cooked Are You?
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="text-xs font-medium text-brand-accent">Keep Going →</span>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-text">
              <Flame className="w-3.5 h-3.5 text-brand-warning" />
              Your Current Status
            </span>
            {!isAutoTriggered && (
              <button
                type="button"
                onClick={() => setManuallyOpened(false)}
                className="p-1 rounded-md text-brand-muted hover:text-brand-text hover:bg-brand-surface"
                aria-label="Close meme status"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {matchedMeme ? (
            <div className="space-y-1.5">
              <div className="w-full aspect-square max-h-44 rounded-lg overflow-hidden bg-brand-surface border border-brand-border flex items-center justify-center">
                <img
                  src={matchedMeme.image_url}
                  alt={matchedMeme.label}
                  className="w-full h-full object-contain"
                />
              </div>
              <p className="text-xs font-medium text-brand-text text-center">
                {matchedMeme.label} ({totalPendingCount} pending)
              </p>
            </div>
          ) : (
            <div className="rounded-lg bg-brand-surface border border-brand-border p-4 text-center">
              <p className="text-sm font-semibold text-brand-text">
                {totalPendingCount === 0
                  ? 'Zero pending — completely NotCooked!'
                  : `${totalPendingCount} pending assignment${totalPendingCount === 1 ? '' : 's'}`}
              </p>
              <p className="text-xs text-brand-muted mt-1">
                {isAutoTriggered
                  ? `${upcomingWindowCount} due within ${settings?.meme_auto_reveal_window_hours ?? 48}h!`
                  : 'Admin has not uploaded custom meme images yet.'}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
