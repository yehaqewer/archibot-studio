import React, { useState, useRef } from 'react';
import { MoveHorizontal } from 'lucide-react';

export default function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = 'Raw Client Photo',
  afterLabel = 'Bot Output',
}) {
  const [position, setPosition] = useState(50);
  const containerRef = useRef(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(2, Math.min(98, pct)));
  };

  const handlePointerDown = (e) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e) => {
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className="relative w-full aspect-[16/10] bg-[#0B0D12] rounded-xl overflow-hidden select-none cursor-ew-resize border border-white/10 group"
    >
      {/* After Image (Full layer underneath) */}
      <img
        src={afterSrc}
        alt={afterLabel}
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain bg-[#090B0F]"
      />

      {/* Before Image (Clipped to left side) */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        <img
          src={beforeSrc}
          alt={beforeLabel}
          draggable={false}
          className="absolute inset-0 w-full h-full object-contain bg-[#090B0F]"
        />
      </div>

      {/* Divider Line */}
      <div
        className="absolute top-0 bottom-0 w-0.5 bg-[#E2B86B] shadow-[0_0_12px_rgba(226,184,107,0.8)] pointer-events-none"
        style={{ left: `${position}%` }}
      >
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-[#11151E] border-2 border-[#E2B86B] flex items-center justify-center shadow-lg text-[#E2B86B]">
          <MoveHorizontal className="w-4 h-4" />
        </div>
      </div>

      {/* Corner Badges */}
      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md text-[11px] font-medium bg-black/70 backdrop-blur-md text-zinc-200 border border-white/10 pointer-events-none">
        {beforeLabel}
      </span>
      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#E2B86B]/90 text-[#0B0D11] font-semibold shadow pointer-events-none">
        {afterLabel}
      </span>
    </div>
  );
}
