/**
 * LinkedIn Integration Infrastructure for MatchJurídico
 * Handles OAuth 2.0 OpenID Connect, Profile Extraction, Avatar Sync, and Field Enrichment
 */

export interface LinkedInProfileData {
  id?: string;
  name: string;
  given_name?: string;
  family_name?: string;
  email?: string;
  avatar_url?: string;
  headline?: string;
  bio?: string;
  education?: string;
  years_of_experience?: number;
  specialties?: string[];
  city?: string;
  license?: string;
  linkedin_url?: string;
  positions?: Array<{
    title: string;
    company: string;
    start_date?: string;
    end_date?: string;
    description?: string;
  }>;
}

// Maps common LinkedIn skills and headlines to official MatchJurídico practice areas
export function mapLinkedInSkillsToSpecialties(text: string): string[] {
  const lower = text.toLowerCase();
  const matched = new Set<string>();

  if (lower.includes('laboral') || lower.includes('trabajo') || lower.includes('seguridad social') || lower.includes('pensiones') || lower.includes('empleo')) {
    matched.add('Derecho Laboral');
  }
  if (lower.includes('familia') || lower.includes('divorcio') || lower.includes('custodia') || lower.includes('alimentos') || lower.includes('sucesión') || lower.includes('herencia')) {
    matched.add('Derecho de Familia');
  }
  if (lower.includes('civil') || lower.includes('contratos') || lower.includes('responsabilidad') || lower.includes('daños')) {
    matched.add('Derecho Civil');
  }
  if (lower.includes('comercial') || lower.includes('mercantil') || lower.includes('societario') || lower.includes('corporativo') || lower.includes('empresarial') || lower.includes('fusiones')) {
    matched.add('Derecho Comercial');
  }
  if (lower.includes('penal') || lower.includes('criminal') || lower.includes('defensa penal') || lower.includes('delitos')) {
    matched.add('Derecho Penal');
  }
  if (lower.includes('administrativo') || lower.includes('público') || lower.includes('contratación estatal') || lower.includes('licitaciones')) {
    matched.add('Derecho Administrativo');
  }
  if (lower.includes('inmobiliario') || lower.includes('bienes raíces') || lower.includes('urbanístico') || lower.includes('tierras')) {
    matched.add('Derecho Inmobiliario');
  }
  if (lower.includes('tributario') || lower.includes('fiscal') || lower.includes('impuestos') || lower.includes('dian')) {
    matched.add('Derecho Tributario');
  }
  if (lower.includes('tutela') || lower.includes('constitucional') || lower.includes('derechos fundamentales') || lower.includes('derecho de petición')) {
    matched.add('Tutelas y Derechos de Petición');
  }

  return Array.from(matched);
}

/**
 * Generates official LinkedIn OAuth 2.0 authorization URL
 */
function getLinkedInRedirectUri(redirectUri?: string): string {
  if (redirectUri) return redirectUri;
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : (process.env.RAILWAY_STATIC_URL ? `https://${process.env.RAILWAY_STATIC_URL}` : 'http://localhost:3000'));
  return `${baseUrl}/api/linkedin/callback`;
}

/**
 * Generates official LinkedIn OAuth 2.0 authorization URL
 */
export function getLinkedInAuthUrl(state: string, redirectUri?: string): string {
  const clientId = process.env.LINKEDIN_CLIENT_ID || process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID || '';
  const redirect = getLinkedInRedirectUri(redirectUri);
  
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirect,
    state,
    scope: 'openid profile email',
  });

  return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
}

/**
 * Exchanges LinkedIn authorization code for an OAuth access token
 */
