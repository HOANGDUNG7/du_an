import React from 'react';
import { Shadow, Slab, isDark, plane, shade } from './primitives.jsx';

// Hình minh họa dự phòng cho Hero banner khi chưa tải ảnh riêng.

const ROWS = [
  [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1, 1],
  [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.75],
  [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
  [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

export function Keyboard({ color, accent }) {
  const dark = isDark(color);
  const cap = dark ? shade(color, 0.16) : shade(color, -0.03);
  const capSide = shade(cap, -0.28);
  const keys = [];
  ROWS.forEach((row, ri) => {
    let cursor = 0;
    const v0 = 7 + ri * 10.2;
    row.forEach((w, ki) => {
      const u0 = -90 + cursor * 12 + 0.7;
      const width = w * 12 - 1.4;
      const isAccent = (ri === 4 && ki === 0) || (ri === 2 && ki === row.length - 1);
      keys.push(
        <g key={`${ri}-${ki}`}>
          <rect x={u0} y={v0} width={width} height={8.6} rx={1.6} fill={isAccent ? shade(accent, -0.25) : capSide} transform={plane(0, 0, 12)} />
          <rect x={u0} y={v0} width={width} height={8.6} rx={1.6} fill={isAccent ? accent : cap} transform={plane(0, 0, 15.5)} />
        </g>
      );
      cursor += w;
    });
  });
  return (
    <g>
      <Shadow cx={20} cy={-4} rx={120} ry={13} />
      <Slab u0={-92} u1={92} v0={0} v1={66} h={12} r={6} top={shade(color, -0.06)} side={shade(color, -0.28)} />
      <rect x={-87} y={4} width={174} height={58} rx={3} fill={shade(color, dark ? 0.06 : -0.16)} transform={plane(0, 0, 12)} />
      {keys}
    </g>
  );
}

export function Mouse({ color, accent }) {
  return (
    <g>
      <Shadow cx={12} cy={-4} rx={34} ry={9} />
      <Slab u0={-20} u1={20} v0={0} v1={54} h={13} r={16} top={color} side={shade(color, -0.3)} />
      <rect x={-12} y={4} width={24} height={30} rx={12} fill="#fff" opacity={0.16} transform={plane(0, 0, 13)} />
      <rect x={-0.6} y={30} width={1.2} height={24} fill={shade(color, -0.35)} transform={plane(0, 0, 13)} />
      <rect x={-2.6} y={34} width={5.2} height={10} rx={2.6} fill={accent} transform={plane(0, 0, 13.5)} />
    </g>
  );
}

export function Laptop({ color = '#a9c7e6', accent = '#ff6900' }) {
  return (
    <g>
      <Shadow cx={0} cy={18} rx={90} ry={10} />
      <path d="M-59 -76 L59 -76 L73 -8 L-73 -8 Z" fill={shade(color, -0.32)} />
      <path d="M-52 -69 L52 -69 L64 -14 L-64 -14 Z" fill="#26384a" />
      <path d="M-42 -60 L42 -60 L52 -22 L-52 -22 Z" fill="#eaf3fa" />
      <path d="M-73 -7 L73 -7 L94 18 L-94 18 Z" fill={shade(color, 0.1)} />
      <path d="M-47 0 L47 0 L40 8 L-40 8 Z" fill={shade(color, -0.15)} opacity="0.72" />
      <path d="M-18 12 L18 12 L14 15 L-14 15 Z" fill={accent} opacity="0.8" />
    </g>
  );
}
