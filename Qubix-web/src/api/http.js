// Lớp gọi HTTP tới Spring Boot: gắn JWT, chuẩn hóa lỗi, tự báo khi token hết hạn.
const BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'qubix.token';
const REFRESH_TOKEN_KEY = 'qubix.refresh_token';

let unauthorizedNotified = false;

export const tokenStore = {
  get: () => {
    try {
      return window.localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (token) => {
    try {
      if (token) {
        unauthorizedNotified = false;
        window.localStorage.setItem(TOKEN_KEY, token);
      } else {
        window.localStorage.removeItem(TOKEN_KEY);
      }
    } catch {
      /* bỏ qua */
    }
  },
  getRefresh: () => {
    try {
      return window.localStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  },
  setRefresh: (refreshToken) => {
    try {
      if (refreshToken) window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
      else window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      /* bỏ qua */
    }
  },
  clear: () => {
    try {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      /* bỏ qua */
    }
  },
};

export class ApiError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = extra.code;
    this.fieldErrors = extra.fieldErrors || {};
    this.details = extra.details ?? null; // toàn bộ body lỗi, ví dụ { items: [...] } khi hết hàng
  }
}

const DEFAULT_MESSAGES = {
  400: 'Dữ liệu gửi lên chưa hợp lệ.',
  401: 'Bạn cần đăng nhập để tiếp tục.',
  403: 'Bạn không có quyền thực hiện thao tác này.',
  404: 'Không tìm thấy dữ liệu yêu cầu.',
  409: 'Dữ liệu đã thay đổi, vui lòng tải lại và thử lại.',
  422: 'Dữ liệu gửi lên chưa hợp lệ.',
  500: 'Máy chủ đang gặp lỗi. Vui lòng thử lại sau.',
};

// Hỗ trợ ba dạng lỗi thường gặp ở Spring Boot:
//  { errors: { email: "..." } }
//  { errors: [{ field, message }] }
//  { fieldErrors: [{ field, defaultMessage }] }
function readFieldErrors(data) {
  const out = {};
  if (!data || typeof data !== 'object') return out;
  const list = data.errors ?? data.fieldErrors;
  if (Array.isArray(list)) {
    list.forEach((e) => {
      if (e && e.field) out[e.field] = e.message || e.defaultMessage || 'Giá trị không hợp lệ';
    });
  } else if (list && typeof list === 'object') {
    Object.entries(list).forEach(([k, v]) => {
      out[k] = Array.isArray(v) ? v[0] : String(v);
    });
  }
  return out;
}

function toError(status, data) {
  const message =
    (data && typeof data === 'object' && (data.message || data.detail || data.error)) ||
    (typeof data === 'string' && data.length < 200 ? data : '') ||
    DEFAULT_MESSAGES[status] ||
    'Đã có lỗi xảy ra. Vui lòng thử lại.';
  return new ApiError(status, message, {
    code: data && typeof data === 'object' ? data.code : undefined,
    fieldErrors: readFieldErrors(data),
    details: data && typeof data === 'object' ? data : null,
  });
}

function buildUrl(path, params) {
  const url = `${BASE}${path.startsWith('/') ? path : `/${path}`}`;
  if (!params) return url;
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    if (Array.isArray(value)) value.forEach((v) => sp.append(key, v));
    else sp.append(key, value);
  });
  const qs = sp.toString();
  return qs ? `${url}?${qs}` : url;
}

