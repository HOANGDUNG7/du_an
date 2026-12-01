import React from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/common.jsx';

export default function NotFound() {
  return (
    <main className="standalone-page">
      <EmptyState
        title="Không tìm thấy trang"
        action={
          <Link className="primary" to="/">
            Về trang chủ
          </Link>
        }
      >
        Đường dẫn bạn mở không tồn tại hoặc đã được đổi.
      </EmptyState>
    </main>
  );
}
