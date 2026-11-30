import easelStudioClassroomImg from '../assets/images/easel_studio_classroom_1794739522141.jpg';
import easelArtRiverBoatImg from '../assets/images/easel_art_river_boat_1794739523112.jpg';
import easelArtShaheedMinarImg from '../assets/images/easel_art_shaheed_minar_1794739523010.jpg';
import easelArtDoelBirdImg from '../assets/images/easel_art_doel_bird_1794739523856.jpg';

export const LOCAL_DEFAULT_LOGO = '/assets/aistudio/Logo_Site_ccfa0212.png';
export const LOCAL_EASEL_LOGO = '/assets/aistudio/Easel_Logo-_2_aca38a64.jpg';
export const LOCAL_QR_URL = '/assets/aistudio/whatsapp_group_qr_fixed_32d4e163.png';

export const EASEL_STUDIO_ARTWORK = easelStudioClassroomImg;
export const EASEL_GALLERY_FALLBACKS = [
  easelArtRiverBoatImg,
  easelArtShaheedMinarImg,
  easelArtDoelBirdImg,
];

export type AvatarVariant = 'student' | 'teacher' | 'merit' | 'user';

const AVATAR_PALETTES: Record<AvatarVariant, [string, string, string][]> = {
  student: [
    ['#dc2626', '#f59e0b', '#fef2f2'],
    ['#0284c7', '#38bdf8', '#f0f9ff'],
    ['#059669', '#34d399', '#ecfdf5'],
    ['#7c3aed', '#c084fc', '#f5f3ff'],
    ['#d97706', '#fbbf24', '#fffbeb'],
    ['#e11d48', '#fb7185', '#fff1f2'],
  ],
  teacher: [
    ['#0f172a', '#dc2626', '#f8fafc'],
    ['#1e293b', '#0284c7', '#f1f5f9'],
    ['#14532d', '#10b981', '#ecfdf5'],
    ['#312e81', '#6366f1', '#eef2ff'],
  ],
  merit: [
    ['#b45309', '#f59e0b', '#fffbeb'],
    ['#991b1b', '#ef4444', '#fef2f2'],
    ['#065f46', '#10b981', '#ecfdf5'],
    ['#1e40af', '#3b82f6', '#eff6ff'],
  ],
  user: [
    ['#dc2626', '#0f172a', '#f8fafc'],
    ['#0369a1', '#0ea5e9', '#f0f9ff'],
    ['#047857', '#10b981', '#ecfdf5'],
  ],
};

function hashSeed(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function getDisplayInitial(name: string): string {
  const clean = (name || 'য').replace(/^(ড\.|ডা\.|প্রভাষক|আলহাজ্ব|মো:|মোঃ|Md\.?)\s*/i, '').trim();
  const ch = clean.charAt(0);
  return ch || 'য';
}

/**
 * Generates an instant, offline-safe crisp inline SVG portrait badge Data URI.
 * Never depends on external hosts (zero 404s or sandbox blocks).
 */
export function getPersonAvatarDataUri(
  name: string,
  variant: AvatarVariant = 'student',
  seedIndex?: number
): string {
  const palettes = AVATAR_PALETTES[variant] || AVATAR_PALETTES.student;
  const idx = seedIndex !== undefined ? seedIndex : hashSeed(name || variant);
  const [c1, c2, bgSoft] = palettes[idx % palettes.length];
  const initial = getDisplayInitial(name);
  const badgeIcon =
    variant === 'merit'
      ? `<circle cx="156" cy="44" r="18" fill="#fbbf24" stroke="#ffffff" stroke-width="3"/><path d="M156 33 L159 41 L167 41 L161 46 L163 54 L156 49 L149 54 L151 46 L145 41 L153 41 Z" fill="#78350f"/>`
      : variant === 'teacher'
      ? `<circle cx="156" cy="44" r="17" fill="#ffffff" stroke="${c2}" stroke-width="3"/><path d="M148 44 L156 39 L164 44 L156 49 Z M151 46.5 L151 51 C154 53 158 53 161 51 L161 46.5" fill="none" stroke="${c1}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
      : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="200" height="200" rx="32" fill="${bgSoft}"/>
  <rect x="6" y="6" width="188" height="188" rx="28" fill="url(#g)" opacity="0.14"/>
  <circle cx="100" cy="78" r="36" fill="url(#g)"/>
  <path d="M40 184 C42 138 66 122 100 122 C134 122 158 138 160 184 Z" fill="url(#g)"/>
  <circle cx="100" cy="78" r="32" fill="#ffffff" opacity="0.16"/>
  <text x="100" y="92" text-anchor="middle" font-family="'Hind Siliguri','Plus Jakarta Sans',sans-serif" font-size="42" font-weight="800" fill="#ffffff">${initial}</text>
  ${badgeIcon}
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function isExternalFragileHost(url?: string | null): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  return trimmed.includes('images.unsplash.com') || trimmed.includes('picsum.photos');
}

/**
 * Resolves any stored or passed URL safely, replacing stale Unsplash/broken hosts with a crisp local asset.
 */
export function resolveSafeImageUrl(
  url: string | undefined | null,
  fallbackUrl: string
): string {
  if (!url || !url.trim() || isExternalFragileHost(url)) {
    return fallbackUrl;
  }
  return url;
}

export function resolvePersonAvatarUrl(
  url: string | undefined | null,
  name: string,
  variant: AvatarVariant = 'student',
  seedIndex?: number
): string {
  return resolveSafeImageUrl(url, getPersonAvatarDataUri(name, variant, seedIndex));
}

export function resolveEaselArtworkUrl(url: string | undefined | null, index = 0): string {
  const fallback = EASEL_GALLERY_FALLBACKS[index % EASEL_GALLERY_FALLBACKS.length];
  return resolveSafeImageUrl(url, fallback);
}

export function resolveSiteLogoUrl(url?: string | null): string {
  if (!url || !url.trim() || isExternalFragileHost(url)) {
    return LOCAL_DEFAULT_LOGO;
  }
  return url;
}

export function resolveEaselLogoUrl(url?: string | null): string {
  if (!url || !url.trim() || isExternalFragileHost(url)) {
    return LOCAL_EASEL_LOGO;
  }
  return url;
}

function getAbsoluteAssetUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${url.startsWith('/') ? '' : '/'}${url}`;
  }
  return url;
}

