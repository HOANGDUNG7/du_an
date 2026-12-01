// Hình minh họa sản phẩm vẽ bằng SVG theo phép chiếu xiên (oblique): mặt trước là hình chữ nhật,
// mặt trên lùi về phía sau-bên phải. Mọi vật thể dùng chung hệ tọa độ: gốc (0,0) là điểm giữa-cạnh trước-dưới cùng.
import React from 'react';

export function shade(hex, amt) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  if (Number.isNaN(n)) return hex;
  const target = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  const mix = (c) => Math.round((target - c) * p + c);
  const r = mix(n >> 16);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export const isDark = (hex) => {
  const n = parseInt(String(hex).replace('#', ''), 16);
  const r = n >> 16;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 110;
};

// Mặt phẳng nằm ngang ở độ cao z: u chạy sang phải, v chạy ra phía sau.
export const plane = (x = 0, y = 0, z = 0) => `matrix(1 0 0.5 -0.5 ${x} ${y - z})`;

// Khối hộp (bo góc) tạo bằng cách xếp chồng các lớp mặt phẳng.
export function Slab({ u0, u1, v0, v1, h, r = 0, x = 0, y = 0, z = 0, top, side, edge }) {
  const layers = [];
  const step = 1;
  for (let i = 0; i < h; i += step) {
    layers.push(
      <rect key={i} x={u0} y={v0} width={u1 - u0} height={v1 - v0} rx={r} ry={r} fill={side} transform={plane(x, y, z + i)} />
    );
  }
  return (
    <g>
      {layers}
      <rect x={u0} y={v0} width={u1 - u0} height={v1 - v0} rx={r} ry={r} fill={top} stroke={edge} strokeWidth={edge ? 0.8 : 0} transform={plane(x, y, z + h)} />
    </g>
  );
}

export const Shadow = ({ cx = 0, cy = 2, rx = 60, ry = 8, opacity = 0.1 }) => <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#000" opacity={opacity} />;
