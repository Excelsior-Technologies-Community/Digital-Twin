import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle({ className = '' }) {
  const { isDarkMode, toggleTheme } = useTheme();
  const isTransitioningRef = useRef(false);

  const handleToggle = async (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!document.startViewTransition || prefersReducedMotion) {
      document.documentElement.classList.add('theme-transition-fallback');
      toggleTheme();
      setTimeout(() => {
        document.documentElement.classList.remove('theme-transition-fallback');
      }, 300);
      return;
    }

    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;

    try {
      const transition = document.startViewTransition(() => {
        flushSync(() => {
          toggleTheme();
        });
      });

      await transition.ready;

      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`
          ]
        },
        {
          duration: 650,
          easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
          pseudoElement: '::view-transition-new(root)'
        }
      );

      await transition.finished;
    } catch {
    } finally {
      isTransitioningRef.current = false;
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={isDarkMode}
      aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`p-2 rounded-full hover:bg-[#EEF0F8] dark:hover:bg-[#1B2032] text-[#111322] dark:text-[#F4F6FB] transition-transform duration-150 active:scale-90 flex items-center justify-center min-h-[44px] min-w-[44px] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2D295E] dark:focus-visible:ring-[#8DB9F0] dark:focus-visible:ring-offset-[#131724] ${className}`}
    >
      <span className="relative flex items-center justify-center w-5 h-5 pointer-events-none" aria-hidden="true">
        <Sun
          strokeWidth={1.75}
          aria-hidden="true"
          className={`w-5 h-5 absolute transition-all duration-300 ease-in-out transform ${
            isDarkMode
              ? 'rotate-0 scale-100 opacity-100 text-[#F4F6FB]'
              : '-rotate-90 scale-0 opacity-0 text-[#111322]'
          }`}
        />
        <Moon
          strokeWidth={1.75}
          aria-hidden="true"
          className={`w-5 h-5 absolute transition-all duration-300 ease-in-out transform ${
            isDarkMode
              ? 'rotate-90 scale-0 opacity-0 text-[#F4F6FB]'
              : 'rotate-0 scale-100 opacity-100 text-[#111322]'
          }`}
        />
      </span>
    </button>
  );
}

