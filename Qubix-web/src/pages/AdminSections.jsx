import { lazy, Suspense } from 'react';
import { Loading } from '../components/ui/common.jsx';

const HomeContent = lazy(() => import('./AdminHomeContent.jsx'));
const Overview = lazy(() => import('./AdminOverview.jsx'));
const Orders = lazy(() => import('./AdminOrders.jsx'));
const Vouchers = lazy(() => import('./AdminVouchers.jsx'));
const Categories = lazy(() => import('./AdminCategories.jsx'));
const Brands = lazy(() => import('./AdminBrands.jsx'));
const Inventory = lazy(() => import('./AdminInventory.jsx'));
const Accounts = lazy(() => import('./AdminAccounts.jsx'));
const Reports = lazy(() => import('./AdminReports.jsx'));
const Reviews = lazy(() => import('./AdminReviews.jsx'));
const Settings = lazy(() => import('./AdminSettings.jsx'));

const SECTIONS = {
  'home-content': HomeContent,
  dashboard: Overview,
  orders: Orders,
  vouchers: Vouchers,
  categories: Categories,
  brands: Brands,
  inventory: Inventory,
  accounts: Accounts,
  reports: Reports,
  reviews: Reviews,
  settings: Settings,
};

export default function AdminSectionView({ section, onNavigate }) {
  const Section = SECTIONS[section] || Overview;
  return (
    <Suspense fallback={<Loading label="Đang tải mục quản trị…" />}>
      <Section onNavigate={onNavigate} />
    </Suspense>
  );
}
