import { useEffect, useState } from "react";
import { ref, onValue } from "firebase/database";
import { useConfigProvider } from "../Provider/ConfigProvider";

export function useServerTime() {
  const { realtimeDb } = useConfigProvider();
  const [serverTime, setServerTime] = useState(() => new Date());

  useEffect(() => {
    const offsetRef = ref(realtimeDb, ".info/serverTimeOffset");
    const unsubscribe = onValue(offsetRef, (snap) => {
      const offset = snap.val() || 0;
      const estimatedServerTime = Date.now() + offset;
      setServerTime(new Date(estimatedServerTime));
    });

    return () => unsubscribe();
  }, []);

  return serverTime;
}
