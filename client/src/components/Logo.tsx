import { cn } from './ui';

export default function Logo({ variant = 'dark', size = 'md', className }: { variant?: 'dark' | 'light'; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const markSize = size === 'sm' ? 'h-8 w-8 rounded-[10px]' : size === 'lg' ? 'h-11 w-11 rounded-[14px]' : 'h-9 w-9 rounded-xl';
  const textSize = size === 'sm' ? 'text-[19px]' : size === 'lg' ? 'text-[27px]' : 'text-[23px]';
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span className={cn('relative inline-flex items-center justify-center bg-gradient-to-br from-[#9a8cff] via-brand-500 to-brand-700 shadow-[0_6px_16px_-6px_rgba(91,75,245,.8)]', markSize)}>
        <svg viewBox="0 0 32 32" className="h-[72%] w-[72%]" fill="none" aria-hidden="true">
          <path d="M8 23L16 8l8 15M11.6 18.2h8.8" stroke="#fff" strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24.5" cy="7.5" r="2.7" fill="#FFD166" />
        </svg>
      </span>
      <span className={cn('font-display font-extrabold tracking-[-0.045em]', textSize, variant === 'light' ? 'text-white' : 'text-ink-900')}>
        adverra<span className="text-brand-400">.</span>
      </span>
    </span>
  );
}