function notifyAdminMutation(path, method, tone, errorMessage = '') {
  if (!path.startsWith('/admin/') || method === 'GET') return;

  const endpoint = path.split('?')[0];
  let message = errorMessage;
  if (tone === 'success') {
    if (/\/home-content\/items\/\d+\/image$/.test(endpoint)) message = 'Đã tải ảnh nội dung trang chủ lên.';
    else if (/\/home-content\/items$/.test(endpoint)) message = 'Đã thêm nội dung trang chủ.';
    else if (/\/home-content\/items\/\d+$/.test(endpoint)) message = method === 'DELETE' ? 'Đã xóa nội dung trang chủ.' : 'Đã cập nhật nội dung trang chủ.';
    else if (/\/home-layout$/.test(endpoint)) message = 'Đã lưu bố cục trang chủ.';
    else if (/\/home-product-groups\/\d+$/.test(endpoint)) message = method === 'DELETE' ? 'Đã xóa nhóm sản phẩm trang chủ.' : 'Đã cập nhật nhóm sản phẩm trang chủ.';
    else if (/\/home-product-groups$/.test(endpoint)) message = 'Đã tạo nhóm sản phẩm trang chủ.';
    else if (/\/categories\/\d+\/status$/.test(endpoint)) message = 'Đã cập nhật trạng thái danh mục.';
    else if (/\/categories\/\d+$/.test(endpoint)) message = method === 'DELETE' ? 'Đã xóa danh mục.' : 'Đã cập nhật danh mục.';
    else if (/\/categories$/.test(endpoint)) message = 'Đã thêm danh mục.';
    else if (/\/brands\/\d+\/logo$/.test(endpoint)) message = method === 'DELETE' ? 'Đã gỡ logo thương hiệu.' : 'Đã tải logo thương hiệu lên.';
    else if (/\/brands\/\d+\/status$/.test(endpoint)) message = 'Đã cập nhật trạng thái thương hiệu.';
    else if (/\/brands\/\d+$/.test(endpoint)) message = method === 'DELETE' ? 'Đã xóa thương hiệu.' : 'Đã cập nhật thương hiệu.';
    else if (/\/brands$/.test(endpoint)) message = 'Đã thêm thương hiệu.';
    else if (/\/products\/\d+\/attribute-values\/\d+\/images\/order$/.test(endpoint)) message = 'Đã cập nhật thứ tự ảnh thuộc tính.';
    else if (/\/products\/\d+\/attribute-values\/\d+\/images(?:\/\d+)?$/.test(endpoint)) message = method === 'DELETE' ? 'Đã gỡ ảnh thuộc tính.' : 'Đã tải ảnh thuộc tính lên.';
    else if (/\/products\/\d+\/attributes\/[^/]+\/values\/order$/.test(endpoint)) message = 'Đã cập nhật thứ tự giá trị thuộc tính.';
    else if (/\/products\/\d+\/attributes\/[^/]+\/values(?:\/\d+)?$/.test(endpoint)) message = method === 'DELETE' ? 'Đã xóa giá trị thuộc tính.' : method === 'POST' ? 'Đã thêm giá trị thuộc tính.' : 'Đã cập nhật giá trị thuộc tính.';
    else if (/\/products\/\d+\/attributes\/order$/.test(endpoint)) message = 'Đã cập nhật thứ tự nhóm thuộc tính.';
    else if (/\/products\/\d+\/attributes(?:\/[^/]+)?$/.test(endpoint)) message = method === 'DELETE' ? 'Đã xóa nhóm thuộc tính.' : method === 'POST' ? 'Đã thêm nhóm thuộc tính.' : 'Đã cập nhật nhóm thuộc tính.';
    else if (/\/products\/\d+\/images\/\d+\/primary$/.test(endpoint)) message = 'Đã đặt ảnh chính cho sản phẩm.';
    else if (/\/products\/\d+\/images(?:\/\d+)?$/.test(endpoint)) message = method === 'DELETE' ? 'Đã xóa ảnh sản phẩm.' : 'Đã tải ảnh sản phẩm lên.';
    else if (/\/products\/\d+\/variants(?:\/bulk)?$/.test(endpoint)) message = 'Đã thêm phiên bản sản phẩm.';
    else if (/\/products\/\d+\/status$/.test(endpoint)) message = 'Đã cập nhật trạng thái sản phẩm.';
    else if (/\/products\/\d+$/.test(endpoint)) message = method === 'DELETE' ? 'Đã xóa sản phẩm.' : 'Đã cập nhật sản phẩm.';
    else if (/\/products$/.test(endpoint)) message = 'Đã thêm sản phẩm.';
    else if (/\/variants\/\d+\/color-images/.test(endpoint)) message = method === 'DELETE' ? 'Đã gỡ ảnh màu.' : 'Đã tải ảnh màu lên.';
    else if (/\/variants\/\d+\/image$/.test(endpoint)) message = method === 'DELETE' ? 'Đã gỡ ảnh riêng của phiên bản.' : 'Đã tải ảnh phiên bản lên.';
    else if (/\/variants\/\d+\/status$/.test(endpoint)) message = 'Đã cập nhật trạng thái phiên bản.';
    else if (/\/variants\/\d+$/.test(endpoint)) message = method === 'DELETE' ? 'Đã xóa phiên bản.' : 'Đã cập nhật phiên bản.';
    else if (/\/inventory\/variants\/\d+\/threshold$/.test(endpoint)) message = 'Đã cập nhật ngưỡng cảnh báo tồn kho.';
    else if (/\/inventory\/variants\/\d+\/(?:adjust|stocktake)$/.test(endpoint)) message = 'Đã cập nhật tồn kho.';
    else if (/\/orders\/\d+\/transition$/.test(endpoint)) message = 'Đã cập nhật trạng thái đơn hàng.';
    else if (/\/orders\/\d+\/confirm-payment$/.test(endpoint)) message = 'Đã xác nhận thanh toán.';
    else if (/\/orders\/\d+\/refund\/complete$/.test(endpoint)) message = 'Đã xác nhận hoàn tiền.';
    else if (/\/orders\/\d+\/notes$/.test(endpoint)) message = 'Đã thêm ghi chú đơn hàng.';
    else if (/\/users\/admins$/.test(endpoint)) message = 'Đã tạo tài khoản quản trị.';
    else if (/\/users\/\d+\/role$/.test(endpoint)) message = 'Đã cập nhật phân quyền tài khoản.';
    else if (/\/users\/\d+\/(?:lock|unlock)$/.test(endpoint)) message = 'Đã cập nhật trạng thái tài khoản.';
    else if (/\/reviews\/\d+$/.test(endpoint)) message = 'Đã xóa đánh giá sản phẩm.';
    else if (/\/vouchers\/\d+\/active$/.test(endpoint)) message = 'Đã cập nhật trạng thái mã giảm giá.';
    else if (/\/vouchers\/\d+$/.test(endpoint)) message = method === 'DELETE' ? 'Đã xóa mã giảm giá.' : 'Đã cập nhật mã giảm giá.';
    else if (/\/vouchers$/.test(endpoint)) message = 'Đã tạo mã giảm giá mới.';
    else if (/\/settings\/logo$/.test(endpoint)) message = method === 'DELETE' ? 'Đã gỡ logo cửa hàng.' : 'Đã tải logo cửa hàng lên.';
    else if (/\/settings$/.test(endpoint)) message = 'Đã lưu cài đặt cửa hàng.';
    else message = 'Thao tác đã hoàn tất.';
  }

  if (message) {
    window.dispatchEvent(new CustomEvent('qubix:toast', { detail: { text: message, tone } }));
  }
}

