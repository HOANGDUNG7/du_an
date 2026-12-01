export const readJSON = (key, fallback) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};
export const writeJSON = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* bỏ qua khi trình duyệt chặn localStorage */
  }
};
export const removeKey = (key) => {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* bỏ qua */
  }
};
