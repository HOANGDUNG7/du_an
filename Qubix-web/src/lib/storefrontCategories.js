import { normalizeText } from './format.js';

const CATEGORY_GROUPS = [
  { name: 'Laptop', children: ['Laptop văn phòng', 'Laptop gaming', 'Laptop đồ họa'] },
  { name: 'Bàn phím', children: ['Bàn phím cơ', 'Bàn phím thường'] },
  { name: 'Chuột', children: ['Chuột gaming', 'Chuột văn phòng'] },
  { name: 'Phụ kiện', children: ['Lót chuột', 'Túi chống sốc', 'Túi chống sốc laptop', 'Balo laptop'] },
];

const LEGACY_CATEGORY_NAMES = new Set([
  'goc lam viec',
  'man hinh',
  'den ban',
  'ke tay',
  'gia do man hinh',
  'sap xep day',
  'phu kien sap xep day',
  'lot & ke tay',
  'gia do & den',
  'ban phim & chuot',
]);

const CANONICAL_CATEGORY_LABELS = {
  laptop: 'Laptop',
  'laptop gaming': 'Laptop Gaming',
  'laptop van phong': 'Laptop Văn phòng',
  'laptop do hoa': 'Laptop Đồ họa',
  'ban phim': 'Bàn phím',
  'ban phim co': 'Bàn phím Cơ',
  'ban phim thuong': 'Bàn phím Thường',
  chuot: 'Chuột',
  'chuot gaming': 'Chuột Gaming',
  'chuot van phong': 'Chuột Văn phòng',
  'phu kien': 'Phụ kiện',
  'lot chuot': 'Lót chuột',
  'tui chong soc': 'Túi chống sốc',
  'tui chong soc laptop': 'Túi chống sốc Laptop',
  'balo laptop': 'Balo Laptop',
};

export function normalizeCategoryLabel(name) {
  if (!name) return '';
  const key = normalizeText(name);
  return CANONICAL_CATEGORY_LABELS[key] || String(name).trim();
}

const normalizeCategoryNode = (cat) => ({
  ...cat,
  name: normalizeCategoryLabel(cat.name),
});

const isLegacyCategory = (category) =>
  !category || LEGACY_CATEGORY_NAMES.has(normalizeText(category.name));

export function storefrontCategories(categories = []) {
  if (!Array.isArray(categories) || !categories.length) return [];

  const matchedRootIds = new Set();
  const grouped = CATEGORY_GROUPS.flatMap((group) => {
    const category = categories.find((item) => normalizeText(item.name) === normalizeText(group.name));
    if (!category) return [];
    matchedRootIds.add(category.id ?? category.slug);

    const rawChildren = (category.children || []).filter((child) => !isLegacyCategory(child));
    const prioritized = rawChildren.filter((child) =>
      group.children.some((name) => normalizeText(child.name) === normalizeText(name))
    );
    const customChildren = rawChildren.filter(
      (child) => !group.children.some((name) => normalizeText(child.name) === normalizeText(name))
    );
    return [{
      ...normalizeCategoryNode(category),
      children: [...prioritized, ...customChildren].map(normalizeCategoryNode),
    }];
  });

  const additionalRoots = categories
    .filter((category) => !matchedRootIds.has(category.id ?? category.slug) && !isLegacyCategory(category))
    .map((category) => ({
      ...normalizeCategoryNode(category),
      children: (category.children || []).filter((child) => !isLegacyCategory(child)).map(normalizeCategoryNode),
    }));

  const result = [...grouped, ...additionalRoots];
  return result.length ? result : categories.map(normalizeCategoryNode);
}

