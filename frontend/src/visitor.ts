export interface VisitorIdentity {
  id: string;
  name: string;
  color: string;
  textColor: string;
  hasChosen: boolean;
}

const STORAGE_KEY = 'meritx-visitor';

// Distinct, high-contrast cursor colors harmonized with MERITX's dark navy palette
export const CURSOR_PALETTE: Array<{ bg: string; text: string; label: string }> = [
  { bg: '#FF2E7E', text: '#FFFFFF', label: 'Hot Pink' },
  { bg: '#FFD13B', text: '#070A16', label: 'Electric Yellow' },
  { bg: '#38BDF8', text: '#070A16', label: 'Sky Blue' },
  { bg: '#A78BFA', text: '#070A16', label: 'Violet' },
  { bg: '#34D399', text: '#070A16', label: 'Mint' },
  { bg: '#FB923C', text: '#070A16', label: 'Amber' },
  { bg: '#F472B6', text: '#070A16', label: 'Rose' },
  { bg: '#60A5FA', text: '#070A16', label: 'Cobalt' },
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function generateVisitorId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fallback below
  }
  return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getPaletteForId(id: string): { bg: string; text: string } {
  const index = hashString(id) % CURSOR_PALETTE.length;
  return CURSOR_PALETTE[index];
}

export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  return cleaned || 'Guest';
}

/**
 * Extension point for authenticated user profiles.
 * MERITX does not currently include login/authentication, so this checks if
 * an explicit auth profile was provided on the window/context without faking auth.
 */
function readAuthenticatedProfileName(): string | null {
  try {
    const authUser = (window as unknown as { __MERITX_USER__?: { name?: string; displayName?: string } })
      .__MERITX_USER__;
    const candidate = authUser?.displayName || authUser?.name;
    return typeof candidate === 'string' && candidate.trim()
      ? sanitizeDisplayName(candidate)
      : null;
  } catch {
    return null;
  }
}

export function loadVisitorIdentity(): VisitorIdentity {
  const authName = readAuthenticatedProfileName();

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<VisitorIdentity>;
      const id = typeof parsed.id === 'string' && parsed.id ? parsed.id : generateVisitorId();
      const palette =
        CURSOR_PALETTE.find((p) => p.bg.toLowerCase() === parsed.color?.toLowerCase()) ||
        getPaletteForId(id);
      const name = authName || sanitizeDisplayName(parsed.name || 'Guest');

      return {
        id,
        name,
        color: palette.bg,
        textColor: palette.text,
        hasChosen: Boolean(parsed.hasChosen || authName),
      };
    }
  } catch {
    // ignore storage parse failures
  }

  const id = generateVisitorId();
  const palette = getPaletteForId(id);
  const initial: VisitorIdentity = {
    id,
    name: authName || 'Guest',
    color: palette.bg,
    textColor: palette.text,
    hasChosen: Boolean(authName),
  };

  saveVisitorIdentity(initial);
  return initial;
}

export function saveVisitorIdentity(identity: VisitorIdentity): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(identity));
  } catch {
    // ignore storage quota errors
  }
}
