import { AtSign, Camera, Ghost, Globe, Link2, MessageCircle, Music2, Play, Smartphone } from 'lucide-react';
import { cn } from './ui';
import type { LucideIcon } from 'lucide-react';

const MAP: Record<string, { icon: LucideIcon; bg: string }> = {
  website: { icon: Globe, bg: 'bg-sky-50 text-sky-600' },
  mobile_app: { icon: Smartphone, bg: 'bg-indigo-50 text-indigo-600' },
  facebook: { icon: MessageCircle, bg: 'bg-blue-50 text-blue-600' },
  instagram: { icon: Camera, bg: 'bg-pink-50 text-pink-600' },
  youtube: { icon: Play, bg: 'bg-red-50 text-red-600' },
  tiktok: { icon: Music2, bg: 'bg-slate-900 text-white' },
  x: { icon: AtSign, bg: 'bg-slate-100 text-slate-800' },
  snapchat: { icon: Ghost, bg: 'bg-yellow-50 text-yellow-600' },
  other: { icon: Link2, bg: 'bg-violet-50 text-violet-600' },
};

export default function PlatformIcon({ platform, size = 'md', className }: { platform: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const item = MAP[platform] || MAP.other;
  const Icon = item.icon;
  const dims = size === 'sm' ? 'h-7 w-7 rounded-[9px]' : size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-9 w-9 rounded-xl';
  const iconDims = size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-5 w-5' : 'h-[17px] w-[17px]';
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center', dims, item.bg, className)}>
      <Icon className={iconDims} />
    </span>
  );
}
