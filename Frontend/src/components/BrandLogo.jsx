export default function BrandLogo({
  className = 'w-9 h-9',
  'aria-hidden': ariaHidden = true,
  ...rest
}) {
  return (
    <div
      aria-hidden={ariaHidden}
      className={`${className} rounded-xl bg-[#2D295E] dark:bg-[#1C253B] ring-1 ring-inset ring-white/10 dark:ring-[#323A54] flex items-center justify-center shrink-0 select-none overflow-hidden`}
      {...rest}
    >
      <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
        <path
          d="M 37.5 14 C 42.5 14 45.8 17.2 45.8 21.8 L 49.1 26.5 C 49.9 27.6 49.4 29.1 47.9 29.3 L 45.9 29.5 C 46.2 31.3 46.2 33 45.5 34.5 C 44.9 35.8 43.6 36.3 42 36.3 L 41.8 40.8 C 41.8 43.7 45.8 44.6 48.2 46 C 49.3 46.7 49.6 47.7 49.6 48.7 C 49.6 49.5 49 50 48 50 L 28.4 50 C 27.4 50 26.8 49.5 26.8 48.7 C 27.2 44.5 33.5 42.4 34.4 36.2 C 34.6 31.6 26.6 29 26.6 24 C 26.6 18 31.4 14 37.5 14 Z"
          className="fill-[#FFFFFF] dark:fill-[#8DB9F0]"
        />
        <path
          d="M 15.8 48.25 C 15.9 46.6 18.6 45.4 20.6 44.2 C 22.8 42.9 23.6 41.8 23.6 39.2 L 23.5 35.8 C 21.5 35.8 20.4 35.4 19.8 34.1 C 19.2 32.7 19.2 31.2 19.5 29.4 L 17.6 29.2 C 16.1 29 15.6 27.6 16.4 26.5 L 19.6 22 C 19.6 18.2 22.6 15.75 27 15.75 C 32.2 15.75 36 19 36 24.4 C 36 28.8 29.2 31.4 29.5 36.2 C 30.4 42 36 44.4 36.5 48.25"
          fill="none"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-[#8DB9F0] dark:stroke-[#F4F6FB]"
        />
        <circle
          cx="32"
          cy="41.5"
          r="4.5"
          fill="none"
          strokeWidth="2.4"
          className="stroke-[#2D295E] dark:stroke-[#1C253B]"
        />
        <circle cx="32" cy="41.5" r="3.8" className="fill-[#F5B69E]" />
      </svg>
    </div>
  );
}
