import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = 'http://localhost:4000';

export function useSocket() {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    socketRef.current = io(SOCKET_URL, { transports: ['websocket'] });
    socketRef.current.on('connect', () => setConnected(true));
    socketRef.current.on('disconnect', () => setConnected(false));
    return () => { socketRef.current?.disconnect(); };
  }, []);

  function on(event, cb) {
    socketRef.current?.on(event, cb);
    return () => socketRef.current?.off(event, cb);
  }

  function off(event, cb) {
    socketRef.current?.off(event, cb);
  }

  return { connected, on, off, socket: socketRef.current };
}
