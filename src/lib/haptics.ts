/**
 * Lightweight native-first haptic feedback helper.
 * Uses Capacitor Android's QiraahAndroid bridge when running inside the APK,
 * falling back to Web Vibration API on supported mobile browsers.
 */
export function triggerHapticTick(durationMs = 5): void {
  if (typeof window === "undefined") return;
  const androidBridge = (
    window as unknown as {
      QiraahAndroid?: { tickHaptic?: () => void };
    }
  ).QiraahAndroid;

  if (androidBridge?.tickHaptic) {
    androidBridge.tickHaptic();
    return;
  }

  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // Ignore unsupported environments
    }
  }
}
