/**
 * Parser de ENV para uso EXCLUSIVAMENTE no navegador desbloqueado.
 * Não persiste conteúdo e não interpola expressões/variáveis.
 */
export type EnvCategory = 'api' | 'login' | 'token' | 'note';
export type ParsedEnvEntry = {
  name: string;
  value: string;
  service: string;
  category: EnvCategory;
};
export type ParsedEnv = {
  entries: ParsedEnvEntry[];
  projectHint: string;
  skippedLines: number;
  duplicateNames: number;
};

const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
export const MAX_ENV_SIZE = 128 * 1024;
export const MAX_ENV_ENTRIES = 150;

/** Identificação conservadora: prefixos conhecidos, nunca adivinha credenciais. */
export function detectService(name: string): string {
  const n = name.trim().toUpperCase();
  if (/^(MONGO|MONGODB|ATLAS)_/.test(n)) return 'MongoDB';
  if (/^GITHUB_|^GH_TOKEN$/.test(n)) return 'GitHub';
  if (/^CLOUDINARY_/.test(n)) return 'Cloudinary';
  if (/^(CF_|CLOUDFLARE_)/.test(n)) return 'Cloudflare / R2';
  if (/^RENDER_/.test(n)) return 'Render';
  if (/^VERCEL_/.test(n)) return 'Vercel';
  if (/^GEMINI_/.test(n)) return 'Gemini';
  if (/^GOOGLE_MAPS_/.test(n)) return 'Google Maps';
  if (/^OPENROUTER_/.test(n)) return 'OpenRouter';
  if (/^API_NINJAS_/.test(n)) return 'API Ninjas';
  if (/^API_FOOTBALL_/.test(n)) return 'API Football';
  if (/^ELEVENLABS_/.test(n)) return 'ElevenLabs';
  if (/^GEOAPIFY_/.test(n)) return 'Geoapify';
  if (/^(ORS_|OPENROUTESERVICE_)/.test(n)) return 'OpenRouteService';
  if (/^OPEN_METEO_/.test(n)) return 'Open-Meteo';
  if (/^AWS_/.test(n)) return 'AWS';
  if (/^FIREBASE_/.test(n)) return 'Firebase';
  if (/^SUPABASE_/.test(n)) return 'Supabase';
  return 'Outros';
}

export function detectCategory(name: string): EnvCategory {
  const n = name.toUpperCase();
  if (/(^|_)(PASSWORD|PASS|URI|DATABASE_URL|CONNECTION_STRING)(_|$)/.test(n) || n.endsWith('_DB_URL')) return 'login';
  if (/(^|_)(TOKEN|SECRET|PRIVATE_KEY)(_|$)/.test(n)) return 'token';
  if (/(^|_)(API_KEY|KEY|ACCESS_KEY_ID)(_|$)/.test(n)) return 'api';
  return 'note';
}

function projectFromComment(line: string): string {
  const content = line.replace(/^\s*#\s*/, '').trim();
  const explicit = /^(?:projeto|project)\s*:\s*(.+)$/i.exec(content);
  const backup = /^(.+?)\s*[—–-]\s*backup\b/i.exec(content);
  const label = (explicit?.[1] ?? backup?.[1] ?? '').trim();
  return label.length <= 60 ? label : '';
}

function readValue(raw: string): string | null {
  const text = raw.trim();
  if (!text) return '';
  if (text[0] === '"' || text[0] === "'") {
    const quote = text[0];
    let escaped = false;
    for (let i = 1; i < text.length; i++) {
      if (text[i] === quote && !escaped) {
        const trailing = text.slice(i + 1).trim();
        if (trailing && !trailing.startsWith('#')) return null;
        const body = text.slice(1, i);
        // remove somente escape da aspa e barra; não transforma \n em quebra real
        return quote === '"' ? body.replace(/\\(["\\])/g, '$1') : body.replace(/\\(['])/g, '$1');
      }
      if (text[i] === '\\' && !escaped) escaped = true;
      else escaped = false;
    }
    return null;
  }
  return text.replace(/\s+#.*$/, '').trim();
}

export function parseEnvText(content: string): ParsedEnv {
  if (new TextEncoder().encode(content).length > MAX_ENV_SIZE) throw new Error('Arquivo muito grande (máximo 128 KiB).');
  if (content.includes('\0')) throw new Error('Arquivo de texto inválido.');
  const entries: ParsedEnvEntry[] = [];
  const names = new Set<string>();
  let projectHint = '';
  let skippedLines = 0;
  let duplicateNames = 0;
  for (const original of content.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = original.trim();
    if (!line) continue;
    if (line.startsWith('#') || line.startsWith('//')) {
      if (!projectHint && line.startsWith('#')) projectHint = projectFromComment(line);
      continue;
    }
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match || !NAME.test(match[1])) { skippedLines++; continue; }
    const value = readValue(match[2]);
    if (value === null || !value.trim() || value.length > 8000) { skippedLines++; continue; }
    const name = match[1];
    if (names.has(name.toUpperCase())) { duplicateNames++; continue; }
    if (entries.length >= MAX_ENV_ENTRIES) throw new Error(`Máximo de ${MAX_ENV_ENTRIES} variáveis por importação.`);
    names.add(name.toUpperCase());
    entries.push({ name, value, service:detectService(name), category:detectCategory(name) });
  }
  if (!entries.length) throw new Error('Nenhuma variável NOME=valor válida encontrada.');
  return {entries,projectHint,skippedLines,duplicateNames};
}

export function isDuplicateEnv(name: string, project: string, existing: readonly {title:string;project?:string;account?:string}[]): boolean {
  const norm = (s:string)=>s.trim().toLocaleLowerCase('pt-BR');
  return existing.some(item=>norm(item.title)===norm(name) && norm(item.project || item.account || '')===norm(project));
}
