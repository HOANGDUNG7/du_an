// Tải một lần: cấu hình công khai (phí ship, ngưỡng miễn phí...), cây danh mục và thương hiệu.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { storefrontCategories } from '../lib/storefrontCategories.js';

const FALLBACK_CONFIG = {
  storeName: 'Qubix',
  shippingFee: 30000,
  freeShippingThreshold: 500000,
  bankTransferDeadlineHours: 24,
  minPasswordLength: 8,
  bank: null,
};

function normalizeBrandConfig(cfg) {
  if (!cfg) return {};
  const next = { ...cfg };
  if (!next.storeName || /novatek/i.test(next.storeName.trim())) {
    next.storeName = 'Qubix';
  }
  if (next.email && /novatek/i.test(next.email.trim())) {
    next.email = next.email.replace(/@novatek\.(example|vn|com)$/i, '@qubix.vn');
    if (/novatek/i.test(next.email)) next.email = 'cskh@qubix.vn';
  }
  if (next.email && /\(cập nhật\)/i.test(next.email)) {
    next.email = '';
  }
  if (next.hotline && /\(cập nhật\)/i.test(next.hotline)) {
    next.hotline = '';
  }
  if (next.address) {
    if (/\(cập nhật\)/i.test(next.address)) {
      next.address = '';
    } else if (/novatek/i.test(next.address)) {
      next.address = next.address.replace(/novatek/gi, 'Qubix');
    }
  }
  return next;
}

const CatalogCtx = createContext({
  config: FALLBACK_CONFIG,
  categories: [],
  loading: true,
  error: null,
  flat: [],
  find: () => null,
  reloadConfig: () => Promise.resolve(),
});
export const useCatalog = () => useContext(CatalogCtx);

export function CatalogProvider({ children }) {
  const [state, setState] = useState({ config: FALLBACK_CONFIG, categories: [], loading: true, error: null });

  const reloadConfig = React.useCallback(async () => {
    try {
      const config = await api.config.get();
      setState((s) => ({ ...s, config: { ...FALLBACK_CONFIG, ...normalizeBrandConfig(config) } }));
    } catch {
      /* giữ nguyên cấu hình hiện có */
    }
  }, []);

  useEffect(() => {
    let live = true;
    Promise.all([api.config.get().catch(() => FALLBACK_CONFIG), api.catalog.categories()])
      .then(([config, categories]) => live && setState({ config: { ...FALLBACK_CONFIG, ...normalizeBrandConfig(config) }, categories, loading: false, error: null }))
      .catch((error) => live && setState((s) => ({ ...s, loading: false, error })));
    return () => {
      live = false;
    };
  }, []);

  const value = useMemo(() => {
    const categories = storefrontCategories(state.categories);
    const flat = categories.flatMap((c) => [{ ...c, parent: null }, ...(c.children || []).map((ch) => ({ ...ch, parent: c }))]);
    return { ...state, categories, flat, find: (slug) => flat.find((c) => c.slug === slug) || null, reloadConfig };
  }, [state, reloadConfig]);

  return <CatalogCtx.Provider value={value}>{children}</CatalogCtx.Provider>;
}
