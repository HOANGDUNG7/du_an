import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ProductEditor from '../pages/AdminProductEditor.jsx';
import { VariantFields, VariantTable } from '../pages/AdminVariantEditor.jsx';
import AttributeManager from '../pages/AdminAttributeManager.jsx';
import { api } from '../api/index.js';

vi.mock('../api/index.js', () => ({
  api: {
    admin: {
      product: vi.fn().mockResolvedValue({
        id: 1,
        name: 'Sản phẩm kiểm tra',
        categoryId: 1,
        brandId: 1,
        status: 'ACTIVE',
        description: '',
        sortOrder: 0,
        specs: [],
        images: [],
        variants: [],
      }),
      addProductImage: vi.fn(),
      addVariantImage: vi.fn(),
      deleteVariantImage: vi.fn(),
      addVariantColorImage: vi.fn(),
      deleteVariantColorImage: vi.fn(),
      updateProduct: vi.fn(),
      createProduct: vi.fn(),
      updateVariant: vi.fn(),
      addVariant: vi.fn(),
      addVariantsBulk: vi.fn(),
      adjustStock: vi.fn(),
      setVariantStatus: vi.fn(),
      deleteVariant: vi.fn(),
      addProductAttribute: vi.fn(),
      updateProductAttribute: vi.fn(),
      deleteProductAttribute: vi.fn(),
      reorderProductAttributes: vi.fn(),
      addAttributeValue: vi.fn(),
      updateAttributeValue: vi.fn(),
      deleteAttributeValue: vi.fn(),
      reorderAttributeValues: vi.fn(),
      addAttributeValueImage: vi.fn(),
      deleteAttributeValueImage: vi.fn(),
      reorderAttributeValueImages: vi.fn(),
      categories: vi.fn().mockResolvedValue([]),
      brands: vi.fn().mockResolvedValue([]),
    },
  },
}));

