import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ToastCtx = createContext({ toast: () => {} });
export const useToast = () => useContext(ToastCtx).toast;

export function ToastProvider({ children }) {
  const [message, setMessage] = useState(null);
  const timer = useRef(null);

  const toast = useCallback((text, tone = 'default') => {
    setMessage({ text, tone, id: Date.now() });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), 3200);
  }, []);

  useEffect(() => {
    const showToast = (event) => {
      const { text, tone } = event.detail || {};
      if (text) toast(text, tone);
    };
    window.addEventListener('qubix:toast', showToast);
    return () => {
      window.removeEventListener('qubix:toast', showToast);
      window.clearTimeout(timer.current);
    };
  }, [toast]);
  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastCtx.Provider value={value}>
      {children}
      {message && (
        <div
          className={`toast${message.tone === 'error' ? ' toast-error' : ''}`}
          role={message.tone === 'error' ? 'alert' : 'status'}
          aria-live={message.tone === 'error' ? 'assertive' : 'polite'}
          key={message.id}
        >
          {message.text}
        </div>
      )}
    </ToastCtx.Provider>
  );
}
