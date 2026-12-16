import React, { useEffect, useRef } from 'react';
import { drawCritter } from '../critters/drawCritter';
import type { CharacterId, CritterAnimState, EquippedAccessories } from '../types';

interface CritterSpriteProps {
  characterId: CharacterId;
  anim?: CritterAnimState;
  size?: number;
  accessories?: EquippedAccessories;
}

export const CritterSprite: React.FC<CritterSpriteProps> = ({
  characterId,
  anim = 'idle',
  size = 84,
  accessories,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const render = (now: number) => {
      const t = (now - start) / 1000;
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(size * dpr);
      const h = Math.round(size * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);
      drawCritter(ctx, {
        characterId,
        x: size * 0.5,
        bottomY: size * 0.85,
        anim,
        time: t,
        scale: size / 84,
        accessories,
      });
      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [accessories, anim, characterId, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="block shrink-0 pointer-events-none"
      aria-hidden="true"
    />
  );
};
