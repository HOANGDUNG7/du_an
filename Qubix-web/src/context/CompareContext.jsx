import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { readJSON, writeJSON } from '../lib/storage.js';
import { useCatalog } from './CatalogContext.jsx';
import { useToast } from './ToastContext.jsx';

const STORAGE_KEY = 'qubix.compare';
const MAX_COMPARE = 3;

const EMPTY_STATE = { categorySlug: null, categoryName: '', items: [] };

const CompareCtx = createContext(null);
export const useCompare = () => useContext(CompareCtx);

function toCompareItem(product) {
  return {
    slug: product.slug,
    name: product.name,
    thumbnailUrl: product.thumbnailUrl || product.images?.[0]?.url || null,
    categorySlug: product.categorySlug || product.category?.slug || '',
    parentCategorySlug: product.parentCategorySlug || product.parentCategory?.slug || null,
    minPrice: product.minPrice ?? null,
    minListPrice: product.minListPrice ?? null,
    brandName: product.brandName || product.brand?.name || '',
  };
}

export function rootCategoryOf(product) {
  return product?.parentCategorySlug || product?.parentCategory?.slug || product?.categorySlug || product?.category?.slug || '';
}

export function CompareProvider({ children }) {
  const { find } = useCatalog();
  const toast = useToast();

  const [state, setState] = useState(() => {
    const saved = readJSON(STORAGE_KEY, EMPTY_STATE);
    if (!saved || !Array.isArray(saved.items)) return EMPTY_STATE;
    return {
      categorySlug: saved.categorySlug || null,
      categoryName: saved.categoryName || '',
      items: saved.items.slice(0, MAX_COMPARE),
    };
  });
  const [collapsed, setCollapsed] = useState(false);
  const [switchPrompt, setSwitchPrompt] = useState(null);
  const [pickerState, setPickerState] = useState({ open: false, replaceSlug: null, onPicked: null });

  useEffect(() => {
    writeJSON(STORAGE_KEY, state);
  }, [state]);

  const labelForCategory = useCallback(
    (slug) => {
      if (!slug) return 'sản phẩm';
      const found = find?.(slug);
      return found?.name || slug;
    },
    [find]
  );

  const isInCompare = useCallback(
    (slug) => state.items.some((i) => i.slug === slug),
    [state.items]
  );

  const removeItem = useCallback((slug) => {
    setState((prev) => {
      const nextItems = prev.items.filter((i) => i.slug !== slug);
      if (!nextItems.length) return EMPTY_STATE;
      return { ...prev, items: nextItems };
    });
  }, []);

  const clearAll = useCallback(() => {
    setState(EMPTY_STATE);
    setCollapsed(false);
  }, []);

  const replaceItem = useCallback(
    (oldSlug, nextProduct) => {
      const item = toCompareItem(nextProduct);
      const rootSlug = rootCategoryOf(nextProduct);
      setState((prev) => {
        if (prev.items.some((i) => i.slug === item.slug && i.slug !== oldSlug)) {
          toast?.('Sản phẩm này đã có trong danh sách so sánh.');
          return prev;
        }
        const idx = prev.items.findIndex((i) => i.slug === oldSlug);
        const nextItems =
          idx >= 0
            ? prev.items.map((i, k) => (k === idx ? item : i))
            : [...prev.items, item].slice(0, MAX_COMPARE);
        return {
          categorySlug: prev.categorySlug || rootSlug || null,
          categoryName: prev.categoryName || labelForCategory(rootSlug),
          items: nextItems,
        };
      });
    },
    [labelForCategory, toast]
  );

  const toggleCompare = useCallback(
    (product) => {
      if (!product?.slug) return;
      if (state.items.some((i) => i.slug === product.slug)) {
        removeItem(product.slug);
        toast?.(`Đã gỡ ${product.name} khỏi danh sách so sánh.`);
        return;
      }
      const nextRoot = rootCategoryOf(product);
      const nextLabel = labelForCategory(nextRoot);
      if (state.items.length > 0 && state.categorySlug && nextRoot && state.categorySlug !== nextRoot) {
        setSwitchPrompt({
          currentName: state.categoryName || labelForCategory(state.categorySlug),
          nextName: nextLabel,
          nextRoot,
          product,
        });
        return;
      }
      if (state.items.length >= MAX_COMPARE) {
        toast?.(`Chỉ so sánh tối đa ${MAX_COMPARE} sản phẩm cùng lúc.`, 'error');
        return;
      }
      setCollapsed(false);
      setState((prev) => ({
        categorySlug: prev.categorySlug || nextRoot || null,
        categoryName: prev.categoryName || nextLabel,
        items: [...prev.items, toCompareItem(product)].slice(0, MAX_COMPARE),
      }));
      toast?.(`Đã thêm ${product.name} vào so sánh.`);
    },
    [state, removeItem, labelForCategory, toast]
  );

  const confirmSwitchCategory = useCallback(() => {
    if (!switchPrompt) return;
    const { product, nextRoot, nextName } = switchPrompt;
    setCollapsed(false);
    setState({
      categorySlug: nextRoot || null,
      categoryName: nextName,
      items: [toCompareItem(product)],
    });
    setSwitchPrompt(null);
    toast?.(`Đã chuyển sang so sánh ${nextName} với ${product.name}.`);
  }, [switchPrompt, toast]);

  const cancelSwitchCategory = useCallback(() => setSwitchPrompt(null), []);

  const openPicker = useCallback((replaceSlug = null, onPicked = null) => {
    setPickerState({ open: true, replaceSlug, onPicked });
  }, []);

  const closePicker = useCallback(() => {
    setPickerState({ open: false, replaceSlug: null, onPicked: null });
  }, []);

  const syncFromDetails = useCallback(
    (details) => {
      if (!Array.isArray(details) || !details.length) return;
      const rootSlug = rootCategoryOf(details[0]);
      setState({
        categorySlug: rootSlug || null,
        categoryName: labelForCategory(rootSlug),
        items: details.slice(0, MAX_COMPARE).map(toCompareItem),
      });
    },
    [labelForCategory]
  );

  const value = useMemo(
    () => ({
      items: state.items,
      categorySlug: state.categorySlug,
      categoryName: state.categoryName,
      collapsed,
      setCollapsed,
      isInCompare,
      toggleCompare,
      removeItem,
      replaceItem,
      clearAll,
      switchPrompt,
      confirmSwitchCategory,
      cancelSwitchCategory,
      pickerState,
      openPicker,
      closePicker,
      syncFromDetails,
      maxItems: MAX_COMPARE,
    }),
    [
      state,
      collapsed,
      isInCompare,
      toggleCompare,
      removeItem,
      replaceItem,
      clearAll,
      switchPrompt,
      confirmSwitchCategory,
      cancelSwitchCategory,
      pickerState,
      openPicker,
      closePicker,
      syncFromDetails,
    ]
  );

  return <CompareCtx.Provider value={value}>{children}</CompareCtx.Provider>;
}
