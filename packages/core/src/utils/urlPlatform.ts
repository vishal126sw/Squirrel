/**
 * Squirrel — Pure URL Platform & Top-Website Detection
 *
 * Automatically classifies pasted URLs into backend `ItemSourceType`
 * (`'instagram_reel' | 'web'`) and extracts a clean website label for
 * top websites without requiring a manual dropdown.
 */

import type { ItemSourceType } from '../types/item';

export interface DetectedUrlInfo {
  sourceType: ItemSourceType;
  siteLabel: string;
}

interface KnownSiteRule {
  hosts: readonly string[];
  label: string;
  pathMatch?: RegExp;
  sourceType?: ItemSourceType;
}

const KNOWN_SITE_RULES: readonly KnownSiteRule[] = [
  {
    hosts: ['instagram.com', 'instagr.am'],
    pathMatch: /^\/(reel|reels)\b/i,
    label: 'Instagram Reel',
    sourceType: 'instagram_reel',
  },
  {
    hosts: ['instagram.com', 'instagr.am'],
    label: 'Instagram',
  },
  {
    hosts: ['youtube.com', 'youtu.be', 'm.youtube.com'],
    pathMatch: /^\/shorts\b/i,
    label: 'YouTube Shorts',
  },
  {
    hosts: ['youtube.com', 'youtu.be', 'm.youtube.com'],
    label: 'YouTube',
  },
  {
    hosts: ['tiktok.com', 'vm.tiktok.com'],
    label: 'TikTok',
  },
  {
    hosts: ['x.com', 'twitter.com', 'mobile.twitter.com'],
    label: 'X / Twitter',
  },
  {
    hosts: ['reddit.com', 'old.reddit.com', 'redd.it'],
    label: 'Reddit',
  },
  {
    hosts: ['github.com', 'gist.github.com'],
    label: 'GitHub',
  },
  {
    hosts: ['linkedin.com', 'lnkd.in'],
    label: 'LinkedIn',
  },
  {
    hosts: ['medium.com'],
    label: 'Medium',
  },
  {
    hosts: ['substack.com'],
    label: 'Substack',
  },
  {
    hosts: ['notion.so', 'notion.site'],
    label: 'Notion',
  },
  {
    hosts: ['figma.com'],
    label: 'Figma',
  },
  {
    hosts: ['pinterest.com', 'pin.it'],
    label: 'Pinterest',
  },
  {
    hosts: ['spotify.com', 'open.spotify.com'],
    label: 'Spotify',
  },
  {
    hosts: ['news.ycombinator.com'],
    label: 'Hacker News',
  },
  {
    hosts: ['stackoverflow.com'],
    label: 'Stack Overflow',
  },
  {
    hosts: ['wikipedia.org'],
    label: 'Wikipedia',
  },
  {
    hosts: ['threads.net'],
    label: 'Threads',
  },
  {
    hosts: ['twitch.tv'],
    label: 'Twitch',
  },
];

function matchHost(hostname: string, candidate: string): boolean {
  return hostname === candidate || hostname.endsWith(`.${candidate}`);
}

/**
 * Automatically detects the `sourceType` and human-friendly `siteLabel`
 * from any URL string.
 */
export function detectUrlPlatform(rawUrl: string): DetectedUrlInfo {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { sourceType: 'web', siteLabel: 'Web' };
  }

  let parsed: URL | null = null;
  try {
    parsed = new URL(trimmed);
  } catch {
    try {
      parsed = new URL(`https://${trimmed}`);
    } catch {
      parsed = null;
    }
  }

  if (!parsed) {
    const lower = trimmed.toLowerCase();
    if (lower.includes('instagram.com/reel') || lower.includes('instagr.am/reel')) {
      return { sourceType: 'instagram_reel', siteLabel: 'Instagram Reel' };
    }
    return { sourceType: 'web', siteLabel: 'Web' };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const pathname = parsed.pathname || '/';

  for (const rule of KNOWN_SITE_RULES) {
    const hostMatches = rule.hosts.some((h) => matchHost(hostname, h));
    if (!hostMatches) continue;
    if (rule.pathMatch && !rule.pathMatch.test(pathname)) continue;
    return {
      sourceType: rule.sourceType ?? 'web',
      siteLabel: rule.label,
    };
  }

  return {
    sourceType: 'web',
    siteLabel: hostname || 'Web',
  };
}
