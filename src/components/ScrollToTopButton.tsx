import React, { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';
import { playSnap } from '../utils/uiSound';

interface ScrollToTopButtonProps {
  hidden?: boolean;
}

export const ScrollToTopButton: React.FC<ScrollToTopButtonProps> = ({ hidden = false }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (hidden) {
      setIsVisible(false);
      return;
    }
    const handleScroll = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      setIsVisible(scrollY > 500);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hidden]);

  const scrollToTop = () => {
    playSnap();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (hidden || !isVisible) return null;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="回到頁面頂部"
      title="回到頂部"
      className="fixed bottom-24 md:bottom-6 left-4 z-20 px-2.5 py-2 rounded-full bg-slate-900/95 hover:bg-amber-400 text-slate-200 hover:text-slate-950 border border-slate-700 hover:border-amber-300 shadow-lg shadow-black/50 backdrop-blur-md flex items-center gap-1 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      <ArrowUp className="w-3.5 h-3.5 shrink-0" />
      <span className="text-[11px] font-mono font-bold leading-none">TOP</span>
    </button>
  );
};