describe('Admin variant editor', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('selects one declared value from each independent attribute group', () => {
    const onChange = vi.fn();
    const attributes = [
      { id: 1, code: 'configuration', name: 'Cấu hình', values: [
        { id: 11, value: '16GB RAM + 512GB SSD' },
        { id: 12, value: '512GB' },
      ] },
      { id: 2, code: 'color', name: 'Màu sắc', values: [
        { id: 21, value: 'Bạc' },
        { id: 22, value: 'Xám' },
      ] },
    ];
    function ControlledFields() {
      const [value, setValue] = useState({ sku: '', attributeValueIds: [], price: '', promoPrice: '' });
      return <VariantFields value={value} onChange={(next) => {
        onChange(next);
        setValue(next);
      }} attributes={attributes} />;
    }
    render(<ControlledFields />);

    const configurationSelect = document.getElementById('variant-attribute-1');
    const colorSelect = document.getElementById('variant-attribute-2');
    expect(configurationSelect.querySelectorAll('option')).toHaveLength(3);
    expect(colorSelect.querySelectorAll('option')).toHaveLength(3);

    fireEvent.change(configurationSelect, { target: { value: '12' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({
      attributeValueIds: [12],
    }));
    fireEvent.change(colorSelect, { target: { value: '22' } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({
      attributeValueIds: [12, 22],
    }));
  });

  it('adds standalone attribute values before any SKU uses them', async () => {
    const updated = {
      id: 8,
      attributes: [{ id: 1, code: 'configuration', name: 'Cấu hình', displayType: 'TEXT', values: [{ id: 91, value: '16GB / 512GB', active: true, images: [] }] }],
      variants: [],
    };
    api.admin.addAttributeValue.mockResolvedValue(updated);
    const onUpdated = vi.fn();
    render(<AttributeManager product={{
      id: 8,
      attributes: [{ id: 1, code: 'configuration', name: 'Cấu hình', displayType: 'TEXT', values: [] }],
      variants: [],
    }} onUpdated={onUpdated} />);

    fireEvent.change(screen.getByLabelText('Giá trị mới Cấu hình'), { target: { value: '16GB / 512GB' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Thêm giá trị' }));

    await waitFor(() => {
      expect(api.admin.addAttributeValue).toHaveBeenCalledWith(8, 'configuration', {
        value: '16GB / 512GB',
        colorHex: null,
        active: true,
        sortOrder: 0,
      });
      expect(onUpdated).toHaveBeenCalledWith(updated);
    });
  });

  it('shows a newly created attribute group from the API response', async () => {
    const updated = {
      id: 8,
      variants: [],
      attributes: [
        { id: 1, code: 'color', name: 'Màu sắc', displayType: 'COLOR', values: [] },
        { id: 2, code: 'kich_thuoc', name: 'Kích thước', displayType: 'TEXT', values: [] },
      ],
    };
    api.admin.addProductAttribute.mockResolvedValue(updated);
    function ControlledAttributeManager() {
      const [product, setProduct] = useState({
        id: 8,
        variants: [],
        attributes: [{ id: 1, code: 'color', name: 'Màu sắc', displayType: 'COLOR', values: [] }],
      });
      return <AttributeManager product={product} onUpdated={setProduct} />;
    }

    render(<ControlledAttributeManager />);
    fireEvent.change(screen.getByLabelText('Tên nhóm thuộc tính mới'), { target: { value: 'Kích thước' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Thêm nhóm thuộc tính' }));

    expect(await screen.findByLabelText('Tên nhóm Kích thước')).toBeTruthy();
    expect(api.admin.addProductAttribute).toHaveBeenCalledWith(8, {
      code: 'kich_thuoc',
      name: 'Kích thước',
      displayType: 'TEXT',
      sortOrder: 1,
    });
  });

  it('shows backend field errors when a group cannot be created', async () => {
    api.admin.addProductAttribute.mockRejectedValue(Object.assign(
      new Error('Vui lòng kiểm tra lại thông tin.'),
      { fieldErrors: { code: 'Mã thuộc tính này đã tồn tại.' } }
    ));
    render(<AttributeManager product={{ id: 8, attributes: [], variants: [] }} onUpdated={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Tên nhóm thuộc tính mới'), { target: { value: 'Kích thước' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Thêm nhóm thuộc tính' }));

    expect(await screen.findByText(/Mã thuộc tính này đã tồn tại\./)).toBeTruthy();
  });

  it('allows changing the primary photo order in a color gallery', async () => {
    api.admin.reorderAttributeValueImages.mockResolvedValue({
      id: 8,
      variants: [],
      attributes: [{ id: 1, code: 'color', displayType: 'COLOR', values: [
        { id: 9, value: 'Midnight', images: [{ id: 2, url: '/second.png' }, { id: 1, url: '/first.png' }] },
      ] }],
    });
    render(
      <AttributeManager
        product={{
          id: 8,
          variants: [],
          attributes: [{ id: 1, code: 'color', displayType: 'COLOR', values: [
            { id: 9, value: 'Midnight', images: [{ id: 1, url: '/first.png' }, { id: 2, url: '/second.png' }] },
          ] }],
        }}
        onUpdated={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Đưa ảnh 2 Midnight lên' }));
    await waitFor(() => {
      expect(api.admin.reorderAttributeValueImages).toHaveBeenCalledWith(8, 9, [2, 1]);
    });
  });

  it('creates a draft product before attributes and SKUs are defined', async () => {
    api.admin.createProduct.mockResolvedValue({ id: 50, images: [], variants: [] });
    api.admin.categories.mockResolvedValue([{ id: 1, name: 'Laptop', children: [] }]);
    api.admin.brands.mockResolvedValue([{ id: 2, name: 'Novatek', status: 'ACTIVE' }]);
    const onCreated = vi.fn();

    render(
      <ProductEditor
        productId={null}
        onClose={vi.fn()}
        onCreated={onCreated}
        onChanged={vi.fn()}
      />
    );
    fireEvent.change(await screen.findByLabelText('Tên sản phẩm *'), { target: { value: 'MacBook Air M2' } });
    fireEvent.change(screen.getByLabelText('Danh mục *'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Thương hiệu *'), { target: { value: '2' } });
    fireEvent.click(screen.getByTitle('Lưu sản phẩm'));

    await waitFor(() => {
      expect(api.admin.createProduct).toHaveBeenCalledWith(expect.objectContaining({
        name: 'MacBook Air M2',
        categoryId: 1,
        brandId: 2,
      }));
      expect(api.admin.createProduct.mock.calls[0][0]).not.toHaveProperty('variant');
      expect(onCreated).toHaveBeenCalledWith(50);
    });
  });

  it('shows SKU attributes, price, stock controls, and status in the table editor', () => {
    render(
      <VariantTable
        variants={[{
          id: 2,
          sku: 'NOV-TEST-02',
          name: '16GB / 512GB · Silver',
          attributeValueIds: [11, 22],
          price: 100000,
          promoPrice: null,
          stock: 5,
          status: 'ACTIVE',
        }]}
        attributes={[
          { id: 1, code: 'configuration', name: 'Cấu hình', values: [{ id: 11, value: '16GB / 512GB' }] },
          { id: 2, code: 'color', name: 'Màu sắc', values: [{ id: 22, value: 'Silver', colorHex: '#dddddd' }] },
        ]}
        drafts={{}}
        onDraftChange={vi.fn()}
        busy={false}
        onAction={vi.fn()}
        onInventoryChanged={vi.fn()}
      />
    );

    expect(screen.getByText('Đang bán', { selector: 'span.admin-status' })).toBeTruthy();
    expect(screen.getByText('Cấu hình: 16GB / 512GB · Màu sắc: Silver')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Chỉnh sửa' }));
    expect(screen.getByText('Điều chỉnh nhanh tồn kho')).toBeTruthy();
  });

  it('renders an existing product in the editor without losing its status label', async () => {
    render(
      <ProductEditor
        productId={1}
        onClose={vi.fn()}
        onCreated={vi.fn()}
        onChanged={vi.fn()}
      />
    );

    expect(await screen.findByText(/Hiện tại:/)).toBeTruthy();
    expect(screen.getByText('Đang bán', { selector: 'span.admin-status' })).toBeTruthy();
    expect(screen.getByText('4. Quản lý phiên bản SKU')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tạo tổ hợp phiên bản' })).toBeTruthy();
  });

  it('preserves unsaved product fields when refreshed product data arrives after an image upload', async () => {
    const responseProduct = () => ({
      id: 1,
      name: 'Sản phẩm kiểm tra',
      categoryId: 1,
      brandId: 1,
      status: 'ACTIVE',
      description: '',
      sortOrder: 0,
      specs: [],
      images: [{ id: 2, url: '/image.png' }],
      variants: [],
    });
    api.admin.product.mockImplementation(async () => responseProduct());
    api.admin.addProductImage.mockResolvedValue(responseProduct());

    render(
      <ProductEditor
        productId={1}
        onClose={vi.fn()}
        onCreated={vi.fn()}
        onChanged={vi.fn()}
      />
    );

    const nameInput = await screen.findByLabelText('Tên sản phẩm *');
    fireEvent.change(nameInput, { target: { value: 'Tên sản phẩm mới' } });
    fireEvent.change(document.getElementById('admin-product-file-input'), {
      target: { files: [new File(['image'], 'image.png', { type: 'image/png' })] },
    });

    await waitFor(() => expect(api.admin.product).toHaveBeenCalledTimes(2));
    expect(nameInput.value).toBe('Tên sản phẩm mới');
  });

  it('creates only reviewed attribute combinations through the atomic bulk API', async () => {
    const product = {
      id: 1,
      name: 'Sản phẩm kiểm tra',
      categoryId: 1,
      brandId: 1,
      status: 'ACTIVE',
      description: '',
      sortOrder: 0,
      specs: [],
      images: [],
      variants: [],
      attributes: [
        { id: 10, code: 'color', name: 'Màu sắc', displayType: 'COLOR', values: [
          { id: 101, value: 'Bạc', active: true, colorHex: '#ddd', images: [] },
          { id: 102, value: 'Xám', active: true, colorHex: '#555', images: [] },
        ] },
        { id: 20, code: 'storage', name: 'Dung lượng', displayType: 'TEXT', values: [
          { id: 201, value: '256GB', active: true, images: [] },
          { id: 202, value: '512GB', active: true, images: [] },
        ] },
      ],
    };
    api.admin.product.mockResolvedValue(product);
    api.admin.addVariantsBulk.mockResolvedValue(product);
    api.admin.categories.mockResolvedValue([{ id: 1, name: 'Laptop', children: [] }]);
    api.admin.brands.mockResolvedValue([{ id: 1, name: 'Thương hiệu', status: 'ACTIVE' }]);

    render(
      <ProductEditor
        productId={1}
        onClose={vi.fn()}
        onCreated={vi.fn()}
        onChanged={vi.fn()}
      />
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Tạo tổ hợp phiên bản' }));
    fireEvent.click(screen.getByLabelText('Bạc'));
    fireEvent.click(screen.getByLabelText('256GB'));
    fireEvent.click(screen.getByRole('button', { name: 'Tạo tổ hợp' }));
    await screen.findByText('1 tổ hợp mới cần kiểm tra');
    const previewInputs = document.querySelectorAll('.admin-variant-preview-row input');
    fireEvent.change(previewInputs[0], { target: { value: 'NVT-SL-256' } });
    fireEvent.change(previewInputs[1], { target: { value: '12000000' } });
    fireEvent.change(previewInputs[3], { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận tạo 1 SKU' }));

    await waitFor(() => {
      expect(api.admin.addVariantsBulk).toHaveBeenCalledWith(1, [{
        sku: 'NVT-SL-256',
        attributeValueIds: [101, 201],
        price: 12000000,
        promoPrice: null,
        stock: 4,
      }]);
    });
  });

  it('updates SKU combinations through attributeValueIds without fixed color/configuration fields', async () => {
    const product = {
      id: 1,
      name: 'Sản phẩm kiểm tra',
      categoryId: 1,
      brandId: 1,
      status: 'ACTIVE',
      description: '',
      sortOrder: 0,
      specs: [],
      images: [],
      attributes: [
        { id: 10, code: 'color', name: 'Màu sắc', displayType: 'color', values: [
          { id: 101, value: 'Bạc', active: true, images: [] },
          { id: 102, value: 'Xám', active: true, images: [] },
        ] },
        { id: 20, code: 'storage', name: 'Dung lượng', displayType: 'select', values: [
          { id: 201, value: '512GB', active: true, images: [] },
        ] },
      ],
      variants: [{
        id: 12,
        sku: 'NOV-OLD',
        name: 'Mặc định',
        attributeValueIds: [101, 201],
        price: 100000,
        promoPrice: null,
        stock: 5,
        status: 'ACTIVE',
      }],
    };
    api.admin.product.mockResolvedValue(product);
    api.admin.updateProduct.mockResolvedValue(product);
    api.admin.updateVariant.mockResolvedValue(product);
    api.admin.categories.mockResolvedValue([{ id: 1, name: 'Laptop', children: [] }]);
    api.admin.brands.mockResolvedValue([{ id: 1, name: 'Thương hiệu', status: 'ACTIVE' }]);

    render(<ProductEditor productId={1} onClose={vi.fn()} onCreated={vi.fn()} onChanged={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Chỉnh sửa' }));
    fireEvent.change(document.getElementById('variant-12-attribute-10'), { target: { value: '102' } });
    fireEvent.change(document.getElementById('variant-12-price'), { target: { value: '125000' } });
    fireEvent.click(screen.getByTitle('Lưu sản phẩm'));

    await waitFor(() => {
      expect(api.admin.updateVariant).toHaveBeenCalledWith(12, expect.objectContaining({
        attributeValueIds: expect.arrayContaining([102, 201]),
        price: 125000,
      }));
      const payload = api.admin.updateVariant.mock.calls[0][1];
      expect(payload).not.toHaveProperty('colorValueId');
      expect(payload).not.toHaveProperty('configurationValueId');
    });
  });

});
