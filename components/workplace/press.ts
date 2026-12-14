"use client";

import { useRef } from "react";
import type { ThreeEvent } from "@react-three/fiber";

export function usePress(action: () => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  return {
    onPointerDown(event: ThreeEvent<PointerEvent>) {
      start.current = { x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, t: performance.now() };
    },
    onPointerUp(event: ThreeEvent<PointerEvent>) {
      const origin = start.current;
      start.current = null;
      if (!origin) return;
      const moved = Math.hypot(event.nativeEvent.clientX - origin.x, event.nativeEvent.clientY - origin.y);
      if (moved >= 5 || performance.now() - origin.t >= 300) return;
      event.stopPropagation();
      action();
    },
  };
}
