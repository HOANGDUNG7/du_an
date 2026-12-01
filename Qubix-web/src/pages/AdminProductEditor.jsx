import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { prepareUploadImage } from '../lib/imageUpload.js';
import { Field, Loading } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Feedback } from './AdminShared.jsx';
import { EMPTY_PRODUCT, flattenCategories, parseSpecsText, previewSlug, STATUS_LABEL, toVariantPayload } from './adminProductUtils.js';
import {
  detectCategoryMismatch,
  hasColorKeywordInName,
  resolveCategoryGroup,
  validateVariantFields,
} from '../lib/catalogStandards.js';
import { clearMegaMenuCache } from '../components/layout/Navigation.jsx';
import SpecBuilder from './AdminSpecBuilder.jsx';
import { VariantComposer, VariantTable } from './AdminVariantEditor.jsx';
import AttributeManager from './AdminAttributeManager.jsx';

export default function ProductEditor({ productId, onClose, onCreated, onChanged }) {
  const { data: loadedProduct, loading: productLoading, error: productError, reload } = useAsync(
    () => (productId ? api.admin.product(productId) : Promise.resolve(null)),
    [productId]
  );
  const { data: categoryTree, loading: categoriesLoading, error: categoriesError } = useAsync(() => api.admin.categories(), []);
  const { data: brands, loading: brandsLoading, error: brandsError } = useAsync(() => api.admin.brands(), []);
  const [detail, setDetail] = useState(null);
  const initializedProductId = useRef(null);
  const [variantEdits, setVariantEdits] = useState({});
  const [dirtyVariantIds, setDirtyVariantIds] = useState(() => new Set());
  const product = detail || loadedProduct;
  const [draft, setDraft] = useState(EMPTY_PRODUCT);
  const categories = useMemo(
    () => flattenCategories(categoryTree || [], draft.categoryId || product?.categoryId),
    [categoryTree, draft.categoryId, product?.categoryId]
  );
  const selectedCategory = useMemo(
    () => categories.find((c) => String(c.id) === String(draft.categoryId || product?.categoryId)) || null,
    [categories, draft.categoryId, product?.categoryId]
  );
  const selectedBrand = useMemo(
    () => (brands || []).find((b) => String(b.id) === String(draft.brandId || product?.brandId)) || null,
    [brands, draft.brandId, product?.brandId]
  );
  const categoryGroup = useMemo(
    () =>
      resolveCategoryGroup(
        selectedCategory?.slug ||
          selectedCategory?.parentSlug ||
          selectedCategory?.displayName ||
          selectedCategory?.name ||
          ''
      ),
    [selectedCategory]
  );
  const skuContext = useMemo(
    () => ({
      categorySlug: selectedCategory?.slug || selectedCategory?.parentSlug || '',
      categoryName: selectedCategory?.displayName || selectedCategory?.name || '',
      brandName: selectedBrand?.name || '',
      productName: draft.name || product?.name || '',
    }),
    [selectedCategory, selectedBrand, draft.name, product?.name]
  );
  const showColorInNameWarning = (product?.variants?.length || 0) >= 2 && hasColorKeywordInName(draft.name);
  const categoryMismatchWarning = useMemo(
    () => detectCategoryMismatch(draft.name, categoryGroup),
    [draft.name, categoryGroup]
  );
  const dirtyVariantValidationErrors = useMemo(() => {
    const errors = [];
    for (const variantId of dirtyVariantIds) {
      const edit = variantEdits[variantId];
      if (!edit) continue;
      const check = validateVariantFields(edit);
      if (!check.isValid) {
        errors.push({
          variantId,
          sku: edit.sku,
          message: check.sku || check.price || check.promoPrice,
        });
      }
    }
    return errors;
  }, [dirtyVariantIds, variantEdits]);
  const hasInvalidDirtyVariant = dirtyVariantValidationErrors.length > 0;
  const attributes = product?.attributes || [];
  const [specsList, setSpecsList] = useState([]);
  const [specsMode, setSpecsMode] = useState('table');
  const [specsText, setSpecsText] = useState('');
  const [showNewVariant, setShowNewVariant] = useState(false);
  const [activeTab, setActiveTab] = useState('general');

  // Pending images for new product creation
  const [pendingImages, setPendingImages] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);

  const [busy, setBusy] = useState(false);
  const [busyMessage, setBusyMessage] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      pendingImages.forEach((img) => {
        if (img.previewUrl && img.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(img.previewUrl);
        }
      });
    };
  }, [pendingImages]);

  useEffect(() => {
    if (!loadedProduct) return;
    setDetail(loadedProduct);
    if (initializedProductId.current !== productId) {
      initializedProductId.current = productId;
      setDraft({
        name: loadedProduct.name || '',
        categoryId: String(loadedProduct.categoryId || ''),
        brandId: String(loadedProduct.brandId || ''),
        description: loadedProduct.description || '',
        sortOrder: loadedProduct.sortOrder ?? 0,
        pinnedInMenu: Boolean(loadedProduct.pinnedInMenu),
      });

      const loadedSpecs = (loadedProduct.specs || []).map((s, idx) => ({
        id: `spec-${idx}-${Date.now()}`,
        name: s.name || '',
        value: s.value || '',
      }));
      setSpecsList(loadedSpecs);
      setSpecsText((loadedProduct.specs || []).map((s) => `${s.name}: ${s.value}`).join('\n'));
      setDirtyVariantIds(new Set());
    }
  }, [loadedProduct, productId]);

  useEffect(() => {
    const currentProduct = detail || loadedProduct;
    if (!currentProduct?.variants) return;
    setVariantEdits((prev) => {
      const next = {};
      for (const variant of currentProduct.variants) {
        if (dirtyVariantIds.has(variant.id) && prev[variant.id]) {
          next[variant.id] = prev[variant.id];
        } else {
          next[variant.id] = {
            sku: variant.sku,
            attributeValueIds: variant.attributeValueIds || [],
            price: variant.price,
            promoPrice: variant.promoPrice ?? '',
          };
        }
      }
      return next;
    });
  }, [detail, loadedProduct, dirtyVariantIds]);

  // Handle image files selection (both create and edit modes)
  const handleFilesChosen = async (fileList) => {
    if (!fileList || !fileList.length) return;
    setError('');

    const currentTotal = productId ? (product?.images?.length || 0) : pendingImages.length;
    const remainingSlots = 8 - currentTotal;
    if (remainingSlots <= 0) {
      setError('Sản phẩm đã đạt tối đa 8 hình ảnh.');
      return;
    }

    const files = Array.from(fileList).slice(0, remainingSlots);
    const validFiles = [];

    for (const f of files) {
      // Validate file size (20MB max)
      if (f.size > 20 * 1024 * 1024) {
        setError(`Ảnh "${f.name}" vượt quá 20MB. Vui lòng chọn ảnh nhỏ hơn.`);
        continue;
      }
      // Validate file extension/type
      const isValidType =
        f.type === 'image/jpeg' ||
        f.type === 'image/png' ||
        f.type === 'image/webp' ||
        /\.(jpe?g|png|webp)$/i.test(f.name);
      if (!isValidType) {
        setError(`Tệp "${f.name}" không hợp lệ. Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.`);
        continue;
      }
      validFiles.push(f);
    }

    if (!validFiles.length) return;

    if (!productId) {
      // Create mode: add to pendingImages with local preview URLs
      const newPending = validFiles.map((f, idx) => ({
        id: `pending-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        file: f,
        previewUrl: URL.createObjectURL(f),
        name: f.name,
        sizeText: `${(f.size / (1024 * 1024)).toFixed(1)} MB`,
      }));
      setPendingImages((prev) => [...prev, ...newPending]);
      setMessage(`Đã thêm ${validFiles.length} ảnh xem trước. Các ảnh này sẽ được lưu khi tạo sản phẩm.`);
    } else {
      // Edit mode: upload immediately to server sequentially
      setUploadingImages(true);
      let successCount = 0;
      for (const f of validFiles) {
        const optimizedFile = await prepareUploadImage(f);
        const body = new FormData();
        body.append('file', optimizedFile);
        try {
          const res = await api.admin.addProductImage(product.id, body);
          if (res?.images) {
            setDetail(res);
          }
          successCount++;
        } catch (err) {
          setError(`Lỗi khi tải ảnh "${f.name}": ${err.message}`);
        }
      }
      setUploadingImages(false);
      if (successCount > 0) {
        setMessage(`Đã tải lên thành công ${successCount} hình ảnh mới.`);
        reload();
        onChanged();
      }
    }
  };

  const removePendingImage = (idToRemove) => {
    setPendingImages((prev) => {
      const target = prev.find((img) => img.id === idToRemove);
      if (target?.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((img) => img.id !== idToRemove);
    });
  };

  const setPrimaryPendingImage = (index) => {
    setPendingImages((prev) => {
      if (index <= 0 || index >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.unshift(item);
      return copy;
    });
  };

  const updateVariantDraft = (variantId, value) => {
    setVariantEdits((current) => ({ ...current, [variantId]: value }));
    setDirtyVariantIds((current) => new Set(current).add(variantId));
  };

  const handleCategoryChange = (nextCategoryId) => {
    setDraft((prev) => ({ ...prev, categoryId: nextCategoryId }));
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (dirtyVariantValidationErrors.length > 0) {
      const firstErr = dirtyVariantValidationErrors[0];
      setError(`Không thể lưu phiên bản${firstErr.sku ? ` ${firstErr.sku}` : ''}: ${firstErr.message}`);
      setActiveTab('variants');
      return;
    }

    setBusy(true);

    // Compute final specs
    const finalSpecs =
      specsMode === 'text'
        ? parseSpecsText(specsText)
        : specsList
            .filter((s) => s.name.trim() && s.value.trim())
            .map((s) => ({ name: s.name.trim(), value: s.value.trim() }));

    const base = {
      name: draft.name.trim(),
      categoryId: Number(draft.categoryId),
      brandId: Number(draft.brandId),
      description: draft.description,
      specs: finalSpecs,
      sortOrder: Number(draft.sortOrder) || 0,
      pinnedInMenu: Boolean(draft.pinnedInMenu),
    };

    let savedChanges = 0;
    try {
      if (productId) {
        setBusyMessage('Đang lưu thông tin sản phẩm…');
        const updatedProduct = await api.admin.updateProduct(productId, base);
        if (updatedProduct) setDetail(updatedProduct);
        savedChanges++;

        for (const variantId of dirtyVariantIds) {
          const variant = product.variants.find((item) => item.id === variantId);
          if (!variant) continue;
          setBusyMessage(`Đang lưu phiên bản ${variantEdits[variantId].sku}…`);
          const updatedVariantProduct = await api.admin.updateVariant(variantId, toVariantPayload(variantEdits[variantId]));
          if (updatedVariantProduct) setDetail(updatedVariantProduct);
          setDirtyVariantIds((current) => {
            const next = new Set(current);
            next.delete(variantId);
            return next;
          });
          savedChanges++;
        }

        clearMegaMenuCache();
        if (base.pinnedInMenu && updatedProduct && typeof updatedProduct.pinnedInMenu !== 'boolean') {
          setError('Không thể tải đầy đủ dữ liệu sản phẩm. Vui lòng thử lại sau.');
        } else {
          setMessage('Đã lưu thay đổi sản phẩm.');
        }
        onChanged();
      } else {
        setBusyMessage('Đang tạo sản phẩm mới…');
        const created = await api.admin.createProduct(base);
        clearMegaMenuCache();

        // If there are pending images, upload them sequentially
        if (pendingImages.length > 0) {
          setBusyMessage(`Đang tải lên 0/${pendingImages.length} hình ảnh…`);
          let uploaded = 0;
          for (let i = 0; i < pendingImages.length; i++) {
            setBusyMessage(`Đang tải ảnh ${i + 1}/${pendingImages.length} lên máy chủ…`);
            const optimizedFile = await prepareUploadImage(pendingImages[i].file);
            const body = new FormData();
            body.append('file', optimizedFile);
            try {
              await api.admin.addProductImage(created.id, body);
              uploaded++;
            } catch (err) {
              console.error('Lỗi khi tải ảnh:', err);
            }
          }
          setMessage(`Đã tạo sản phẩm thành công với ${uploaded} hình ảnh.`);
        } else {
          setMessage('Đã tạo sản phẩm ở trạng thái bản nháp. Bạn có thể tải thêm ảnh để đưa lên mở bán.');
        }

        onCreated(created.id);
      }
    } catch (err) {
      setError(
        savedChanges > 0
          ? `Đã lưu một phần thay đổi. ${err.message || 'Vui lòng kiểm tra và lưu lại.'}`
          : err.message || 'Lỗi khi lưu sản phẩm.'
      );
      if (savedChanges > 0) onChanged();
    } finally {
      setBusy(false);
      setBusyMessage('');
    }
  };

  const runProductAction = async (action, successMessage = 'Đã cập nhật sản phẩm.') => {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const updated = await action();
      if (updated?.variants || updated?.images) {
        setDetail(updated);
        setMessage(successMessage);
        clearMegaMenuCache();
        onChanged();
      }
      return true;
    } catch (err) {
      const fieldDetails = [...new Set(Object.values(err.fieldErrors || {}))];
      setError(fieldDetails.length ? `${err.message} Chi tiết: ${fieldDetails.join(' ')}` : err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const toggleProductStatus = () => {
    const next = product.status === 'ACTIVE' ? 'HIDDEN' : product.status === 'HIDDEN' ? 'ACTIVE' : 'HIDDEN';
    const label = next === 'ACTIVE' ? 'đưa sản phẩm lên cửa hàng' : 'ẩn sản phẩm';
    if (next === 'ACTIVE' && !window.confirm('Đưa sản phẩm này lên cửa hàng?')) return;
    runProductAction(() => api.admin.setProductStatus(product.id, next), `Đã ${label}.`);
  };

  const createVariants = async (variants) => {
    const saved = await runProductAction(
      () => api.admin.addVariantsBulk(productId, variants),
      `Đã tạo ${variants.length} SKU mới.`
    );
    if (saved) {
      setShowNewVariant(false);
      reload();
    }
    return saved;
  };

  if (productId && productLoading && !loadedProduct) {
    return (
      <div className="oc-card">
        <div className="oc-card-body">
          <Loading label="Đang tải dữ liệu sản phẩm…" />
        </div>
      </div>
    );
  }

  const tabs = [
    ['general', 'Chung'],
    ['specs', 'Thông số kỹ thuật'],
    ['images', `Hình ảnh (${product ? product.images?.length || 0 : pendingImages.length})`],
    ['attributes', `Thuộc tính (${attributes.length})`],
    ['variants', `Phiên bản SKU (${product?.variants?.length || 0})`],
    ...(product ? [['status', 'Trạng thái']] : []),
  ];

  return (
    <div className="oc-page-form">
      <div className="oc-form-header">
        <div className="oc-form-header-left">
          <h1 id="product-editor-title">Sản phẩm</h1>
          <div className="oc-form-breadcrumb">
            <button type="button" onClick={onClose}>Sản phẩm</button>
            <span>/</span>
            <span>{product ? `Chỉnh sửa #${product.id}` : 'Thêm sản phẩm mới'}</span>
          </div>
        </div>
        <div className="oc-form-toolbar">
          <button
            type="submit"
            form="admin-product-form"
            className="primary admin-btn"
            disabled={busy || categoriesLoading || brandsLoading || uploadingImages || hasInvalidDirtyVariant}
            title="Lưu sản phẩm"
          >
            <Icon name="save" size={15} />
            <span>{busy ? (busyMessage || 'Đang lưu…') : 'Lưu'}</span>
          </button>
          <button
            type="button"
            className="secondary admin-btn"
            onClick={onClose}
            disabled={busy}
            title="Quay lại danh sách"
            aria-label="Đóng cửa sổ"
          >
            <Icon name="reply" size={15} />
            <span>Quay lại</span>
          </button>
        </div>
      </div>

      <Feedback
        error={error || (productError || categoriesError || brandsError)?.message || ''}
        success={message}
        onDismiss={() => {
          setError('');
          setMessage('');
        }}
      />
      {(categoriesLoading || brandsLoading) && <Loading label="Đang tải danh mục và thương hiệu…" />}

      <div className="oc-card">
        <div className="oc-card-header">
          <span className="oc-card-header-title">
            <Icon name="edit" size={15} />
            {product ? `Chỉnh sửa sản phẩm: ${product.name || ''}` : 'Thêm sản phẩm mới'}
          </span>
        </div>
        <div className="oc-card-body">
          <div className="oc-nav-tabs" role="tablist" aria-label="Các mục thông tin sản phẩm">
            {tabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeTab === key}
                className={activeTab === key ? 'active' : ''}
                onClick={() => setActiveTab(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <form id="admin-product-form" className="oc-form-horizontal" onSubmit={saveProduct}>
            {/* TAB 1: CHUNG */}
            <div className={`oc-tab-pane ${activeTab === 'general' ? 'active' : ''}`}>
              <fieldset className="oc-fieldset">
                <legend>Thông tin cơ bản</legend>
                <Field label="Tên sản phẩm *" htmlFor="product-name">
                  <input
                    id="product-name"
                    required
                    maxLength="200"
                    placeholder="Ví dụ: Laptop Lenovo LOQ 15 Core i5-12450HX 16GB 512GB"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  />
                  {showColorInNameWarning && (
                    <p className="admin-soft-warning" role="status">
                      Gợi ý đặt tên chuẩn: Sản phẩm đang có từ 2 biến thể trở lên nhưng tên chính vẫn chứa từ khóa màu sắc. Nên bỏ tên màu khỏi tên sản phẩm chính để tránh nhầm lẫn khi khách đổi màu.
                    </p>
                  )}
                </Field>
                <Field label="Slug (đường dẫn)" htmlFor="product-slug">
                  <input id="product-slug" readOnly value={product?.slug || previewSlug(draft.name)} />
                  <small className="hint">{product ? 'Slug được giữ ổn định để tránh hỏng liên kết đã chia sẻ.' : 'Slug sẽ được tạo tự động khi lưu sản phẩm.'}</small>
                </Field>
                <Field label="Danh mục *" htmlFor="product-category">
                  <select
                    id="product-category"
                    required
                    value={draft.categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                  >
                    <option value="">Chọn danh mục</option>
                    {(categoryTree || []).map((root) => {
                      const children = root.children || [];
                      if (!children.length) {
                        return (
                          <option key={root.id} value={root.id} disabled={root.status && root.status !== 'ACTIVE'}>
                            {root.name}
                            {root.status && root.status !== 'ACTIVE' ? ' (đang ẩn)' : ''}
                          </option>
                        );
                      }
                      const includeParent = String(root.id) === String(draft.categoryId || product?.categoryId);
                      return (
                        <optgroup key={root.id} label={root.name}>
                          {includeParent && (
                            <option value={root.id} disabled={root.status && root.status !== 'ACTIVE'}>
                              {root.name}
                              {root.status && root.status !== 'ACTIVE' ? ' (đang ẩn)' : ''}
                            </option>
                          )}
                          {children.map((child) => (
                            <option key={child.id} value={child.id} disabled={child.status && child.status !== 'ACTIVE'}>
                              {root.name} › {child.name}
                              {child.status && child.status !== 'ACTIVE' ? ' (đang ẩn)' : ''}
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                  {categoryMismatchWarning && (
                    <p className="admin-soft-warning" role="alert">
                      {categoryMismatchWarning}
                    </p>
                  )}
                </Field>
                <Field label="Thương hiệu *" htmlFor="product-brand">
                  <select
                    id="product-brand"
                    required
                    value={draft.brandId}
                    onChange={(e) => setDraft({ ...draft, brandId: e.target.value })}
                  >
                    <option value="">Chọn thương hiệu</option>
                    {(brands || []).map((brand) => (
                      <option key={brand.id} value={brand.id} disabled={brand.status !== 'ACTIVE'}>
                        {brand.name}
                        {brand.status !== 'ACTIVE' ? ' (đang ẩn)' : ''}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Thứ tự ưu tiên" htmlFor="product-sort">
                  <input
                    id="product-sort"
                    type="number"
                    value={draft.sortOrder}
                    onChange={(e) => setDraft({ ...draft, sortOrder: e.target.value })}
                  />
                </Field>
                <Field label="Ghim lên Mega Menu" htmlFor="product-pinned-menu">
                  <label
                    htmlFor="product-pinned-menu"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '10px',
                      cursor: 'pointer',
                      fontWeight: 500,
                      padding: '6px 0',
                    }}
                  >
                    <input
                      id="product-pinned-menu"
                      type="checkbox"
                      checked={Boolean(draft.pinnedInMenu)}
                      onChange={(e) => setDraft({ ...draft, pinnedInMenu: e.target.checked })}
                      style={{ width: '16px', height: '16px', accentColor: '#1e91cf', margin: 0 }}
                    />
                    <span>Ưu tiên hiển thị sản phẩm này trên Mega Menu của danh mục (Top 5)</span>
                  </label>
                  <small className="hint" style={{ display: 'block', marginTop: '2px' }}>
                    Khi bật, sản phẩm sẽ được ghim lên đầu Mega Menu trước các sản phẩm mới nhất thông thường.
                  </small>
                </Field>
                <Field label="Mô tả sản phẩm" htmlFor="product-description">
                  <textarea
                    id="product-description"
                    rows="5"
                    placeholder="Mô tả công năng, đặc điểm nổi bật…"
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  />
                </Field>
              </fieldset>
            </div>

            {/* TAB 2: THÔNG SỐ KỸ THUẬT */}
            <div className={`oc-tab-pane ${activeTab === 'specs' ? 'active' : ''}`}>
              <SpecBuilder
                specsList={specsList}
                onChangeList={setSpecsList}
                specsMode={specsMode}
                onChangeMode={setSpecsMode}
                specsText={specsText}
                onChangeText={setSpecsText}
                categoryGroup={categoryGroup}
              />
            </div>

            {/* TAB 3: HÌNH ẢNH */}
            <div className={`oc-tab-pane ${activeTab === 'images' ? 'active' : ''}`}>
              <fieldset className="oc-fieldset">
                <legend>Hình ảnh sản phẩm</legend>
                <p className="admin-muted" style={{ margin: '0 0 14px' }}>
                  Tối đa 8 ảnh (JPG, PNG, WEBP, tối đa 20MB). Ảnh đầu tiên sẽ là ảnh đại diện hiển thị trên trang chủ và danh mục.
                </p>

                {/* Dropzone for Uploading */}
                <div
                  className={`admin-dropzone ${isDragging ? 'dragging' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handleFilesChosen(e.dataTransfer.files);
                  }}
                  onClick={() => {
                    const el = document.getElementById('admin-product-file-input');
                    if (el) el.click();
                  }}
                >
                  <div className="admin-dropzone-icon">
                    <Icon name="box" size={24} />
                  </div>
                  <span className="admin-dropzone-text">
                    {uploadingImages ? 'Đang tải ảnh lên máy chủ…' : 'Kéo thả ảnh vào đây hoặc nhấp để chọn ảnh'}
                  </span>
                  <span className="admin-dropzone-hint">
                    Hỗ trợ chọn nhiều ảnh cùng lúc · Tối đa 20MB mỗi ảnh
                  </span>
                  <input
                    id="admin-product-file-input"
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busy || uploadingImages}
                    onChange={(e) => {
                      handleFilesChosen(e.target.files);
                      e.target.value = '';
                    }}
                    hidden
                  />
                </div>

                {/* Images display: For new product (pending preview images) */}
                {!product && (
                  <>
                    {pendingImages.length > 0 && (
                      <div className="admin-image-grid">
                        {pendingImages.map((img, idx) => (
                          <figure key={img.id} className="admin-image-card">
                            <img src={img.previewUrl} alt={img.name} />
                            {idx === 0 ? (
                              <figcaption>Ảnh đại diện chính</figcaption>
                            ) : (
                              <div style={{ fontSize: '10px', color: '#64748b', textAlign: 'center', paddingTop: '4px' }}>
                                {img.sizeText}
                              </div>
                            )}
                            <div>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => setPrimaryPendingImage(idx)}
                              >
                                Làm ảnh chính
                              </button>
                              <button
                                type="button"
                                className="danger"
                                onClick={() => removePendingImage(img.id)}
                              >
                                Xóa
                              </button>
                            </div>
                          </figure>
                        ))}
                      </div>
                    )}
                    {!pendingImages.length && (
                      <div style={{ padding: '14px', background: '#f8f9fa', border: '1px dashed #ced4da', textAlign: 'center' }}>
                        <small style={{ color: '#6c757d' }}>
                          Gợi ý: Thêm ít nhất 1 ảnh để sau khi tạo xong sản phẩm có thể kích hoạt bán ngay.
                        </small>
                      </div>
                    )}
                  </>
                )}

                {/* Images display: For existing product (server images) */}
                {product && (
                  <>
                    {product.images?.length > 0 ? (
                      <div className="admin-image-grid">
                        {product.images.map((image, index) => (
                          <figure key={image.id} className="admin-image-card">
                            <img src={image.url} alt={image.alt || product.name} />
                            {index === 0 && <figcaption>Ảnh chính</figcaption>}
                            <div>
                              <button
                                type="button"
                                disabled={busy || index === 0}
                                onClick={() =>
                                  runProductAction(
                                    () => api.admin.setPrimaryImage(product.id, image.id),
                                    'Đã đổi ảnh đại diện chính.'
                                  )
                                }
                              >
                                Làm ảnh chính
                              </button>
                              <button
                                type="button"
                                className="danger"
                                disabled={busy}
                                onClick={() =>
                                  window.confirm('Xóa hình ảnh này?') &&
                                  runProductAction(
                                    () => api.admin.deleteProductImage(product.id, image.id),
                                    'Đã xóa ảnh.'
                                  )
                                }
                              >
                                Xóa
                              </button>
                            </div>
                          </figure>
                        ))}
                      </div>
                    ) : (
                      <div style={{ padding: '20px', textAlign: 'center', background: '#f8f9fa', border: '1px dashed #ced4da' }}>
                        <p className="admin-muted" style={{ margin: 0 }}>
                          Sản phẩm chưa có ảnh. Cần ít nhất 1 ảnh để có thể kích hoạt hiển thị trên cửa hàng.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </fieldset>
            </div>
          </form>

          {/* TAB 4: THUỘC TÍNH */}
          <div className={`oc-tab-pane ${activeTab === 'attributes' ? 'active' : ''}`}>
            {product ? (
              <AttributeManager
                product={product}
                onUpdated={(updated) => {
                  setDetail(updated);
                  onChanged();
                }}
              />
            ) : (
              <p className="admin-muted">Lưu sản phẩm trước, sau đó khai báo thuộc tính và tạo tổ hợp SKU.</p>
            )}
          </div>

          {/* TAB 5: PHIÊN BẢN SKU */}
          <div className={`oc-tab-pane ${activeTab === 'variants' ? 'active' : ''}`}>
            {product ? (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h3 style={{ margin: '0 0 4px', fontSize: '15px', color: '#4c4d5a' }}>4. Quản lý phiên bản SKU</h3>
                    <p className="admin-muted" style={{ margin: 0 }}>
                      Mỗi tổ hợp thuộc tính có giá, tồn kho và mã SKU riêng. Tổng tồn: <b>{(product.variants || []).reduce((sum, item) => sum + item.stock, 0)}</b>
                    </p>
                  </div>
                  <button
                    className="primary admin-btn"
                    type="button"
                    onClick={() => setShowNewVariant((value) => !value)}
                  >
                    <Icon name={showNewVariant ? 'close' : 'plus'} size={14} />
                    {showNewVariant ? 'Đóng' : 'Tạo tổ hợp phiên bản'}
                  </button>
                </div>

                {showNewVariant && (
                  <VariantComposer product={product} busy={busy} onCreate={createVariants} skuContext={skuContext} />
                )}

                <VariantTable
                  variants={product.variants || []}
                  attributes={attributes}
                  drafts={variantEdits}
                  onDraftChange={updateVariantDraft}
                  busy={busy}
                  formId="admin-product-form"
                  skuContext={skuContext}
                  onAction={runProductAction}
                  onInventoryChanged={() => {
                    reload();
                    onChanged('Đã điều chỉnh tồn kho.');
                  }}
                />
              </div>
            ) : (
              <p className="admin-muted">Lưu sản phẩm trước, sau đó khai báo thuộc tính và tạo tổ hợp SKU. Giá và tồn kho sẽ được quản lý theo từng SKU.</p>
            )}
          </div>

          {/* TAB 6: TRẠNG THÁI MỞ BÁN */}
          {product && (
            <div className={`oc-tab-pane ${activeTab === 'status' ? 'active' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap', padding: '8px 0' }}>
                <div>
                  <h3 style={{ margin: '0 0 6px', fontSize: '15px', color: '#4c4d5a' }}>Trạng thái mở bán trên website</h3>
                  <p className="admin-muted" style={{ margin: 0 }}>
                    Hiện tại: <span className={`admin-status status-${product.status?.toLowerCase()}`}>{STATUS_LABEL[product.status] || product.status}</span>
                  </p>
                  <small className="hint" style={{ marginTop: '6px', display: 'block' }}>
                    Yêu cầu kích hoạt bán: Có ảnh sản phẩm, thương hiệu đang hoạt động và ít nhất 1 phiên bản bật bán.
                  </small>
                </div>
                <button
                  type="button"
                  className={`admin-btn ${product.status === 'ACTIVE' ? 'secondary' : 'primary'}`}
                  disabled={busy}
                  onClick={toggleProductStatus}
                >
                  {product.status === 'ACTIVE' ? 'Ẩn khỏi website' : product.status === 'HIDDEN' ? 'Đưa lên mở bán' : 'Khôi phục về nháp'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}



