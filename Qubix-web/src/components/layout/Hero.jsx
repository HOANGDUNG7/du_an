import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HERO_SLIDES } from '../../data/heroSlides.js';
import { Keyboard, Laptop, Mouse } from '../art/arts.jsx';

function HeroArt({ kind }) {
  return (
    <svg viewBox="0 0 760 480" role="img" aria-label="" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id="heroNum" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff6900" />
          <stop offset="1" stopColor="#ffb98a" />
        </linearGradient>
        <radialGradient id="heroGlow" cx="0.5" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#ffe8a8" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ffe8a8" stopOpacity="0" />
        </radialGradient>
      </defs>
      {kind === 'keyboard' && (
        <g>
          <text x="40" y="270" fontSize="300" fontWeight="800" letterSpacing="-10" fill="url(#heroNum)" fontFamily="Arial, Helvetica, sans-serif">75</text>
          <text x="470" y="270" fontSize="130" fontWeight="800" fill="url(#heroNum)" fontFamily="Arial, Helvetica, sans-serif">%</text>
          <g transform="translate(300 400) scale(2.35)"><Keyboard color="#a9c7e6" accent="#ff6900" /></g>
          <g transform="translate(600 392) scale(2.1)"><Mouse color="#eceff3" accent="#ff6900" /></g>
        </g>
      )}
      {kind === 'mouse' && (
        <g>
          <ellipse cx="400" cy="290" rx="310" ry="170" fill="url(#heroGlow)" />
          <g transform="translate(380 340) scale(3.2)"><Mouse color="#2b2d32" accent="#ff6900" /></g>
        </g>
      )}
      {kind === 'laptop' && (
        <g>
          <ellipse cx="380" cy="350" rx="300" ry="90" fill="url(#heroGlow)" />
          <g transform="translate(380 320) scale(3.2)"><Laptop color="#a9c7e6" accent="#ff6900" /></g>
        </g>
      )}
    </svg>
  );
}

export default function Hero({ slides = HERO_SLIDES }) {
  const [active, setActive] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [manualPaused, setManualPaused] = useState(false);
  const [touchStart, setTouchStart] = useState(null);
  const [touchEnd, setTouchEnd] = useState(null);
  const [dragStartX, setDragStartX] = useState(null);
  const total = slides.length;
  const isPaused = hoverPaused || manualPaused;

  useEffect(() => {
    if (!total) return undefined;
    setActive((index) => Math.min(index, Math.max(total - 1, 0)));
  }, [total]);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (total <= 1 || reduce || isPaused) return undefined;
    const id = setInterval(() => setActive((i) => (i + 1) % total), 5500);
    return () => clearInterval(id);
  }, [isPaused, total, active]);

  if (!total) return null;

  const step = (n) => setActive((i) => (i + n + total) % total);

  const minSwipeDistance = 50;

  const onTouchStart = (e) => {
    setTouchEnd(null);
    if (e.targetTouches && e.targetTouches[0]) {
      setTouchStart(e.targetTouches[0].clientX);
    }
  };

  const onTouchMove = (e) => {
    if (e.targetTouches && e.targetTouches[0]) {
      setTouchEnd(e.targetTouches[0].clientX);
    }
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    if (distance > minSwipeDistance) {
      step(1);
    } else if (distance < -minSwipeDistance) {
      step(-1);
    }
  };

  const onMouseDown = (e) => {
    if (total <= 1 || e.button !== 0) return;
    setDragStartX(e.clientX);
  };

  const onMouseUp = (e) => {
    if (dragStartX == null) return;
    const diff = dragStartX - e.clientX;
    setDragStartX(null);
    if (Math.abs(diff) > minSwipeDistance) {
      step(diff > 0 ? 1 : -1);
    }
  };

  const currentSlide = slides[active] || slides[0];
  const resolvedWidth = Number(currentSlide?.bannerWidth) || null;
  const resolvedHeight = Number(currentSlide?.bannerHeight) || null;
  const heroStyle = {
    ...(resolvedWidth ? { width: `min(100%, ${resolvedWidth}px)`, maxWidth: `${resolvedWidth}px`, marginInline: 'auto' } : null),
    ...(resolvedHeight ? { height: `${resolvedHeight}px`, minHeight: `${resolvedHeight}px`, maxHeight: 'none', aspectRatio: 'auto' } : null),
  };

  return (
    <section
      className="hero"
      style={Object.keys(heroStyle).length ? heroStyle : undefined}
      aria-roledescription="carousel"
      aria-label="Nổi bật"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => {
        setHoverPaused(false);
        setDragStartX(null);
      }}
      onFocus={() => setHoverPaused(true)}
      onBlur={() => setHoverPaused(false)}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onMouseDown={onMouseDown}
      onMouseUp={onMouseUp}
    >
      <div
        className="hero-track"
        style={{ transform: `translate3d(-${active * 100}%, 0, 0)` }}
      >
        {slides.map((s, i) => (
          <div
            key={`${s.id}-${i}`}
            className={`hero-slide${i === active ? ' active' : ''}${s.dark ? ' dark' : ''}${s.imageUrl ? ' has-image' : ''}`}
            style={{ background: s.tint }}
            aria-hidden={i !== active}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} trên ${total}`}
          >
            {s.imageUrl ? (
              <Link to={s.to} className="hero-art hero-art-link" draggable={false} tabIndex={i === active ? 0 : -1} aria-label={s.title}>
                <img src={s.imageUrl} alt={s.title} draggable={false} />
              </Link>
            ) : (
              <>
                <div className="hero-copy">
                  <span className="hero-eyebrow">{s.eyebrow}</span>
                  <h2>{s.title}</h2>
                  <p className="hero-sub">{s.subtitle}</p>
                  {s.meta && <p className="hero-meta">{s.meta}</p>}
                  <Link to={s.to} className="hero-cta" tabIndex={i === active ? 0 : -1}>
                    Tìm hiểu thêm
                  </Link>
                </div>
                <div className="hero-art">
                  <HeroArt kind={s.art} />
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      {total > 1 && (
        <>
          <button type="button" className="hero-prev" aria-label="Banner trước" onClick={() => step(-1)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button type="button" className="hero-next" aria-label="Banner tiếp theo" onClick={() => step(1)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
          <div className="hero-dashes">
            {slides.map((s, i) => (
              <button
                key={`${s.id}-${i}`}
                type="button"
                className={`${i === active ? 'on' : ''}${isPaused ? ' paused' : ''}`}
                aria-label={`Chuyển tới banner ${i + 1}`}
                aria-current={i === active}
                onClick={() => setActive(i)}
              >
                <span className="hero-dash-fill" />
              </button>
            ))}
            <button
              type="button"
              className="hero-play-toggle"
              aria-label={manualPaused ? 'Phát tự động' : 'Tạm dừng trình chiếu'}
              title={manualPaused ? 'Phát tự động' : 'Tạm dừng'}
              onClick={() => setManualPaused((v) => !v)}
            >
              {manualPaused ? (
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <polygon points="6 4 20 12 6 20 6 4" />
                </svg>
              ) : (
                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              )}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
