import React, { useEffect, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { useTheme } from '../hooks/useTheme';

export const CustomCursorLayer: React.FC = () => {
  const { theme, customCursorEnabled } = useTheme();
  const prefersReducedMotion = useReducedMotion();
  const [isDesktopFinePointer, setIsDesktopFinePointer] = useState(false);
  const [visible, setVisible] = useState(false);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  const trailX = useSpring(mouseX, { stiffness: 320, damping: 28, mass: 0.45 });
  const trailY = useSpring(mouseY, { stiffness: 320, damping: 28, mass: 0.45 });
  const outerX = useSpring(mouseX, { stiffness: 170, damping: 24, mass: 0.7 });
  const outerY = useSpring(mouseY, { stiffness: 170, damping: 24, mass: 0.7 });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setIsDesktopFinePointer(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!isDesktopFinePointer || !customCursorEnabled || prefersReducedMotion) return;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        setVisible(false);
        return;
      }
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      setVisible(true);
    };

    const onLeave = () => setVisible(false);

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [isDesktopFinePointer, customCursorEnabled, prefersReducedMotion, mouseX, mouseY]);

  if (!isDesktopFinePointer || !customCursorEnabled || prefersReducedMotion || !visible) {
    return null;
  }

  const isPixel = theme.cursor.trailShape === 'pixel';

  return (
    <div className="fixed inset-0 pointer-events-none z-50" aria-hidden="true">
      <motion.div
        style={{
          x: trailX,
          y: trailY,
          translateX: '-50%',
          translateY: '-50%',
          backgroundColor: theme.cursor.trailColor,
          borderRadius: isPixel ? '2px' : '9999px',
        }}
        className="fixed top-0 left-0 w-2.5 h-2.5 opacity-60"
      />
      <motion.div
        style={{
          x: outerX,
          y: outerY,
          translateX: '-50%',
          translateY: '-50%',
          borderColor: theme.cursor.trailColor,
          borderRadius: isPixel ? '3px' : '9999px',
        }}
        className="fixed top-0 left-0 w-6 h-6 border opacity-35"
      />
    </div>
  );
};
