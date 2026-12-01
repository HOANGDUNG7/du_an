import React, { useEffect, useState } from 'react';
import '../../styles/shop.css';
import { Link } from 'react-router-dom';
import { api } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDateTime } from '../../lib/format.js';
import { useAsync } from '../../lib/useAsync.js';
import ProductArt from '../art/ProductArt.jsx';
import { EmptyState, ErrorState, Loading, Pagination } from '../ui/common.jsx';

export const RATING_LABELS = {
  5: 'Tuyệt vời',
  4: 'Hài lòng',
  3: 'Bình thường',
  2: 'Không hài lòng',
  1: 'Rất tệ',
};

const QUICK_TAGS_BY_RATING = {
  5: [
    'Chất lượng sản phẩm tuyệt vời',
    'Đóng gói chắc chắn, cẩn thận',
    'Giao hàng rất nhanh',
    'Sản phẩm đúng mô tả, đáng tiền',
    'Shop tư vấn và hỗ trợ nhiệt tình',
  ],
  4: [
    'Sản phẩm tốt trong tầm giá',
    'Đóng gói cẩn thận',
    'Giao hàng đúng hẹn',
    'Thiết kế đẹp, hoàn thiện tốt',
  ],
  3: [
    'Chất lượng tạm ổn',
    'Đóng gói bình thường',
    'Giao hàng hơi chậm',
  ],
  2: [
    'Chất lượng chưa như kỳ vọng',
    'Đóng gói sơ sài',
  ],
  1: [
    'Sản phẩm không giống mô tả',
    'Trải nghiệm chưa tốt',
  ],
};