export async function exchangeLinkedInCode(code: string, redirectUri?: string): Promise<{ access_token: string; expires_in: number }> {
  const clientId = process.env.LINKEDIN_CLIENT_ID || '';
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET || '';
  const redirect = getLinkedInRedirectUri(redirectUri);

  const response = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirect,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Error al intercambiar código de LinkedIn: ${errorText}`);
  }

  return response.json();
}

/**
 * Fetches user profile data from LinkedIn OpenID UserInfo endpoint
 * and opportunistically upgrades profile picture to 400x400 / 800x800 when permitted.
 */
export async function fetchLinkedInUserInfo(accessToken: string): Promise<any> {
  const response = await fetch('https://api.linkedin.com/v2/userinfo', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error('No se pudo obtener la información de perfil de LinkedIn.');
  }

  const info = await response.json();

  // Best-effort upgrade to higher-resolution LinkedIn avatar (400x400 / 800x800) if endpoint is authorized
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const picRes = await fetch(
      'https://api.linkedin.com/v2/me?projection=(profilePicture(displayImage~:playableStreams))',
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: ctrl.signal,
      }
    );
    clearTimeout(timer);
    if (picRes.ok) {
      const picJson = await picRes.json();
      const elements: any[] = picJson?.profilePicture?.['displayImage~']?.elements || [];
      let bestUrl = '';
      let bestWidth = 0;
      for (const el of elements) {
        const w = Number(el?.data?.['com.linkedin.digitalmedia.mediaartifact.StillImage']?.storageSize?.width || 0);
        const url = el?.identifiers?.[0]?.identifier || '';
        if (url && w > bestWidth && w <= 800) {
          bestWidth = w;
          bestUrl = url;
        }
      }
      if (bestUrl) info.picture = bestUrl;
    }
  } catch {
    // Non-fatal: OpenID-only apps keep info.picture from /v2/userinfo
  }

  return info;
}

/**
 * Downloads a LinkedIn-hosted avatar once and persists it as a permanent data URL
 * so LinkedIn's ~60-day expiring signed CDN URLs never break.
 */
export async function persistLinkedInAvatar(url?: string | null): Promise<string> {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (raw.startsWith('data:image/')) return raw;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol !== 'https:' ||
      (!parsed.hostname.endsWith('.licdn.com') &&
        parsed.hostname !== 'media.licdn.com' &&
        !parsed.hostname.endsWith('.linkedin.com'))
    ) {
      return raw;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(parsed.href, { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return raw;
    const ct = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(ct)) return raw;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > 500 * 1024) return raw;
    return `data:${ct};base64,${buf.toString('base64')}`;
  } catch {
    return raw;
  }
}

/**
 * Normalizes raw LinkedIn data into clean, genuine MatchJurídico profile fields.
 * NEVER fabricates dummy lawyer firms, degrees or specialties if not present.
 */
export function normalizeLinkedInData(raw: any): LinkedInProfileData {
  const givenName = raw.given_name || '';
  const familyName = raw.family_name || '';
  const fullName = raw.name || `${givenName} ${familyName}`.trim() || '';
  const email = raw.email || '';
  const avatarUrl = raw.picture || raw.avatar_url || '';
  const headline = raw.headline || '';
  const bio = raw.bio || raw.summary || '';
  const education = raw.education || '';
  const years = typeof raw.years_of_experience === 'number' ? raw.years_of_experience : 0;
  const specialties = (raw.specialties && Array.isArray(raw.specialties) && raw.specialties.length > 0)
    ? raw.specialties
    : (headline || bio ? mapLinkedInSkillsToSpecialties(`${headline} ${bio}`) : []);
  const city = raw.city || '';
  const positions = Array.isArray(raw.positions) ? raw.positions : [];

  return {
    name: fullName,
    given_name: givenName,
    family_name: familyName,
    email,
    avatar_url: avatarUrl,
    headline,
    bio,
    education,
    years_of_experience: years,
    specialties,
    city,
    linkedin_url: raw.linkedin_url || '',
    positions,
  };
}

/**
 * Fetches public LinkedIn profile data (OpenGraph tags: title, photo, headline)
 * to import genuine publicly visible data without fake fallbacks.
 */
export async function fetchLinkedInPublicProfile(profileUrl: string): Promise<Partial<LinkedInProfileData>> {
  let cleanUrl = profileUrl.trim();
  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    cleanUrl = `https://${cleanUrl}`;
  }
  if (!cleanUrl.toLowerCase().includes('linkedin.com/in/')) {
    throw new Error('Ingresa un enlace válido de tu perfil de LinkedIn (ejemplo: https://www.linkedin.com/in/tu-nombre)');
  }

  try {
    const res = await fetch(cleanUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'es-CO,es;q=0.9,en;q=0.8',
      },
      next: { revalidate: 0 }
    });

    if (res.ok) {
      const html = await res.text();
      const ogTitleMatch = html.match(/<meta\s+(?:property|name)=["'](?:og:title|title)["']\s+content=["'](.*?)["']/i);
      const ogDescMatch = html.match(/<meta\s+(?:property|name)=["'](?:og:description|description)["']\s+content=["'](.*?)["']/i);
      const ogImageMatch = html.match(/<meta\s+(?:property|name)=["'](?:og:image|image)["']\s+content=["'](.*?)["']/i);

      const rawTitle = ogTitleMatch ? ogTitleMatch[1] : '';
      let name = rawTitle.split(/[-–|]/)[0]?.trim() || '';
      let headline = rawTitle.includes('-') ? rawTitle.split(/[-–]/)[1]?.split('|')[0]?.trim() : '';
      let bio = ogDescMatch ? ogDescMatch[1] : headline;
      let avatarUrl = ogImageMatch ? ogImageMatch[1] : '';

      name = name.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
      bio = bio.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
      headline = headline.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');

      // Genuine experience and education extraction from public description if available
      const expMatch = bio.match(/(?:experiencia|experience):\s*([^·]+)/i);
      const eduMatch = bio.match(/(?:educaci[óo]n|education):\s*([^·]+)/i);
      const locMatch = bio.match(/(?:ubicaci[óo]n|location):\s*([^·]+)/i);

      const positions = expMatch ? [{
        title: headline || 'Profesional',
        company: expMatch[1].trim(),
        start_date: '',
        end_date: 'Actualidad',
      }] : [];

      const education = eduMatch ? eduMatch[1].trim() : '';
      const city = locMatch ? locMatch[1].trim() : '';
      const specialties = (headline || bio) ? mapLinkedInSkillsToSpecialties(`${headline} ${bio}`) : [];

      if (name) {
        return {
          name,
          avatar_url: avatarUrl || undefined,
          headline: headline || undefined,
          bio: bio || undefined,
          education: education || undefined,
          city: city || undefined,
          positions,
          specialties,
          linkedin_url: cleanUrl,
          license: '',
        };
      }
    }
  } catch {
    // Continue to slug extraction fallback without dummy lawyer roles
  }

  // Resilient slug fallback if LinkedIn blocks automated scraping: strictly name only
  const match = cleanUrl.match(/linkedin\.com\/in\/([a-zA-Z0-9_-]+)/i);
  if (match && match[1]) {
    const rawSlug = match[1].replace(/[-_]/g, ' ');
    const cleanedWords = rawSlug.replace(/\b[a-f0-9]{5,}\b/gi, '').trim();
    const name = (cleanedWords || rawSlug).replace(/\b\w/g, l => l.toUpperCase());
    return {
      name: name || undefined,
      linkedin_url: cleanUrl,
      license: '',
    };
  }

  throw new Error('No se pudo leer el enlace de LinkedIn. Verifica que sea un enlace como https://www.linkedin.com/in/tu-perfil');
}

