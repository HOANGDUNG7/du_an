import { useEffect, useRef, useState } from 'react';

// useAsync(() => api.catalog.product(slug), [slug])
// keepPrevious: giữ dữ liệu cũ trong lúc tải trang mới (dùng cho phân trang, lọc).
export function useAsync(fn, deps, { keepPrevious = false } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    setState((s) => ({ data: keepPrevious ? s.data : null, error: null, loading: true }));
    Promise.resolve()
      .then(() => fnRef.current())
      .then(
        (data) => live && setState({ data, error: null, loading: false }),
        (error) => live && setState({ data: null, error, loading: false })
      );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  return { ...state, reload: () => setTick((t) => t + 1) };
}
