import React, { useEffect, useState } from 'react';
import Header, { AnnouncementBar } from './Header.jsx';
import Footer from './Footer.jsx';
import Panels from './Panels.jsx';
import CompareBar from '../product/CompareBar.jsx';
import Icon from '../ui/Icon.jsx';
import { useCompare } from '../../context/CompareContext.jsx';
import { useLocation, useNavigate } from 'react-router-dom';

export default function Layout({ children }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const compare = useCompare();
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  const compareBarOpen = !isAdmin && pathname !== '/so-sanh' && (compare?.items?.length || 0) > 0 && !compare?.collapsed;
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowTop(window.scrollY > 300);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Bỏ qua tới nội dung chính
      </a>
      {!isAdmin && <AnnouncementBar />}
      {!isAdmin && <Header />}
      <div id="main">{children}</div>
      {!isAdmin && <Footer />}
      {!isAdmin && (
        <>
          <div className={`floating${compareBarOpen ? ' has-compare-bar' : ''}`}>
            {showTop && (
              <button
                type="button"
                className="floating-back-top"
                aria-label="Lên đầu trang"
                title="Lên đầu trang"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              >
                <Icon name="up" />
              </button>
            )}
            <button
              type="button"
              className="floating-support"
              aria-label="Hỗ trợ"
              title="Trung tâm hỗ trợ"
              onClick={() => navigate('/ho-tro')}
            >
              <Icon name="support" />
            </button>
          </div>
          <Panels />
          <CompareBar />
        </>
      )}
    </>
  );
}
