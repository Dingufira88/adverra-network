export function money(value: number | string | null | undefined, decimals = 2): string {
  const n = Number(value) || 0;
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
export function moneyCompact(value: number | string | null | undefined): string {
  const n = Number(value) || 0;
  if (Math.abs(n) >= 1000000) return `$${(n / 1000000).toFixed(2)}M`;
  if (Math.abs(n) >= 10000) return `$${(n / 1000).toFixed(1)}K`;
  return money(n, n % 1 === 0 ? 0 : 2);
}
export function compact(value: number | string | null | undefined): string {
  const n = Number(value) || 0;
  if (Math.abs(n) >= 1000000) return `${(n / 1000000).toFixed(2)}M`;
  if (Math.abs(n) >= 10000) return `${(n / 1000).toFixed(1)}K`;
  return n.toLocaleString('en-US');
}
export function num(value: number | string | null | undefined): string {
  return (Number(value) || 0).toLocaleString('en-US');
}
export function pct(value: number | string | null | undefined, decimals = 2): string {
  return `${(Number(value) || 0).toFixed(decimals)}%`;
}

export function formatDate(value?: string | null, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }): string {
  if (!value) return '—';
  const d = new Date(value.length <= 10 ? `${value}T12:00:00Z` : value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
}
export function shortDate(value?: string | null): string {
  return formatDate(value, { month: 'short', day: 'numeric' });
}
export function dateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}
export function timeAgo(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  const seconds = Math.max(1, Math.floor((Date.now() - d.getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}
export function daysLeft(date?: string | null): number {
  if (!date) return 0;
  const end = new Date(`${date}T23:59:59Z`).getTime();
  return Math.max(0, Math.ceil((end - Date.now()) / 86400000));
}

export function initials(name?: string): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function titleCase(value?: string | null): string {
  if (!value) return '';
  const s = String(value).replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch { return false; }
  }
}

export const PLATFORMS = [
  { value: 'website', label: 'Websites', short: 'Website', desc: 'Display and native placements on publisher sites' },
  { value: 'mobile_app', label: 'Mobile apps', short: 'Mobile app', desc: 'In-app banners, native cards and rewarded video' },
  { value: 'facebook', label: 'Facebook', short: 'Facebook', desc: 'Sponsored posts and creator collaborations' },
  { value: 'instagram', label: 'Instagram', short: 'Instagram', desc: 'Stories, reels and sponsored posts' },
  { value: 'youtube', label: 'YouTube', short: 'YouTube', desc: 'Dedicated videos and integrations' },
  { value: 'tiktok', label: 'TikTok', short: 'TikTok', desc: 'Short-form sponsored videos' },
  { value: 'x', label: 'X', short: 'X', desc: 'Promoted posts and creator threads' },
  { value: 'snapchat', label: 'Snapchat', short: 'Snapchat', desc: 'Stories and spotlight content' },
  { value: 'other', label: 'Other', short: 'Other', desc: 'Other supported social platforms' },
];
export const SOCIAL_PLATFORMS = ['facebook', 'instagram', 'youtube', 'tiktok', 'x', 'snapchat', 'other'];

export function platformLabel(value: string, short = false): string {
  const p = PLATFORMS.find((x) => x.value === value);
  if (!p) return value;
  return short ? p.short : p.label;
}

export const OBJECTIVES = [
  { value: 'views', label: 'Video views', desc: 'Maximize completed views and reach' },
  { value: 'clicks', label: 'Clicks', desc: 'Send qualified traffic to your site' },
  { value: 'conversions', label: 'Conversions', desc: 'Drive sign-ups, sales or leads' },
  { value: 'app_installs', label: 'App installs', desc: 'Get your app on more devices' },
  { value: 'brand_awareness', label: 'Brand awareness', desc: 'Reach new audiences at scale' },
];
export function objectiveLabel(v: string) { return OBJECTIVES.find((o) => o.value === v)?.label || titleCase(v); }

export const PRICING_MODELS = [
  { value: 'CPM', label: 'CPM', desc: 'Cost per 1,000 impressions' },
  { value: 'CPC', label: 'CPC', desc: 'Cost per click' },
  { value: 'CPA', label: 'CPA', desc: 'Cost per conversion or install' },
  { value: 'fixed', label: 'Fixed creator deal', desc: 'Fixed fee per approved creator post' },
];
export function pricingLabel(v: string) { return v === 'fixed' ? 'Fixed' : String(v || '').toUpperCase(); }

export const COUNTRIES = [
  { code: 'US', name: 'United States' }, { code: 'CA', name: 'Canada' }, { code: 'GB', name: 'United Kingdom' },
  { code: 'AU', name: 'Australia' }, { code: 'DE', name: 'Germany' }, { code: 'FR', name: 'France' },
  { code: 'SG', name: 'Singapore' }, { code: 'AE', name: 'United Arab Emirates' }, { code: 'IN', name: 'India' },
  { code: 'BR', name: 'Brazil' }, { code: 'JP', name: 'Japan' }, { code: 'ZA', name: 'South Africa' },
  { code: 'NG', name: 'Nigeria' }, { code: 'KE', name: 'Kenya' }, { code: 'NL', name: 'Netherlands' },
  { code: 'ES', name: 'Spain' }, { code: 'IT', name: 'Italy' }, { code: 'MX', name: 'Mexico' },
  { code: 'SE', name: 'Sweden' }, { code: 'IE', name: 'Ireland' },
];
export function countryName(code: string) { return COUNTRIES.find((c) => c.code === code)?.name || code; }

export const INTERESTS = ['Technology', 'Productivity', 'Business', 'Finance', 'Beauty', 'Lifestyle', 'Wellness', 'Shopping', 'Travel', 'Photography', 'Fashion', 'Food', 'Fitness', 'Gaming', 'Education', 'Sports', 'Home', 'Automotive', 'Entertainment', 'Parenting'];
export const LANGUAGES = ['English', 'French', 'Spanish', 'German', 'Arabic', 'Portuguese', 'Hindi', 'Japanese', 'Italian', 'Dutch', 'Swahili'];
export const CATEGORIES = ['Technology', 'Beauty', 'Travel', 'Finance', 'Lifestyle', 'Fashion', 'Health & Fitness', 'Food & Drink', 'Education', 'Gaming', 'Business', 'Shopping', 'Entertainment', 'Automotive', 'General'];

export const ROLE_COLORS: Record<string, string> = {
  admin: 'bg-violet-100 text-violet-700',
  advertiser: 'bg-indigo-100 text-indigo-700',
  creator: 'bg-pink-100 text-pink-700',
  publisher: 'bg-sky-100 text-sky-700',
};
