import Icon from '../components/ui/Icon.jsx';
import { getSpecPlaceholder, SPEC_TEMPLATES_BY_CATEGORY } from '../lib/catalogStandards.js';
import { parseSpecsText } from './adminProductUtils.js';

export const SPEC_PRESETS = [
  {
    group: 'laptop',
    category: 'Laptop',
    specs: SPEC_TEMPLATES_BY_CATEGORY.laptop.map((s) => ({ name: s.name, value: s.placeholder })),
  },
  {
    group: 'keyboard',
    category: 'Bàn phím',
    specs: SPEC_TEMPLATES_BY_CATEGORY.keyboard.map((s) => ({ name: s.name, value: s.placeholder })),
  },
  {
    group: 'mouse',
    category: 'Chuột',
    specs: SPEC_TEMPLATES_BY_CATEGORY.mouse.map((s) => ({ name: s.name, value: s.placeholder })),
  },
  {
    group: 'accessory',
    category: 'Phụ kiện',
    specs: SPEC_TEMPLATES_BY_CATEGORY.accessory.map((s) => ({ name: s.name, value: s.placeholder })),
  },
];

export default function SpecBuilder({
  specsList,
  onChangeList,
  specsMode,
  onChangeMode,
  specsText,
  onChangeText,
  categoryGroup = null,
}) {
  const addRow = (name = '', value = '') => {
    onChangeList([...specsList, { id: `spec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name, value }]);
  };

  const updateRow = (index, field, val) => {
    const next = [...specsList];
    next[index] = { ...next[index], [field]: val };
    onChangeList(next);
  };

  const removeRow = (index) => {
    onChangeList(specsList.filter((_, i) => i !== index));
  };

  const switchMode = (targetMode) => {
    if (targetMode === 'text') {
      const generated = specsList
        .filter((s) => s.name.trim() || s.value.trim())
        .map((s) => `${s.name.trim()}: ${s.value.trim()}`)
        .join('\n');
      onChangeText(generated);
      onChangeMode('text');
    } else {
      const parsed = parseSpecsText(specsText);
      onChangeList(
        parsed.length
          ? parsed.map((s, idx) => ({ id: `parsed-${idx}-${Date.now()}`, name: s.name, value: s.value }))
          : []
      );
      onChangeMode('table');
    }
  };

  const parsedValidCount = specsMode === 'text'
    ? parseSpecsText(specsText).length
    : specsList.filter((s) => s.name.trim() && s.value.trim()).length;

  return (
    <div className="admin-specs-builder">
      <div className="admin-specs-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--admin-slate-700)' }}>
            Thông số kỹ thuật
          </span>
          <span className="admin-spec-count">{parsedValidCount} thông số</span>
        </div>
        <button
          type="button"
          className="admin-action"
          style={{ fontSize: '11px' }}
          onClick={() => switchMode(specsMode === 'table' ? 'text' : 'table')}
        >
          {specsMode === 'table' ? '✎ Nhập nhanh văn bản' : '⊞ Chuyển sang dạng bảng'}
        </button>
      </div>

      {specsMode === 'table' ? (
        <div>
          {specsList.length === 0 ? (
            <p className="admin-muted" style={{ margin: '6px 0 10px' }}>
              Chưa có thông số nào. Nhấn “+ Thêm dòng thông số” để bắt đầu nhập.
            </p>
          ) : (
            specsList.map((row, index) => (
              <div key={row.id || index} className="admin-specs-row">
                <input
                  aria-label={`Tên thông số dòng ${index + 1}`}
                  placeholder="Tên thông số (VD: CPU, Dung lượng RAM, Ổ cứng…)"
                  value={row.name}
                  onChange={(e) => updateRow(index, 'name', e.target.value)}
                />
                <span style={{ color: '#94a3b8', fontWeight: 700 }}>:</span>
                <input
                  aria-label={`Giá trị thông số dòng ${index + 1}`}
                  placeholder={getSpecPlaceholder(row.name, categoryGroup)}
                  value={row.value}
                  onChange={(e) => updateRow(index, 'value', e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => removeRow(index)}
                  title="Xóa dòng thông số này"
                  aria-label="Xóa thông số"
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            ))
          )}

          <button
            type="button"
            className="secondary admin-btn"
            style={{ padding: '6px 12px', fontSize: '12px', marginTop: '6px' }}
            onClick={() => addRow()}
          >
            <Icon name="plus" size={13} /> Thêm dòng thông số
          </button>
        </div>
      ) : (
        <div>
          <textarea
            rows={6}
            value={specsText}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder={'CPU: Core Ultra 5 225H\nCard đồ họa: RTX 4060 8GB\nDung lượng RAM: 16GB\nỔ cứng: 512GB\nMàn hình: 15.6 inch FHD 144Hz'}
          />
          <small className="hint" style={{ marginTop: '6px', display: 'block' }}>
            Nhập mỗi dòng định dạng: <b>Tên thông số: Giá trị</b> (hoặc dùng dấu - hoặc dấu = giữa tên và giá trị).
          </small>
        </div>
      )}
    </div>
  );
}
