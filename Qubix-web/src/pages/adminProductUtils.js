export const EMPTY_PRODUCT = { name: '', categoryId: '', brandId: '', description: '', sortOrder: 0, pinnedInMenu: false }

export const EMPTY_VARIANT = {
  sku: '',
  name: '',
  colorName: '',
  colorHex: '',
  attributeValueIds: [],
  price: '',
  promoPrice: '',
  stock: 0,
}

export const STATUS_LABEL = { ACTIVE: 'Đang bán', HIDDEN: 'Bản nháp', DISCONTINUED: 'Ngừng kinh doanh' }

export function previewSlug(name) {
  const slug = (name || '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'Tự tạo khi lưu';
}

export function toVariantPayload(value) {
  return {
    sku: String(value.sku || '').trim().toUpperCase(),
    attributeValueIds: [...new Set((value.attributeValueIds || []).map(Number).filter((id) => Number.isInteger(id) && id > 0))],
    price: Number(value.price),
    promoPrice: value.promoPrice === '' || value.promoPrice === null || value.promoPrice === undefined ? null : Number(value.promoPrice),
  };
}

export function flattenCategories(categories = [], currentCategoryId = null) {
  return categories.flatMap((category) => {
    const children = category.children || [];
    if (!children.length) return [category];
    const includeParent = currentCategoryId != null && String(category.id) === String(currentCategoryId);
    const formattedChildren = children.map((child) => ({
      ...child,
      parentName: category.name,
      parentSlug: category.slug,
      displayName: `${category.name} › ${child.name}`,
    }));
    return includeParent ? [category, ...formattedChildren] : formattedChildren;
  });
}

export function parseSpecsText(text) {
  if (!text) return [];
  const lines = text.split('\n');
  const result = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let sepIndex = trimmed.indexOf(':');
    let sepLen = 1;
    if (sepIndex < 0) {
      sepIndex = trimmed.indexOf('=');
    }
    if (sepIndex < 0) {
      sepIndex = trimmed.indexOf('\t');
    }
    if (sepIndex < 0 && trimmed.includes(' - ')) {
      sepIndex = trimmed.indexOf(' - ');
      sepLen = 3;
    }

    if (sepIndex >= 0) {
      const name = trimmed.slice(0, sepIndex).trim();
      const value = trimmed.slice(sepIndex + sepLen).trim();
      if (name && value) {
        result.push({ name, value });
      }
    }
  }
  return result;
}