let refreshPromise = null;

async function tryRefreshAccessToken() {
  const refreshToken = tokenStore.getRefresh?.();
  if (!refreshToken) return null;
  if (!refreshPromise) {
    refreshPromise = fetch(buildUrl('/auth/refresh'), {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        if (!data?.token) return null;
        tokenStore.set(data.token);
        if (data.refreshToken) tokenStore.setRefresh?.(data.refreshToken);
        return data.token;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function request(path, { method = 'GET', params, body, headers: extraHeaders, auth = true, signal, _retried = false } = {}) {
  const headers = { Accept: 'application/json', ...(extraHeaders || {}) };
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(buildUrl(path, params), {
      method,
      headers,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    const error = new ApiError(0, 'Không kết nối được máy chủ. Vui lòng kiểm tra mạng hoặc thử lại sau.');
    notifyAdminMutation(path, method, 'error', error.message);
    throw error;
  }

  if (res.status === 401 && auth && token && !_retried && path !== '/auth/refresh') {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      return request(path, { method, params, body, headers: extraHeaders, auth, signal, _retried: true });
    }
  }

  if (res.status === 204) {
    notifyAdminMutation(path, method, 'success');
    return null;
  }
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    if (res.status === 401 && auth && token && !unauthorizedNotified) {
      unauthorizedNotified = true;
      tokenStore.clear();
      window.dispatchEvent(new Event('qubix:unauthorized'));
    }
    const error = toError(res.status, data);
    const fieldDetails = [...new Set(Object.values(error.fieldErrors))];
    const errorMessage = fieldDetails.length
      ? `${error.message} ${fieldDetails.join(' ')}`
      : error.message;
    notifyAdminMutation(path, method, 'error', errorMessage);
    throw error;
  }
  notifyAdminMutation(path, method, 'success');
  return data;
}

export async function downloadFile(path, { params, filename = 'export.xlsx', _retried = false } = {}) {
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(buildUrl(path, params), { method: 'GET', headers });
  if (res.status === 401 && token && !_retried) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) return downloadFile(path, { params, filename, _retried: true });
  }
  if (!res.ok) {
    let data = null;
    try {
      const text = await res.text();
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (res.status === 404) {
      throw new ApiError(404, 'Không tìm thấy API xuất Excel. Hãy khởi động lại Backend để nạp bản mới nhất.');
    }
    throw toError(res.status, data);
  }
  const cd = res.headers.get('Content-Disposition') || '';
  const match = cd.match(/filename="?([^";]+)"?/i);
  const resolvedName = match?.[1] || filename;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = resolvedName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return resolvedName;
}