export function StarRating({ value = 5, size = 16, interactive = false, onChange }) {
  const [hover, setHover] = useState(0);
  const activeValue = hover || Math.round(Number(value) || 0);

  return (
    <span className={`star-rating${interactive ? ' interactive' : ''}`} role={interactive ? 'radiogroup' : undefined} aria-label={interactive ? 'Chọn số sao đánh giá' : `${value} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= activeValue;
        if (!interactive) {
          return (
            <svg key={star} width={size} height={size} viewBox="0 0 24 24" className={`star-icon${filled ? ' filled' : ''}`} aria-hidden="true">
              <path d="M12 2.5l2.93 5.95 6.57.95-4.75 4.63 1.12 6.54L12 17.48l-5.87 3.09 1.12-6.54L2.5 9.4l6.57-.95L12 2.5z" />
            </svg>
          );
        }
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={Math.round(value) === star}
            aria-label={`${star} sao - ${RATING_LABELS[star]}`}
            className={`star-btn${filled ? ' filled' : ''}`}
            onMouseEnter={() => setHover(star)}
            onMouseLeave={() => setHover(0)}
            onClick={() => onChange?.(star)}
          >
            <svg width={size} height={size} viewBox="0 0 24 24" className={`star-icon${filled ? ' filled' : ''}`} aria-hidden="true">
              <path d="M12 2.5l2.93 5.95 6.57.95-4.75 4.63 1.12 6.54L12 17.48l-5.87 3.09 1.12-6.54L2.5 9.4l6.57-.95L12 2.5z" />
            </svg>
          </button>
        );
      })}
    </span>
  );
}

export function ReviewModal({ item, orderCode, onClose, onSubmitted }) {
  const toast = useToast();
  const readOnly = Boolean(item?.reviewed);
  const [rating, setRating] = useState(item?.reviewRating || 5);
  const [comment, setComment] = useState(item?.reviewComment || '');
  const [images, setImages] = useState(item?.reviewImages || []);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!item) return null;

  const quickTags = QUICK_TAGS_BY_RATING[rating] || QUICK_TAGS_BY_RATING[5];

  const appendTag = (tag) => {
    if (readOnly) return;
    setComment((prev) => {
      if (prev.includes(tag)) return prev;
      const sep = prev.trim() ? (prev.trim().endsWith('.') ? ' ' : '. ') : '';
      return `${prev.trim()}${sep}${tag}.`.slice(0, 1000);
    });
  };

  const handleFiles = async (fileList) => {
    if (!fileList?.length || readOnly) return;
    const remaining = 5 - images.length;
    if (remaining <= 0) {
      setError('Mỗi đánh giá đính kèm tối đa 5 hình ảnh.');
      return;
    }
    setError('');
    setUploading(true);
    const chosen = Array.from(fileList).slice(0, remaining);
    const uploadedUrls = [];
    for (const file of chosen) {
      if (file.size > 20 * 1024 * 1024) {
        setError(`Ảnh "${file.name}" vượt quá 20MB.`);
        continue;
      }
      try {
        const body = new FormData();
        body.append('file', file);
        // eslint-disable-next-line no-await-in-loop
        const res = await api.reviews.uploadImage(body);
        if (res?.url) uploadedUrls.push(res.url);
      } catch (err) {
        setError(err.message || 'Không tải được ảnh đánh giá.');
      }
    }
    if (uploadedUrls.length) {
      setImages((prev) => [...prev, ...uploadedUrls].slice(0, 5));
    }
    setUploading(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (readOnly) {
      onClose?.();
      return;
    }
    const orderItemId = item.orderItemId ?? item.id;
    if (!orderItemId) {
      setError('Không xác định được sản phẩm trong đơn hàng để đánh giá.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const created = await api.reviews.create({
        orderItemId,
        rating,
        comment: comment.trim(),
        images,
      });
      toast('Cảm ơn bạn đã đánh giá sản phẩm!');
      onSubmitted?.(created);
      onClose?.();
    } catch (err) {
      setError(err.message || 'Chưa gửi được đánh giá. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="review-modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <section className="review-modal" role="dialog" aria-modal="true" aria-labelledby="review-modal-title">
        <div className="review-modal-header">
          <div className="review-modal-title-group">
            <h2 id="review-modal-title">{readOnly ? 'Đánh giá của bạn' : 'Đánh giá sản phẩm'}</h2>
            {orderCode && <span className="review-order-pill">Đơn hàng #{orderCode}</span>}
          </div>
          <button type="button" className="review-modal-close" aria-label="Đóng" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form className="review-modal-body" onSubmit={submit}>
          <div className="review-product-summary">
            <div className="review-product-thumb">
              <ProductArt categorySlug={item.categorySlug} imageUrl={item.imageUrl} color="#c9ced6" alt="" />
            </div>
            <div className="review-product-meta">
              <strong>{item.productName}</strong>
              {item.variantName && <p>Phân loại: {item.variantName}</p>}
              {readOnly && item.reviewedAt && <small>Đã đánh giá lúc {formatDateTime(item.reviewedAt)}</small>}
            </div>
          </div>

          {error && <div className="notice error-notice" role="alert">{error}</div>}

          <div className="review-rating-picker">
            <span className="review-rating-label">Chất lượng sản phẩm</span>
            <div className="review-rating-stars">
              <StarRating value={rating} size={34} interactive={!readOnly} onChange={setRating} />
              <span className={`review-rating-badge rate-${rating}`}>{RATING_LABELS[rating]}</span>
            </div>
          </div>

          {!readOnly && (
            <div className="review-quick-tags" aria-label="Gợi ý nhận xét nhanh">
              {quickTags.map((tag) => {
                const isSelected = comment.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    className={`review-tag-chip${isSelected ? ' active' : ''}`}
                    onClick={() => appendTag(tag)}
                  >
                    <span>{isSelected ? '✓' : '+'}</span> {tag}
                  </button>
                );
              })}
            </div>
          )}

          <div className="review-comment-field">
            <div className="review-field-head">
              <label htmlFor="review-comment">Nhận xét chi tiết</label>
              {!readOnly && <small className="review-char-count">{comment.length}/1000 ký tự</small>}
            </div>
            <textarea
              id="review-comment"
              rows={4}
              maxLength={1000}
              readOnly={readOnly}
              placeholder="Hãy chia sẻ cảm nhận của bạn về chất lượng sản phẩm, thiết kế, hiệu năng để giúp người mua khác nhé…"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>

          <div className="review-images-field">
            <div className="review-field-head">
              <span>Hình ảnh thực tế ({images.length}/5)</span>
              {!readOnly && <small className="review-char-count">JPG, PNG, WEBP · Tối đa 20MB/ảnh</small>}
            </div>
            <div className="review-image-previews">
              {images.map((url, idx) => (
                <div key={`${url}-${idx}`} className="review-image-thumb">
                  <img src={url} alt={`Ảnh đánh giá ${idx + 1}`} />
                  {!readOnly && (
                    <button
                      type="button"
                      aria-label={`Xóa ảnh ${idx + 1}`}
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
              {!readOnly && images.length < 5 && (
                <label className={`review-upload-tile${uploading ? ' busy' : ''}`}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                  <span>{uploading ? 'Đang tải…' : 'Thêm ảnh'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploading || busy}
                    onChange={(e) => {
                      handleFiles(e.target.files);
                      e.target.value = '';
                    }}
                    hidden
                  />
                </label>
              )}
            </div>
          </div>

          <div className="review-modal-footer">
            <button type="button" className="review-btn-cancel" onClick={onClose} disabled={busy}>
              {readOnly ? 'Đóng' : 'Trở lại'}
            </button>
            {!readOnly && (
              <button type="submit" className="review-btn-submit" disabled={busy || uploading}>
                {busy ? 'Đang gửi…' : 'Hoàn thành đánh giá'}
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}

export function ProductReviewsSection({ productSlug, productName, onStatsLoaded }) {
  const { user } = useAuth() || {};
  const [filter, setFilter] = useState('ALL'); // ALL | 5 | 4 | 3 | 2 | 1 | COMMENT | IMAGES
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeModalItem, setActiveModalItem] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);

  const queryParams = {
    rating: ['1', '2', '3', '4', '5'].includes(filter) ? Number(filter) : undefined,
    hasComment: filter === 'COMMENT' ? true : undefined,
    hasImages: filter === 'IMAGES' ? true : undefined,
    page: page - 1,
    size: 5,
  };

  const { data, loading, error, reload } = useAsync(
    () => (api.reviews?.byProduct ? api.reviews.byProduct(productSlug, queryParams) : Promise.resolve(null)),
    [productSlug, filter, page, reloadKey],
    { keepPrevious: true }
  );

  const pendingQuery = useAsync(
    () => (user && api.reviews?.pending ? api.reviews.pending({ productSlug }).catch(() => []) : Promise.resolve([])),
    [user?.id, productSlug, reloadKey]
  );

  useEffect(() => {
    setPage(1);
    setFilter('ALL');
  }, [productSlug]);

  useEffect(() => {
    if (data?.summary && onStatsLoaded) {
      onStatsLoaded(data.summary);
    }
  }, [data?.summary]); // eslint-disable-line react-hooks/exhaustive-deps

  const summary = data?.summary || {
    averageRating: 0,
    totalReviews: 0,
    starCounts: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    withCommentCount: 0,
    withImagesCount: 0,
  };
  const reviewsPage = data?.reviews || { content: [], totalElements: 0, totalPages: 1 };
  const pendingItems = pendingQuery.data || [];

  const changeFilter = (nextFilter) => {
    setFilter(nextFilter);
    setPage(1);
  };

  const refreshAll = () => {
    setReloadKey((k) => k + 1);
    reload();
    pendingQuery.reload();
  };

  return (
    <section className="product-info-section product-reviews-section" id="product-reviews">
      <h2>Đánh giá & Nhận xét {productName ? `– ${productName}` : ''}</h2>

      {pendingItems.length > 0 && (
        <div className="verified-purchase-prompt" role="region" aria-label="Sản phẩm chờ bạn đánh giá">
          <div>
            <strong>✓ Bạn đã mua sản phẩm này</strong>
            <p>
              Đơn hàng <b>#{pendingItems[0].orderCode}</b> ({pendingItems[0].variantName || 'Phiên bản tiêu chuẩn'}) đã hoàn thành. Hãy chia sẻ đánh giá thực tế của bạn!
            </p>
          </div>
          <button
            type="button"
            className="primary"
            onClick={() => setActiveModalItem(pendingItems[0])}
          >
            ★ Viết đánh giá ngay
          </button>
        </div>
      )}

      <div className="reviews-overview-box">
        <div className="reviews-score-col">
          <div className="reviews-big-score">
            <strong>{summary.totalReviews > 0 ? Number(summary.averageRating).toFixed(1) : '0.0'}</strong>
            <span>trên 5</span>
          </div>
          <StarRating value={summary.totalReviews > 0 ? summary.averageRating : 5} size={20} />
          <small>{summary.totalReviews} đánh giá từ khách đã mua hàng</small>
        </div>

        <div className="reviews-bars-col" aria-label="Phân bổ số sao">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = summary.starCounts?.[star] || 0;
            const pct = summary.totalReviews > 0 ? Math.round((count / summary.totalReviews) * 100) : 0;
            return (
              <div key={star} className="review-bar-row">
                <span className="review-bar-star">{star} ★</span>
                <div className="review-bar-track">
                  <div className="review-bar-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="review-bar-count">{count}</span>
              </div>
            );
          })}
        </div>

        <div className="reviews-filter-pills" role="tablist" aria-label="Lọc đánh giá">
          <button type="button" role="tab" aria-selected={filter === 'ALL'} className={filter === 'ALL' ? 'active' : ''} onClick={() => changeFilter('ALL')}>
            Tất cả ({summary.totalReviews})
          </button>
          {[5, 4, 3, 2, 1].map((star) => (
            <button
              key={star}
              type="button"
              role="tab"
              aria-selected={filter === String(star)}
              className={filter === String(star) ? 'active' : ''}
              onClick={() => changeFilter(String(star))}
            >
              {star} Sao ({summary.starCounts?.[star] || 0})
            </button>
          ))}
          <button type="button" role="tab" aria-selected={filter === 'COMMENT'} className={filter === 'COMMENT' ? 'active' : ''} onClick={() => changeFilter('COMMENT')}>
            Có bình luận ({summary.withCommentCount || 0})
          </button>
          <button type="button" role="tab" aria-selected={filter === 'IMAGES'} className={filter === 'IMAGES' ? 'active' : ''} onClick={() => changeFilter('IMAGES')}>
            Có hình ảnh ({summary.withImagesCount || 0})
          </button>
        </div>
      </div>

      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data && <Loading label="Đang tải đánh giá…" />}

      {!loading && reviewsPage.content.length === 0 ? (
        <div className="reviews-empty">
          <EmptyState
            title={filter === 'ALL' ? 'Chưa có đánh giá nào cho sản phẩm này' : 'Không có đánh giá phù hợp với bộ lọc'}
            action={
              filter !== 'ALL' ? (
                <button type="button" className="secondary" onClick={() => changeFilter('ALL')}>
                  Xem tất cả đánh giá
                </button>
              ) : user ? (
                <Link className="secondary" to="/tai-khoan/don-hang?status=COMPLETED">
                  Đánh giá từ đơn hàng đã mua
                </Link>
              ) : null
            }
          >
            {filter === 'ALL'
              ? 'Chỉ khách hàng đã mua và nhận hàng thành công mới có thể gửi đánh giá nhằm đảm bảo tính khách quan.'
              : 'Hãy thử chọn mức số sao khác.'}
          </EmptyState>
        </div>
      ) : (
        <div className="reviews-list">
          {reviewsPage.content.map((rev) => (
            <article key={rev.id} className="review-card">
              <div className="review-avatar" aria-hidden="true">
                {(rev.authorName || 'K').charAt(0).toUpperCase()}
              </div>
              <div className="review-content">
                <div className="review-author-line">
                  <strong>{rev.authorName}</strong>
                  {rev.verifiedPurchase && (
                    <span className="verified-badge">✓ Đã mua hàng tại Qubix</span>
                  )}
                </div>
                <div className="review-meta-line">
                  <StarRating value={rev.rating} size={14} />
                  <span className="review-date">{formatDateTime(rev.createdAt)}</span>
                  {rev.variantName && (
                    <span className="review-variant-tag">Phân loại hàng: {rev.variantName}</span>
                  )}
                </div>
                {rev.comment ? (
                  <p className="review-text">{rev.comment}</p>
                ) : (
                  <p className="review-text muted">Khách hàng đánh giá {rev.rating} sao ({RATING_LABELS[rev.rating]}).</p>
                )}
                {rev.images?.length > 0 && (
                  <div className="review-gallery">
                    {rev.images.map((imgUrl, idx) => (
                      <button
                        key={`${imgUrl}-${idx}`}
                        type="button"
                        className="review-gallery-item"
                        onClick={() => setLightboxImage(imgUrl)}
                        aria-label={`Phóng to ảnh đánh giá ${idx + 1}`}
                      >
                        <img src={imgUrl} alt="" loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {reviewsPage.totalPages > 1 && (
        <Pagination page={page} totalPages={reviewsPage.totalPages} onChange={setPage} />
      )}

      {activeModalItem && (
        <ReviewModal
          item={activeModalItem}
          orderCode={activeModalItem.orderCode}
          onClose={() => setActiveModalItem(null)}
          onSubmitted={refreshAll}
        />
      )}

      {lightboxImage && (
        <div className="review-modal-backdrop" role="presentation" onClick={() => setLightboxImage(null)}>
          <div className="review-lightbox" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxImage} alt="Ảnh thực tế từ khách hàng" />
            <button type="button" className="review-modal-close" aria-label="Đóng ảnh" onClick={() => setLightboxImage(null)}>×</button>
          </div>
        </div>
      )}
    </section>
  );
}
