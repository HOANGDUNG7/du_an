// Giỏ hàng theo đúng tài liệu yêu cầu:
//  - Khách chưa đăng nhập: giỏ tạm trong localStorage, giá và tồn kho được máy chủ tính lại (POST /cart/validate).
//  - Đã đăng nhập: giỏ lưu ở máy chủ; khi đăng nhập, giỏ tạm được gộp vào giỏ tài khoản (POST /cart/merge).
//  - Giỏ hàng KHÔNG giữ tồn kho; tồn kho chỉ bị trừ khi đặt hàng thành công.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/index.js';
import { readJSON, removeKey, writeJSON } from '../lib/storage.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';

const GUEST_KEY = 'qubix.cart';
const CartCtx = createContext(null);
export const useCart = () => useContext(CartCtx);

const toStored = (lines) => lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity }));

export function sanitizeGuestItems(raw) {
  if (!Array.isArray(raw)) return [];
  const byVariant = new Map();
  for (const entry of raw) {
    const variantId = Number(entry?.variantId);
    const qty = Math.floor(Number(entry?.quantity));
    if (!Number.isInteger(variantId) || variantId <= 0 || !Number.isFinite(qty) || qty <= 0) continue;
    byVariant.set(variantId, Math.min(999, (byVariant.get(variantId) || 0) + qty));
  }
  return Array.from(byVariant, ([variantId, quantity]) => ({ variantId, quantity }));
}

export function CartProvider({ children }) {
  const { user, ready } = useAuth();
  const toast = useToast();
  const [lines, setLines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null); // null = chọn tất cả dòng còn hàng
  const busy = useRef(Promise.resolve());
  const linesRef = useRef([]);

  const apply = useCallback(
    (res, { guest }) => {
      let items = res.items || [];
      // Máy chủ trả số lượng khách yêu cầu; nếu vượt tồn kho thì hạ về mức còn bán được.
      const adjusted = items.filter((l) => l.available && l.quantity > l.stock);
      if (adjusted.length) {
        items = items.map((l) => (l.available && l.quantity > l.stock ? { ...l, quantity: l.stock } : l));
        toast(`Một số sản phẩm chỉ còn ${adjusted.map((l) => l.stock).join(', ')} chiếc nên số lượng đã được điều chỉnh.`);
        if (!guest) {
          adjusted.forEach((l) => {
            if (l.stock > 0 && api.cart?.setItem) {
              Promise.resolve(api.cart.setItem(l.variantId, l.stock)).catch(() => {});
            }
          });
        }
      }
      if (guest) writeJSON(GUEST_KEY, toStored(items));
      linesRef.current = items;
      setLines(items);
    },
    [toast]
  );

  // Nạp giỏ khi trạng thái đăng nhập thay đổi.
  useEffect(() => {
    if (!ready) return undefined;
    let live = true;
    setLoading(true);
    (async () => {
      try {
        if (user) {
          const rawGuest = readJSON(GUEST_KEY, []);
          const guestItems = sanitizeGuestItems(rawGuest);
          let res;
          if (guestItems.length) {
            try {
              res = await api.cart.merge(guestItems);
              removeKey(GUEST_KEY);
            } catch {
              removeKey(GUEST_KEY);
              res = await api.cart.get();
            }
          } else {
            if (Array.isArray(rawGuest) && rawGuest.length) removeKey(GUEST_KEY);
            res = await api.cart.get();
          }
          if (live) apply(res, { guest: false });
        } else {
          setSelected(null);
          const rawGuest = readJSON(GUEST_KEY, []);
          const guestItems = sanitizeGuestItems(rawGuest);
          if (!guestItems.length && Array.isArray(rawGuest) && rawGuest.length) removeKey(GUEST_KEY);
          const res = guestItems.length ? await api.cart.validate(guestItems) : { items: [] };
          if (live) apply(res, { guest: true });
        }
      } catch {
        if (live) setLines([]);
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [user, ready, apply]);

  // Hàng đợi tuần tự để các thao tác liên tiếp không ghi đè nhau.
  const enqueue = useCallback((task) => {
    busy.current = busy.current.then(task, task);
    return busy.current;
  }, []);

  const setQuantityImmediate = useCallback(
    async (variantId, quantity) => {
      try {
        if (user) {
          apply(quantity > 0 ? await api.cart.setItem(variantId, quantity) : await api.cart.removeItem(variantId), { guest: false });
        } else {
          const stored = readJSON(GUEST_KEY, []).filter((i) => i.variantId !== variantId);
          if (quantity > 0) stored.push({ variantId, quantity });
          apply(await api.cart.validate(stored), { guest: true });
        }
        return true;
      } catch (e) {
        toast(e.message || 'Không cập nhật được giỏ hàng.', 'error');
        return false;
      }
    },
    [user, apply, toast]
  );

  const setQuantity = useCallback(
    (variantId, quantity) => enqueue(() => setQuantityImmediate(variantId, quantity)),
    [enqueue, setQuantityImmediate]
  );

  const quantityOf = useCallback((variantId) => lines.find((l) => l.variantId === variantId)?.quantity || 0, [lines]);

  const add = useCallback(
    async (variantId, quantity = 1, name = 'sản phẩm') => {
      const added = await enqueue(async () => {
        const currentQty = linesRef.current.find((l) => l.variantId === variantId)?.quantity || 0;
        return setQuantityImmediate(variantId, currentQty + quantity);
      });
      if (added) {
        setSelected((prev) => (prev && !prev.includes(variantId) ? [...prev, variantId] : prev));
        toast(`Đã thêm ${name} vào giỏ`);
      }
      return added;
    },
    [enqueue, setQuantityImmediate, toast]
  );

  const remove = useCallback((variantId) => setQuantity(variantId, 0), [setQuantity]);

  const clearLocal = useCallback(() => {
    removeKey(GUEST_KEY);
    setLines([]);
  }, []);

  const refresh = useCallback(async () => {
    try {
      if (user) apply(await api.cart.get(), { guest: false });
      else {
        const stored = readJSON(GUEST_KEY, []);
        apply(stored.length ? await api.cart.validate(stored) : { items: [] }, { guest: true });
      }
    } catch {
      /* giữ nguyên giỏ hiện có */
    }
  }, [user, apply]);

  const buyable = useMemo(() => lines.filter((l) => l.available), [lines]);
  const selectedIds = useMemo(() => (selected ? selected.filter((id) => buyable.some((l) => l.variantId === id)) : buyable.map((l) => l.variantId)), [selected, buyable]);
  const selectedLines = useMemo(() => buyable.filter((l) => selectedIds.includes(l.variantId)), [buyable, selectedIds]);

  const value = useMemo(
    () => ({
      lines,
      loading,
      count: lines.reduce((s, l) => s + (l.available ? l.quantity : 0), 0),
      subtotal: buyable.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
      selectedIds,
      selectedLines,
      selectedSubtotal: selectedLines.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
      setSelected,
      add,
      setQuantity,
      remove,
      quantityOf,
      refresh,
      clearLocal,
    }),
    [lines, loading, buyable, selectedIds, selectedLines, add, setQuantity, remove, quantityOf, refresh, clearLocal]
  );

  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}
