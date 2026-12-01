import React from 'react';
import { useParams } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext.jsx';
import { Loading } from '../components/ui/common.jsx';
import Listing from './Listing.jsx';
import NotFound from './NotFound.jsx';

// Mọi danh mục (cả danh mục cha như Laptop, Bàn phím, Chuột, Phụ kiện lẫn danh mục con)
// đều mở trực tiếp vào trang danh sách & bộ lọc sản phẩm của danh mục đó.
export default function CategoryPage() {
  const { slug } = useParams();
  const { find, loading } = useCatalog();
  if (loading) return <Loading />;
  const category = find(slug);
  if (!category) return <NotFound />;
  return <Listing category={category} />;
}
