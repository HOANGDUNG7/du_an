import { useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { formatDateTime } from '../lib/format.js';
import { ErrorState, Loading, Pagination } from '../components/ui/common.jsx';
import { DataTable, Feedback, FilterCard, FilterField, PageHeading, useAction } from './AdminShared.jsx';

const EMPTY_REVIEW_FILTER = { q: '', rating: '' };

export default function AdminReviews() {
  const [draftFilter, setDraftFilter] = useState(EMPTY_REVIEW_FILTER);
  const [appliedFilter, setAppliedFilter] = useState(EMPTY_REVIEW_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const action = useAction();

  const params = useMemo(
    () => ({
      q: appliedFilter.q.trim() || undefined,
      rating: appliedFilter.rating ? Number(appliedFilter.rating) : undefined,
      page: page - 1,
      size: 12,
    }),
    [appliedFilter, page]
  );

  const { data, loading, error, reload } = useAsync(
    () => api.admin.reviews(params),
    [JSON.stringify(params), reloadKey],
    { keepPrevious: true }
  );

  const applyFilter = () => {
    setPage(1);
    setAppliedFilter({ ...draftFilter });
  };

  const resetFilter = () => {
    setDraftFilter(EMPTY_REVIEW_FILTER);
    setAppliedFilter(EMPTY_REVIEW_FILTER);
    setPage(1);
  };

  const remove = async (review) => {
    if (!window.confirm(`Xóa đánh giá của "${review.authorName}" cho sản phẩm "${review.productName}"? Điểm sao trung bình sản phẩm sẽ được tính lại.`)) {
      return;
    }
    const res = await action.run(() => api.admin.deleteReview(review.id), 'Đã xóa đánh giá và cập nhật lại điểm sản phẩm.');
    if (res.ok) {
      reload();
      setReloadKey((k) => k + 1);
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="CHĂM SÓC KHÁCH HÀNG"
        title="Quản lý đánh giá sản phẩm"
        description="Theo dõi phản hồi sau mua hàng, lọc theo mức sao và xử lý các đánh giá vi phạm quy chuẩn."
        onToggleFilter={() => setFilterOpen((v) => !v)}
        filterOpen={filterOpen}
      />

      <Feedback error={action.error || error?.message} success={action.success} onDismiss={() => { action.setError(''); action.setSuccess(''); }} />

      <div className="oc-list-layout">
        <div className="oc-list-main">
          {error ? (
            <ErrorState error={error} onRetry={reload} />
          ) : loading && !data ? (
            <Loading label="Đang tải danh sách đánh giá…" />
          ) : (
            data && (
              <DataTable
                title="Danh sách đánh giá sản phẩm"
                columns={['Sản phẩm / Phân loại', 'Khách hàng / Mã đơn', 'Đánh giá', 'Nội dung & Ảnh', 'Thời gian', 'Thao tác']}
                rows={(data.content || []).map((r) => ({
                  key: r.id,
                  cells: [
                    <div>
                      <b>{r.productName || 'Sản phẩm'}</b>
                      {r.variantName && <small className="admin-table-sub">{r.variantName}</small>}
                    </div>,
                    <div>
                      <b>{r.authorName}</b>
                      {r.orderCode && <small className="admin-table-sub">Đơn: <code>{r.orderCode}</code></small>}
                    </div>,
                    <span style={{ color: '#f59e0b', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)} ({r.rating}/5)
                    </span>,
                    <div style={{ maxWidth: '320px' }}>
                      <p style={{ margin: 0, fontSize: '12px', color: 'var(--admin-slate-700)', whiteSpace: 'pre-wrap' }}>
                        {r.comment || <span className="admin-muted">(Không có nhận xét chữ)</span>}
                      </p>
                      {(r.images || []).length > 0 && (
                        <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
                          {r.images.map((url, idx) => (
                            <a key={`${url}-${idx}`} href={url} target="_blank" rel="noreferrer">
                              <img
                                src={url}
                                alt={`Ảnh ${idx + 1}`}
                                style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '4px', border: '1px solid var(--admin-slate-200)' }}
                              />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>,
                    formatDateTime(r.createdAt),
                    <button type="button" className="admin-action danger" disabled={action.busy} onClick={() => remove(r)}>
                      Xóa
                    </button>,
                  ],
                }))}
                empty="Chưa có đánh giá sản phẩm nào phù hợp với bộ lọc."
                footer={
                  <>
                    <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />
                    <span className="oc-table-summary">
                      Tổng cộng <b>{data.totalElements}</b> đánh giá
                    </span>
                  </>
                }
              />
            )
          )}
        </div>

        <FilterCard open={filterOpen} onSubmit={applyFilter} onReset={resetFilter}>
          <FilterField label="Khách hàng / Nội dung" htmlFor="filter-review-q">
            <input
              id="filter-review-q"
              placeholder="Tên khách, phân loại hoặc nhận xét…"
              value={draftFilter.q}
              onChange={(e) => setDraftFilter({ ...draftFilter, q: e.target.value })}
            />
          </FilterField>
          <FilterField label="Số sao đánh giá" htmlFor="filter-review-rating">
            <select
              id="filter-review-rating"
              value={draftFilter.rating}
              onChange={(e) => setDraftFilter({ ...draftFilter, rating: e.target.value })}
            >
              <option value="">— Tất cả mức sao —</option>
              <option value="5">5 Sao</option>
              <option value="4">4 Sao</option>
              <option value="3">3 Sao</option>
              <option value="2">2 Sao</option>
              <option value="1">1 Sao</option>
            </select>
          </FilterField>
        </FilterCard>
      </div>
    </>
  );
}
