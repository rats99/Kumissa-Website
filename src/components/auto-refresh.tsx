"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Re-fetches the page a few times — used while a payment is still being confirmed. */
export function AutoRefresh({ everyMs = 4000, times = 15 }: { everyMs?: number; times?: number }) {
  const router = useRouter();
  const [left, setLeft] = useState(times);
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => {
      router.refresh();
      setLeft((n) => n - 1);
    }, everyMs);
    return () => clearTimeout(timer);
  }, [left, everyMs, router]);
  return null;
}
