interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
  };
}

export function isNativePlatform(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const nativeDetector = (window as CapacitorWindow).Capacitor?.isNativePlatform;
  if (typeof nativeDetector !== 'function') {
    return false;
  }

  try {
    return Boolean(nativeDetector());
  } catch {
    return false;
  }
}
