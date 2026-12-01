import React from 'react';
import { KIND_BY_CATEGORY } from '../../config/site.js';

export const kindOf = (categorySlug) => KIND_BY_CATEGORY[categorySlug] || null;

// Hiển thị ảnh thật nếu có; khi chưa có ảnh thì hiển thị khung placeholder tối giản, chuyên nghiệp.
export default function ProductArt({ imageUrl, color = '#e5e7eb', alt = '', className = '' }) {
  if (imageUrl) {
    return <img className={`art art-photo ${className}`} src={imageUrl} alt={alt} loading="lazy" />;
  }
  const hasSwatch = color && color !== '#2b2d32' && color !== '#e5e7eb';
  return (
    <svg
      className={`art art-placeholder ${className}`}
      viewBox="0 0 120 96"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={alt}
    >
      <rect x="10" y="10" width="100" height="76" rx="10" fill="#f3f4f6" stroke="#e5e7eb" strokeWidth="1.5" />
      <rect x="34" y="26" width="52" height="38" rx="6" fill="#ffffff" stroke="#d1d5db" strokeWidth="1.5" />
      <circle cx="47" cy="39" r="4.5" fill={hasSwatch ? color : '#9ca3af'} />
      <path d="M38 58l13-12 10 9 9-7 12 10H38z" fill={hasSwatch ? color : '#cbd5e1'} opacity="0.85" />
    </svg>
  );
}
