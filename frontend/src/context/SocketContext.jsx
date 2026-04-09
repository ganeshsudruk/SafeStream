import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const socketRef = useRef(null);
  const [processingEvents, setProcessingEvents] = useState({});
  // processingEvents: { [videoId]: { stage, progress, message, classification?, error? } }

  useEffect(() => {
    if (!user) {
      if (socketRef.current) { socketRef.current.disconnect(); socketRef.current = null; }
      return;
    }

    // Connect to backend (proxied via Vite)
    const socket = io('/', { withCredentials: true, transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('🔌 Socket connected:', socket.id);
      socket.emit('join', user.id);
    });

    // Real-time progress events
    socket.on('processing_progress', ({ videoId, stage, progress, message }) => {
      setProcessingEvents((prev) => ({
        ...prev,
        [videoId]: { stage, progress, message, status: 'processing' },
      }));
    });

    socket.on('processing_complete', ({ videoId, classification, score, reasons }) => {
      setProcessingEvents((prev) => ({
        ...prev,
        [videoId]: { progress: 100, message: 'Analysis complete', classification, score, reasons, status: 'completed' },
      }));
    });

    socket.on('processing_error', ({ videoId, error }) => {
      setProcessingEvents((prev) => ({
        ...prev,
        [videoId]: { progress: 0, message: error, status: 'failed' },
      }));
    });

    socket.on('disconnect', () => console.log('🔌 Socket disconnected'));

    return () => { socket.disconnect(); socketRef.current = null; };
  }, [user]);

  const clearEvent = (videoId) => {
    setProcessingEvents((prev) => { const n = { ...prev }; delete n[videoId]; return n; });
  };

  return (
    <SocketContext.Provider value={{ socket: socketRef.current, processingEvents, clearEvent }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within SocketProvider');
  return ctx;
};
