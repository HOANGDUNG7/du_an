// Quản lý các bảng trượt/hộp thoại dùng chung: tìm kiếm, giỏ hàng, menu danh mục (mobile).
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const UICtx = createContext({ panel: null, openPanel: () => {}, closePanel: () => {} });
export const useUI = () => useContext(UICtx);

export function UIProvider({ children }) {
  const [panel, setPanel] = useState(null);
  const openPanel = useCallback((name) => setPanel(name), []);
  const closePanel = useCallback(() => setPanel(null), []);

  useEffect(() => {
    document.body.style.overflow = panel ? 'hidden' : '';
    const onKey = (e) => {
      if (e.key === 'Escape') setPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [panel]);

  const value = useMemo(() => ({ panel, openPanel, closePanel }), [panel, openPanel, closePanel]);
  return <UICtx.Provider value={value}>{children}</UICtx.Provider>;
}
