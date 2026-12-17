"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useStreakCounterStore } from "@/providers/module-stores-provider";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function formatCountdown(msRemaining: number): string {
  const totalSeconds = Math.max(0, Math.floor(msRemaining / 1000));
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

export function CurrentStreakMetric() {
  const currentStreak = useStreakCounterStore((state) => state.currentStreak);
  const streakStartedAt = useStreakCounterStore((state) => state.streakStartedAt);

  const isStreakActive = currentStreak > 0;
  const [countdown, setCountdown] = useState<string | null>(null);

  useEffect(() => {
    if (!streakStartedAt) {
      setCountdown(null);
      return;
    }

    const startMs = new Date(streakStartedAt).getTime();
    if (Number.isNaN(startMs)) {
      setCountdown(null);
      return;
    }

    const updateTimer = () => {
      const elapsedMs = Math.max(0, Date.now() - startMs);
      const msUntilNextStreak = MS_PER_DAY - (elapsedMs % MS_PER_DAY);
      setCountdown(formatCountdown(msUntilNextStreak));
    };

    updateTimer();
    const intervalId = setInterval(updateTimer, 1000);

    return () => clearInterval(intervalId);
  }, [streakStartedAt]);

  return (
    <div className="pointer-events-none flex flex-col items-center justify-center gap-2">
      <span className="text-[0.68rem] font-bold tracking-[0.18em] text-slate-500 uppercase dark:text-slate-400">
        Current Streak
      </span>

      <div className="relative flex h-20 w-20 items-center justify-center">
        {isStreakActive ? (
          <Image
            src="/animations/fire.webp"
            alt="Current streak counter animation"
            width={64}
            height={64}
            unoptimized
          />
        ) : (
          <Image src="/images/fire-static.webp" alt="Inactive Streak" width={64} height={64} />
        )}

        <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-2xl font-black tracking-tight text-white select-none [-webkit-text-stroke:0.5px_black]">
          {currentStreak}
        </span>
      </div>

      {countdown && (
        <span className="text-xs font-semibold tracking-wider text-slate-500 tabular-nums dark:text-slate-400">
          {countdown}
        </span>
      )}
    </div>
  );
}
