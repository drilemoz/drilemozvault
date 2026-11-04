/** Identificação LOCAL de credenciais por prefixos específicos. Não valida nem envia chaves. */
export type ApiKeyDetection = {
  status: 'identified' | 'possible' | 'unknown';
  service: string;
  explanation: string;
};

/** Prefixos bem conhecidos; nunca deduzir o dono da conta ou a validade da chave. */
export function detectApiKey(value: string): ApiKeyDetection {
  const key = value.trim();
  if (!key) return {status:'unknown',service:'',explanation:'Cole uma chave para analisar o formato.'};
  const known: Array<[RegExp,string]> = [
    [/^github_pat_[A-Za-z0-9_]{20,}$/, 'GitHub'],
    [/^gh[opusr]_[A-Za-z0-9_]{20,}$/, 'GitHub'],
    [/^glpat-[A-Za-z0-9_-]{16,}$/, 'GitLab'],
    [/^sk-or-v1-[A-Za-z0-9]{16,}$/, 'OpenRouter'],
    [/^sk-ant-[A-Za-z0-9_-]{16,}$/, 'Anthropic'],
    [/^sk-proj-[A-Za-z0-9_-]{16,}$/, 'OpenAI'],
    [/^gsk_[A-Za-z0-9]{16,}$/, 'Groq'],
    [/^hf_[A-Za-z0-9]{16,}$/, 'Hugging Face'],
    [/^xox[baprs]-[A-Za-z0-9-]{16,}$/, 'Slack'],
    [/^SG\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}$/, 'SendGrid'],
    [/^(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}$/, 'Stripe'],
    [/^sb_secret_[A-Za-z0-9_-]{16,}$/, 'Supabase'],
    [/^\d{7,12}:[A-Za-z0-9_-]{30,}$/, 'Telegram'],
  ];
  for (const [pattern,service] of known) {
    if (pattern.test(key)) return {status:'identified',service,explanation:`O formato corresponde a um prefixo conhecido de ${service}. Isso não comprova que a chave seja válida.`};
  }
  if (/^AIza[A-Za-z0-9_-]{30,}$/.test(key)) {
    return {status:'possible',service:'',explanation:'Formato de chave Google APIs, compartilhado por diferentes serviços (Gemini, Maps e outros). Selecione o serviço correto.'};
  }
  if (/^AKIA[A-Z0-9]{16}$/.test(key) || /^ASIA[A-Z0-9]{16}$/.test(key)) {
    return {status:'possible',service:'',explanation:'Formato de identificador de acesso AWS, não necessariamente a chave secreta correspondente. Confirme manualmente o serviço.'};
  }
  if (/^sk-[A-Za-z0-9_-]{16,}$/.test(key)) {
    return {status:'possible',service:'',explanation:'O prefixo sk- é compartilhado por vários provedores. Não é possível determinar o serviço com segurança.'};
  }
  return {status:'unknown',service:'',explanation:'Não há prefixo exclusivo conhecido. Escolha o serviço manualmente; isso não significa que a chave seja inválida.'};
}

/** Nunca retornar o conteúdo secreto na interface de prévia. */
export function apiRecordTitle(service: string): string {
  return service.trim() ? `${service.trim()} · Chave de API`.slice(0, 120) : '';
}
