import React, { lazy, Suspense } from 'react';
import { BrowserRouter, useRoutes } from 'react-router-dom';
import { Loading } from './components/ui/common.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { CatalogProvider, useCatalog } from './context/CatalogContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { CompareProvider } from './context/CompareContext.jsx';
import { UIProvider } from './context/UIContext.jsx';
import Layout from './components/layout/Layout.jsx';

const Home = lazy(() => import('./pages/Home.jsx'));
const CategoryPage = lazy(() => import('./pages/Category.jsx'));
const Listing = lazy(() => import('./pages/Listing.jsx'));
const ProductDetail = lazy(() => import('./pages/ProductDetail.jsx'));
const ComparePage = lazy(() => import('./pages/Compare.jsx'));
const CartPage = lazy(() => import('./pages/Cart.jsx'));
const Checkout = lazy(() => import('./pages/Checkout.jsx'));
const VnpaySandboxPage = lazy(() => import('./pages/VnpayPages.jsx').then((m) => ({ default: m.VnpaySandboxPage })));
const VnpayReturnPage = lazy(() => import('./pages/VnpayPages.jsx').then((m) => ({ default: m.VnpayReturnPage })));
const OrderSuccess = lazy(() => import('./pages/OrderSuccess.jsx'));
const Login = lazy(() => import('./pages/Auth.jsx').then((module) => ({ default: module.Login })));
const Register = lazy(() => import('./pages/Auth.jsx').then((module) => ({ default: module.Register })));
const ForgotPassword = lazy(() => import('./pages/Auth.jsx').then((module) => ({ default: module.ForgotPassword })));
const ResetPassword = lazy(() => import('./pages/Auth.jsx').then((module) => ({ default: module.ResetPassword })));
const Account = lazy(() => import('./pages/Account.jsx'));
const Support = lazy(() => import('./pages/Support.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const AdminProducts = lazy(() => import('./pages/AdminProducts.jsx'));

const ROUTES = [
  { path: '/admin', element: <AdminProducts /> },
  { path: '/admin/*', element: <AdminProducts /> },
  { path: '/', element: <Home /> },
  { path: '/danh-muc/:slug', element: <CategoryPage /> },
  { path: '/san-pham', element: <Listing /> },
  { path: '/san-pham/:slug', element: <ProductDetail /> },
  { path: '/so-sanh', element: <ComparePage /> },
  { path: '/gio-hang', element: <CartPage /> },
  { path: '/thanh-toan', element: <Checkout /> },
  { path: '/thanh-toan/vnpay-sandbox', element: <VnpaySandboxPage /> },
  { path: '/thanh-toan/vnpay-return', element: <VnpayReturnPage /> },
  { path: '/dat-hang-thanh-cong/:code', element: <OrderSuccess /> },
  { path: '/dang-nhap', element: <Login /> },
  { path: '/dang-ky', element: <Register /> },
  { path: '/quen-mat-khau', element: <ForgotPassword /> },
  { path: '/dat-lai-mat-khau', element: <ResetPassword /> },
  { path: '/tai-khoan/*', element: <Account /> },
  { path: '/ho-tro', element: <Support /> },
  { path: '*', element: <NotFound /> },
];

class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.error(error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="standalone-page">
        <div className="empty-state" role="alert">
          <h2>Trang gặp lỗi</h2>
          <p>Vui lòng tải lại trang. Nếu lỗi lặp lại, hãy liên hệ cửa hàng.</p>
          <button type="button" className="primary" onClick={() => window.location.reload()}>Tải lại trang</button>
        </div>
      </main>
    );
  }
}

function Routes() {
  const { error } = useCatalog();
  const view = useRoutes(ROUTES);
  return (
    <>
      {error && (
        <div className="server-banner" role="alert">
          Chưa kết nối được máy chủ ({error.message}). Một số nội dung có thể chưa hiển thị.
        </div>
      )}
      <Suspense fallback={<Loading label="Đang tải trang…" />}>
        {view}
      </Suspense>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <CatalogProvider>
          <AuthProvider>
            <CartProvider>
              <CompareProvider>
                <UIProvider>
                  <Layout>
                    <ErrorBoundary>
                      <Routes />
                    </ErrorBoundary>
                  </Layout>
                </UIProvider>
              </CompareProvider>
            </CartProvider>
          </AuthProvider>
        </CatalogProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
