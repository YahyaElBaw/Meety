import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export function usePwaUpdate() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const updateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(
    null,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true);
        setDismissed(false);
      },
    });
    updateFnRef.current = updateSW;
  }, []);

  const applyUpdate = useCallback(() => {
    if (updateFnRef.current) {
      void updateFnRef.current(true);
    }
  }, []);

  const dismissUpdate = useCallback(() => {
    setDismissed(true);
  }, []);

  return {
    updateReady: needRefresh && !dismissed,
    applyUpdate,
    dismissUpdate,
  };
}
