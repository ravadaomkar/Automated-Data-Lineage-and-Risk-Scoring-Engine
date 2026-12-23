import { useCallback, useEffect, useRef, useState } from "react";
import { API_CONFIG } from "@/config/api";

export type WsStatus = "connecting" | "open" | "closed";

export function useWebSocket({
  onMessage,
  enabled = true,
}: {
  onMessage: (data: unknown) => void;
  enabled?: boolean;
}) {
  const [status, setStatus] = useState<WsStatus>("closed");
  const wsRef = useRef<WebSocket | null>(null);
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    let cancelled = false;
    let timer: number | undefined;
    let attempt = 0;

    const connect = () => {
      if (cancelled) return;
      setStatus("connecting");
      const socket = new WebSocket(`${API_CONFIG.WS_URL}/stream`);
      wsRef.current = socket;

      socket.onopen = () => {
        if (cancelled) return socket.close();
        attempt = 0;
        setStatus("open");
      };
      socket.onmessage = (event) => {
        try {
          onMessageRef.current(JSON.parse(event.data));
        } catch {
          // ignore malformed frames
        }
      };
      socket.onerror = () => socket.close();
      socket.onclose = () => {
        wsRef.current = null;
        if (cancelled) return;
        setStatus("closed");
        timer = window.setTimeout(connect, Math.min(10000, 1000 * 2 ** attempt++));
      };
    };

    connect();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      wsRef.current?.close();
    };
  }, [enabled]);

  const sendJson = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  return { status, sendJson };
}
