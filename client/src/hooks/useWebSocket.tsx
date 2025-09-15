import { useEffect, useState, useRef } from 'react';

export function useWebSocket() {
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 5;
  const reconnectDelay = useRef(1000);

  useEffect(() => {
    const connect = () => {
      try {
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const wsUrl = `${protocol}//${window.location.host}/ws`;
        
        const ws = new WebSocket(wsUrl);
        
        ws.onopen = () => {
          console.log('WebSocket connected');
          setIsConnected(true);
          setSocket(ws);
          reconnectAttempts.current = 0;
          reconnectDelay.current = 1000;
        };
        
        ws.onclose = () => {
          console.log('WebSocket disconnected');
          setIsConnected(false);
          setSocket(null);
          
          // Attempt to reconnect
          if (reconnectAttempts.current < maxReconnectAttempts) {
            setTimeout(() => {
              console.log(`Reconnecting WebSocket (attempt ${reconnectAttempts.current + 1})`);
              reconnectAttempts.current++;
              reconnectDelay.current *= 2; // Exponential backoff
              connect();
            }, reconnectDelay.current);
          } else {
            console.error('Max WebSocket reconnection attempts reached');
          }
        };
        
        ws.onerror = (error) => {
          console.error('WebSocket error:', error);
        };
        
        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            console.log('WebSocket message received:', data);
          } catch (error) {
            console.error('Failed to parse WebSocket message:', error);
          }
        };
        
      } catch (error) {
        console.error('Failed to create WebSocket connection:', error);
      }
    };

    connect();

    return () => {
      if (socket) {
        socket.close();
      }
    };
  }, []);

  return socket;
}
