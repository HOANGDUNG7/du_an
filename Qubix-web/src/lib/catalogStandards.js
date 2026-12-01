// Bộ quy chuẩn quản trị sản phẩm, biến thể và thông số kỹ thuật cho Qubix
// Mô hình bán lẻ công nghệ: tách riêng sản phẩm khi khác cấu hình phần cứng (CPU/RAM/SSD),
// chỉ gom biến thể cho thuộc tính ngoại hình / cảm giác bấm (Màu sắc, Switch, Kích cỡ).

export const QUBIX_SKU_REGEX = /^[A-Z0-9-]{3,50}$/;

function stripDiacritics(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function normKey(str) {
  return stripDiacritics(str).trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Khung thông số kỹ thuật chuẩn cho 4 nhóm danh mục chính của Qubix */
export const SPEC_TEMPLATES_BY_CATEGORY = {
  laptop: [
    { name: 'CPU', placeholder: 'Core Ultra 5 225H' },
    { name: 'Card đồ họa', placeholder: 'RTX 4060 8GB' },
    { name: 'Dung lượng RAM', placeholder: '16GB' },
    { name: 'Loại RAM', placeholder: 'DDR5' },
    { name: 'Ổ cứng', placeholder: '512GB' },
    { name: 'Màn hình', placeholder: '15.6 inch FHD 144Hz' },
    { name: 'Trọng lượng', placeholder: '2.3 kg' },
  ],
  keyboard: [
    { name: 'Layout', placeholder: '75% (82 phím)' },
    { name: 'Kết nối', placeholder: '3 mode (Type-C / 2.4GHz / Bluetooth)' },
    { name: 'Hot-swap', placeholder: 'Có (5-pin)' },
    { name: 'Đèn nền', placeholder: 'RGB 16.8 triệu màu' },
    { name: 'Keycap', placeholder: 'PBT Double-shot' },
  ],
  mouse: [
    { name: 'Kết nối', placeholder: 'Không dây 2.4GHz / Type-C' },
    { name: 'Cảm biến', placeholder: 'PixArt PAW3395' },
    { name: 'DPI tối đa', placeholder: '26000 DPI' },
    { name: 'Trọng lượng', placeholder: '58 g' },
    { name: 'Pin', placeholder: 'Lên đến 80 giờ' },
  ],
  accessory: [
    { name: 'Loại phụ kiện', placeholder: 'Balo laptop / Túi chống sốc / Lót chuột' },
    { name: 'Tương thích', placeholder: 'Laptop 14 - 16 inch' },
    { name: 'Chất liệu', placeholder: 'Vải chống thấm / Cao su tự nhiên' },
    { name: 'Kích thước', placeholder: '45 x 30 x 15 cm' },
  ],
};

/** Hướng dẫn chia biến thể chuẩn theo từng nhóm danh mục */
export const VARIANT_GUIDELINES = {
  laptop: 'Chỉ chia biến thể theo Màu sắc (Đen, Xám, Bạc). Khác CPU/RAM/SSD hãy tạo sản phẩm riêng.',
  keyboard: 'Chia theo Màu sắc hoặc Màu + Loại Switch (ví dụ: Đen - Red Switch).',
  mouse: 'Chia theo Màu sắc (Đen, Trắng, Xám).',
  accessory: 'Chia theo Kích cỡ hoặc Màu sắc (ví dụ: 14 inch - Xám, Size XL).',
};

export const CATEGORY_GROUP_META = {
  laptop: { label: 'Laptop', skuCode: 'LAP' },
  keyboard: { label: 'Bàn phím', skuCode: 'KBD' },
  mouse: { label: 'Chuột', skuCode: 'MOU' },
  accessory: { label: 'Phụ kiện', skuCode: 'ACC' },
};

/** Xác định nhóm danh mục chuẩn (laptop | keyboard | mouse | accessory) từ slug hoặc tên danh mục */
export function resolveCategoryGroup(categorySlugOrName) {
  const s = normKey(categorySlugOrName).replace(/[^a-z0-9]+/g, '-');
  if (!s) return null;
  // Kiểm tra lót chuột / phụ kiện trước chuột để "lot-chuot" thuộc nhóm accessory
  if (
    s.includes('lot-chuot') ||
    s.includes('phu-kien') ||
    s.includes('balo') ||
    s.includes('tui-chong-soc') ||
    s.includes('accessory')
  ) {
    return 'accessory';
  }
  if (s.includes('laptop') || s.includes('lap-top')) return 'laptop';
  if (s.includes('ban-phim') || s.includes('keyboard')) return 'keyboard';
  if (s.includes('chuot') || s.includes('mouse')) return 'mouse';
  return null;
}

/** Gợi ý placeholder chuẩn theo tên thông số (giúp Admin nhập đúng format như 16GB, 512GB, 1TB) */
export function getSpecPlaceholder(specName, categoryGroup = null) {
  const target = normKey(specName);
  if (!target) return 'Nhập giá trị (viết liền đơn vị: 16GB, 512GB, 1TB…)';

  const groupsToCheck = categoryGroup && SPEC_TEMPLATES_BY_CATEGORY[categoryGroup]
    ? [SPEC_TEMPLATES_BY_CATEGORY[categoryGroup], ...Object.values(SPEC_TEMPLATES_BY_CATEGORY)]
    : Object.values(SPEC_TEMPLATES_BY_CATEGORY);

  for (const list of groupsToCheck) {
    const match = list.find((item) => normKey(item.name) === target);
    if (match) return `VD: ${match.placeholder}`;
  }
  if (target.includes('ram') && !target.includes('loai')) return 'VD: 16GB (viết liền đơn vị)';
  if (target.includes('o cung') || target.includes('ssd')) return 'VD: 512GB hoặc 1TB (viết liền đơn vị)';
  return 'Nhập giá trị chuẩn…';
}

/**
 * Gộp khung thông số chuẩn theo danh mục vào danh sách thông số hiện có:
 * - Giữ nguyên giá trị cũ nếu đã khớp key (chuẩn hóa luôn tên key đúng chữ hoa/thường).
 * - Bổ sung các key còn thiếu từ template chuẩn.
 * - Giữ lại các thông số bổ sung khác đang có giá trị để không làm mất dữ liệu cũ.
 */
export function mergeSpecTemplate(existingSpecs = [], categoryGroup) {
  const template = SPEC_TEMPLATES_BY_CATEGORY[categoryGroup];
  if (!template) return existingSpecs;

  const existingValid = (existingSpecs || []).filter(
    (s) => (s?.name || '').trim() || (s?.value || '').trim()
  );
  const usedIndexes = new Set();
  const stamp = Date.now();

  const merged = template.map((tpl, idx) => {
    const tplNorm = normKey(tpl.name);
    const foundIdx = existingValid.findIndex(
      (s, i) => !usedIndexes.has(i) && normKey(s.name) === tplNorm
    );
    if (foundIdx >= 0) {
      usedIndexes.add(foundIdx);
      return {
        id: existingValid[foundIdx].id || `std-${categoryGroup}-${idx}-${stamp}`,
        name: tpl.name,
        value: existingValid[foundIdx].value || '',
      };
    }
    return {
      id: `std-${categoryGroup}-${idx}-${stamp}`,
      name: tpl.name,
      value: '',
    };
  });

  existingValid.forEach((s, idx) => {
    if (!usedIndexes.has(idx) && ((s.name || '').trim() || (s.value || '').trim())) {
      merged.push({
        id: s.id || `extra-${idx}-${stamp}`,
        name: s.name || '',
        value: s.value || '',
      });
    }
  });

  return merged;
}

const BRAND_CODES = {
  lenovo: 'LEN',
  asus: 'ASU',
  msi: 'MSI',
  aula: 'AUL',
  logitech: 'LOG',
  tomtoc: 'TMT',
  apple: 'APL',
  acer: 'ACE',
  dell: 'DEL',
  hp: 'HPP',
  razer: 'RAZ',
  keychron: 'KEY',
  akko: 'AKK',
  qubix: 'QBX',
  corsair: 'COR',
  steelseries: 'STS',
  gigabyte: 'GIG',
  dareu: 'DRU',
};

const STOP_WORDS_FOR_MODEL = new Set([
  'laptop', 'ban', 'phim', 'co', 'thuong', 'khong', 'day', 'co-day', 'gaming', 'van', 'phong',
  'do', 'hoa', 'chuot', 'phu', 'kien', 'balo', 'tui', 'chong', 'soc', 'lot', 'chinh', 'hang',
  'viet', 'nam', 'wireless', 'bluetooth', 'may', 'tinh', 'xach', 'tay',
]);

const VARIANT_TOKEN_MAP = {
  den: 'BLK',
  black: 'BLK',
  trang: 'WHT',
  white: 'WHT',
  xam: 'GRY',
  gray: 'GRY',
  grey: 'GRY',
  bac: 'SLV',
  silver: 'SLV',
  'xanh duong': 'BLU',
  'xanh navy': 'NVY',
  'xanh la': 'GRN',
  xanh: 'BLU',
  blue: 'BLU',
  green: 'GRN',
  do: 'RED',
  red: 'RED',
  hong: 'PNK',
  pink: 'PNK',
  vang: 'GLD',
  gold: 'GLD',
  yellow: 'YLW',
  tim: 'PRP',
  purple: 'PRP',
  cam: 'ORG',
  orange: 'ORG',
  nau: 'BRN',
  brown: 'BRN',
  midnight: 'MDN',
  starlight: 'STL',
  'red switch': 'RED',
  'blue switch': 'BLU',
  'brown switch': 'BRN',
  'yellow switch': 'YLW',
  'silver switch': 'SLV',
  'silent switch': 'SIL',
  linear: 'LIN',
  tactile: 'TAC',
  silent: 'SIL',
};

function brandCodeOf(brandName) {
  const clean = normKey(brandName);
  if (!clean) return 'GEN';
  if (BRAND_CODES[clean]) return BRAND_CODES[clean];
  const alnum = clean.replace(/[^a-z0-9]/g, '').toUpperCase();
  if (!alnum) return 'GEN';
  return alnum.slice(0, 3);
}

function modelCodeOf(productName, brandName) {
  const brandClean = normKey(brandName);
  const rawTokens = stripDiacritics(productName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const meaningful = rawTokens.filter(
    (tok) => !STOP_WORDS_FOR_MODEL.has(tok) && tok !== brandClean && !VARIANT_TOKEN_MAP[tok]
  );

  const source = meaningful.length ? meaningful : rawTokens.filter((tok) => tok !== brandClean);
  if (!source.length) return 'ITEM';

  // Ghép tối đa 2-3 token ngắn gọn thành mã dòng máy (VD: "loq", "15" -> "LOQ15", "f75" -> "F75")
  let code = '';
  for (const tok of source) {
    if (code.length >= 8) break;
    if (code.length > 0 && code.length + tok.length > 10) break;
    code += tok.toUpperCase();
  }
  return code.slice(0, 10) || 'ITEM';
}

function variantTokenOf(variantLabel) {
  if (!variantLabel) return 'STD';
  // Tách các phần theo '·', '|', '-', '/', ',' và bỏ nhãn tiền tố như "Màu sắc:", "Switch:"
  const rawSegments = String(variantLabel)
    .split(/[·|,/]+|\s+-\s+/)
    .map((seg) => {
      const colonIdx = seg.indexOf(':');
      return (colonIdx >= 0 ? seg.slice(colonIdx + 1) : seg).trim();
    })
    .filter((seg) => seg && normKey(seg) !== 'mac dinh' && normKey(seg) !== 'default');

  if (!rawSegments.length) return 'STD';

  const codes = [];
  for (const seg of rawSegments) {
    const key = normKey(seg);
    if (VARIANT_TOKEN_MAP[key]) {
      codes.push(VARIANT_TOKEN_MAP[key]);
      continue;
    }
    // Khớp dạng "14 inch" -> "14IN", "Size XL" -> "XL"
    const inchMatch = key.match(/^(\d+(?:\.\d+)?)\s*inch$/);
    if (inchMatch) {
      codes.push(`${inchMatch[1].replace('.', '')}IN`);
      continue;
    }
    const sizeMatch = key.match(/^size\s+([a-z0-9]+)$/);
    if (sizeMatch) {
      codes.push(sizeMatch[1].toUpperCase().slice(0, 4));
      continue;
    }
    // Bỏ chữ "switch" thừa nếu là tên switch ngắn gọn
    const withoutSwitch = key.replace(/\bswitch\b/g, '').trim();
    if (withoutSwitch && VARIANT_TOKEN_MAP[withoutSwitch]) {
      codes.push(VARIANT_TOKEN_MAP[withoutSwitch]);
      continue;
    }
    const fallback = (withoutSwitch || key).replace(/[^a-z0-9]/g, '').toUpperCase().slice(0, 6);
    if (fallback) codes.push(fallback);
  }

  const unique = [...new Set(codes)].slice(0, 3);
  return unique.length ? unique.join('-') : 'STD';
}

/**
 * Sinh mã SKU chuẩn Qubix: QBX-[NHÓM]-[HÃNG]-[MÃ]-[BIẾN THỂ]
 * VD: QBX-LAP-LEN-LOQ15-BLK, QBX-KBD-AUL-F75-BLK-RED
 */
export function generateQubixSku({ categorySlug = '', categoryName = '', brandName = '', productName = '', variantLabel = '' } = {}) {
  const group = resolveCategoryGroup(categorySlug || categoryName);
  const groupCode = (group && CATEGORY_GROUP_META[group]?.skuCode) || 'PRD';
  const brandCode = brandCodeOf(brandName);
  const modelCode = modelCodeOf(productName, brandName);
  const variantCode = variantTokenOf(variantLabel);

  return ['QBX', groupCode, brandCode, modelCode, variantCode]
    .filter(Boolean)
    .join('-')
    .replace(/[^A-Z0-9-]+/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/, '');
}

/**
 * Kiểm tra inline giá niêm yết, giá khuyến mãi và định dạng SKU trên form Admin.
 * Quy ước Qubix: `price` = giá niêm yết (gốc) > 0; `promoPrice` = giá khuyến mãi (nếu nhập > 0 thì phải < `price`).
 */
export function validateVariantFields({ sku, price, promoPrice } = {}) {
  const errors = {};
  const rawSku = String(sku ?? '').trim();
  const normalizedSku = rawSku.toUpperCase();

  if (!rawSku) {
    errors.sku = 'Vui lòng nhập mã SKU.';
  } else if (!QUBIX_SKU_REGEX.test(normalizedSku)) {
    errors.sku = 'SKU chỉ gồm chữ in hoa không dấu, chữ số và dấu gạch ngang (3–50 ký tự, không khoảng trắng).';
  }

  const numPrice = Number(price);
  if (price === '' || price === null || price === undefined || !Number.isFinite(numPrice) || !Number.isInteger(numPrice) || numPrice <= 0) {
    errors.price = 'Giá niêm yết phải là số nguyên lớn hơn 0.';
  }

  const hasPromo = promoPrice !== '' && promoPrice !== null && promoPrice !== undefined;
  if (hasPromo) {
    const numPromo = Number(promoPrice);
    if (!Number.isFinite(numPromo) || !Number.isInteger(numPromo) || numPromo < 0) {
      errors.promoPrice = 'Giá khuyến mãi phải là số nguyên không âm.';
    } else if (numPromo > 0 && Number.isFinite(numPrice) && numPrice > 0 && numPromo >= numPrice) {
      errors.promoPrice = 'Giá gốc (niêm yết) phải lớn hơn giá khuyến mãi.';
    }
  }

  return {
    ...errors,
    normalizedSku,
    isValid: Object.keys(errors).length === 0,
  };
}

const COLOR_WARNING_REGEX = /(?:^|[\s\-–—/,()|])(đen|trắng|xám|bạc|hồng|vàng|đỏ|xanh|tím|nâu|black|white|silver|gray|grey|midnight|starlight)(?=$|[\s\-–—/,()|])/i;

/** Phát hiện tên sản phẩm chính có chứa từ khóa màu sắc (cảnh báo nhẹ khi có >= 2 biến thể) */
export function hasColorKeywordInName(productName) {
  if (!productName) return false;
  return COLOR_WARNING_REGEX.test(String(productName).trim());
}

/**
 * Phát hiện tên sản phẩm có dấu hiệu chọn nhầm nhóm danh mục
 * (VD: tên chứa "Chuột" nhưng đang chọn danh mục thuộc nhóm "Laptop").
 */
export function detectCategoryMismatch(productName, categoryGroup) {
  if (!productName || !categoryGroup) return '';
  const nameNorm = normKey(productName);
  let inferred = null;
  if (/\blot chuot\b|\bbalo\b|\btui chong soc\b/.test(nameNorm)) {
    inferred = 'accessory';
  } else if (/\bchuot\b|\bmouse\b/.test(nameNorm)) {
    inferred = 'mouse';
  } else if (/\bban phim\b|\bkeyboard\b/.test(nameNorm)) {
    inferred = 'keyboard';
  } else if (/\blaptop\b|\bmacbook\b|\bthinkpad\b|\bzenbook\b|\bvivobook\b/.test(nameNorm)) {
    inferred = 'laptop';
  }
  if (!inferred || inferred === categoryGroup) return '';
  const inferredLabel = CATEGORY_GROUP_META[inferred]?.label || inferred;
  const selectedLabel = CATEGORY_GROUP_META[categoryGroup]?.label || categoryGroup;
  return `Cảnh báo danh mục: Tên sản phẩm thuộc nhóm ${inferredLabel} nhưng danh mục đang chọn lại nằm trong nhóm ${selectedLabel}. Hãy kiểm tra lại mục Danh mục trước khi lưu.`;
}
