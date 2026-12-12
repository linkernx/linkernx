import React, { useEffect, useRef, useState } from 'react';

/* Premium scroll reveal (Apple / SaaS style): content rises, scales a
   touch and settles with a long, soft ease as it enters the viewport.
   Runs once per element, then unobserves. Honours prefers-reduced-motion
   (content is shown immediately, no transform). */
export function Reveal({
  children,
  delay = 0,
  blur = false,
  className = ''
}: {
  children: React.ReactNode;
  delay?: number;
  blur?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      entries => {
        // Once only: never toggle back off. Repeating reveal on scroll
        // in/out caused visible flicker, especially around product rails.
        if (entries.some(entry => entry.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: '0px 0px 60px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal ${blur ? 'reveal-blur' : ''} ${visible ? 'is-visible' : ''} ${className}`}
      style={{ transitionDelay: visible ? `${delay}ms` : '0ms' }}
    >
      {children}
    </div>
  );
}