async function toInlineDataUrlIfPossible(url: string): Promise<string> {
  if (!url) return '';
  if (url.startsWith('data:')) return url;
  try {
    const abs = getAbsoluteAssetUrl(url);
    const res = await fetch(abs);
    if (!res.ok) return abs;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === 'string' ? reader.result : abs);
      };
      reader.onerror = () => resolve(abs);
      reader.readAsDataURL(blob);
    });
  } catch {
    return getAbsoluteAssetUrl(url);
  }
}

export interface WatermarkedHtmlDownloadOptions {
  filename: string;
  title: string;
  subtitle?: string;
  metaItems?: { label: string; value: string }[];
  bodyHtml: string;
  logoUrl?: string;
  watermarkText?: string;
  footerNote?: string;
}

/**
 * Generates and triggers download of a clean self-contained HTML document
 * featuring the centered official logo + www.jogbiog.com watermark right in the middle.
 */
export async function downloadWatermarkedHtmlDocument({
  filename,
  title,
  subtitle = 'সাফল্যের পথে নির্ভরযোগ্য সহযাত্রী · জলেশ্বরীতলা, বগুড়া',
  metaItems = [],
  bodyHtml,
  logoUrl = LOCAL_DEFAULT_LOGO,
  watermarkText = 'যোগ বিয়োগ',
  footerNote = '© ২০২৬ যোগ বিয়োগ একাডেমি · হটলাইন: ০১৭৭২ ০৫৫ ১৩১, ০১৭১২ ৪৩৮ ১০৫',
}: WatermarkedHtmlDownloadOptions): Promise<void> {
  const safeLogo = resolveSiteLogoUrl(logoUrl);
  const embeddedLogo = await toInlineDataUrlIfPossible(safeLogo);

  const metaHtml = metaItems.length
    ? `<div class="meta-grid">${metaItems
        .map(
          (m) =>
            `<div class="meta-cell"><span class="meta-label">${m.label}</span><strong>${m.value}</strong></div>`
        )
        .join('')}</div>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} - যোগ বিয়োগ (${watermarkText})</title>
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      padding: 28px 16px;
      background: #f8fafc;
      color: #0f172a;
      font-family: 'Hind Siliguri', 'Noto Sans Bengali', system-ui, -apple-system, sans-serif;
    }
    .sheet {
      position: relative;
      max-width: 840px;
      margin: 0 auto;
      background: #ffffff;
      border: 2px solid #e2e8f0;
      border-radius: 20px;
      padding: 36px 32px;
      overflow: hidden;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
    }
    /* Centered Institutional Watermark */
    .watermark-layer {
      position: fixed;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      user-select: none;
      z-index: 5;
    }
    @media screen {
      .watermark-layer { position: absolute; }
    }
    .watermark-inner {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      transform: rotate(-18deg);
      opacity: 0.14;
      text-align: center;
    }
    .watermark-inner img {
      width: 190px;
      height: 190px;
      object-fit: contain;
      border-radius: 9999px;
    }
    .watermark-url {
      margin-top: 8px;
      font-size: 32px;
      font-weight: 900;
      letter-spacing: 2px;
      color: #0f172a;
      font-family: monospace;
    }
    .content {
      position: relative;
      z-index: 10;
    }
    .doc-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .brand img {
      width: 60px;
      height: 60px;
      object-fit: contain;
      border-radius: 9999px;
      border: 2px solid #dc2626;
      background: #fff;
      padding: 2px;
    }
    .brand h1 {
      margin: 0;
      font-size: 24px;
      font-weight: 900;
      color: #0f172a;
    }
    .brand p {
      margin: 2px 0 0;
      font-size: 12px;
      color: #dc2626;
      font-weight: 700;
    }
    .print-btn {
      background: #dc2626;
      color: #fff;
      border: none;
      border-radius: 10px;
      padding: 9px 16px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .doc-title {
      font-size: 20px;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 12px;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 20px;
      font-size: 13px;
    }
    .meta-label {
      display: block;
      font-size: 11px;
      color: #64748b;
    }
    .body-block {
      font-size: 14px;
      line-height: 1.75;
    }
    .doc-footer {
      margin-top: 28px;
      padding-top: 14px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 11px;
      color: #475569;
      font-weight: 600;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .sheet { border: none; box-shadow: none; padding: 12px; max-width: 100%; }
      .print-btn { display: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="watermark-layer" aria-hidden="true">
      <div class="watermark-inner">
        <img src="${embeddedLogo}" alt="" />
        <div class="watermark-url">${watermarkText}</div>
      </div>
    </div>
    <div class="content">
      <header class="doc-header">
        <div class="brand">
          <img src="${embeddedLogo}" alt="যোগ বিয়োগ লোগো" />
          <div>
            <h1>যোগ বিয়োগ (JOG BIYOG)</h1>
            <p>${subtitle}</p>
          </div>
        </div>
        <button class="print-btn" onclick="window.print()">প্রিন্ট / PDF সংরক্ষণ</button>
      </header>
      <h2 class="doc-title">${title}</h2>
      ${metaHtml}
      <div class="body-block">${bodyHtml}</div>
      <footer class="doc-footer">
        <span>${footerNote}</span>
        <span>অফিসিয়াল ওয়েবসাইট: ${watermarkText}</span>
      </footer>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename.endsWith('.html') ? filename : `${filename}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

/**
 * Downloads an image file with a centered semi-transparent official logo + www.jogbiog.com watermark
 * rendered directly onto the exported PNG.
 */
export async function downloadWatermarkedImage(
  imageUrl: string,
  filename: string,
  logoUrl = LOCAL_DEFAULT_LOGO,
  watermarkText = 'যোগ বিয়োগ'
): Promise<void> {
  const triggerDirect = (href: string, name: string) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  try {
    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.referrerPolicy = 'no-referrer';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    const baseDataUrl = await toInlineDataUrlIfPossible(imageUrl);
    const logoDataUrl = await toInlineDataUrlIfPossible(resolveSiteLogoUrl(logoUrl));
    const mainImg = await loadImg(baseDataUrl);
    const logoImg = await loadImg(logoDataUrl).catch(() => null);

    const canvas = document.createElement('canvas');
    canvas.width = mainImg.naturalWidth || mainImg.width || 1000;
    canvas.height = mainImg.naturalHeight || mainImg.height || 800;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      triggerDirect(imageUrl, filename);
      return;
    }

    ctx.drawImage(mainImg, 0, 0, canvas.width, canvas.height);

    // Centered Logo + www.jogbiog.com Watermark
    const minDim = Math.min(canvas.width, canvas.height);
    const logoSize = Math.max(80, Math.round(minDim * 0.28));
    const fontSize = Math.max(18, Math.round(minDim * 0.055));

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((-16 * Math.PI) / 180);
    ctx.globalAlpha = 0.24;

    if (logoImg) {
      ctx.beginPath();
      ctx.arc(0, -fontSize * 0.65, logoSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.save();
      ctx.clip();
      ctx.drawImage(logoImg, -logoSize / 2, -fontSize * 0.65 - logoSize / 2, logoSize, logoSize);
      ctx.restore();
    }

    ctx.font = `900 ${fontSize}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textY = logoImg ? logoSize / 2 + fontSize * 0.3 : 0;
    ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.14));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.strokeText(watermarkText, 0, textY);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillText(watermarkText, 0, textY);

    ctx.restore();

    const outUrl = canvas.toDataURL('image/png');
    const outName = filename.replace(/\.(jpg|jpeg|webp)$/i, '.png');
    triggerDirect(outUrl, outName.endsWith('.png') ? outName : `${outName}.png`);
  } catch {
    triggerDirect(imageUrl, filename);
  }
}
