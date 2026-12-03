const rules = [
  { intent: 'REQUEST_HUMAN', pattern: /humano|corretor|atendente|pessoa real|falar com alguém/i, confidence: 0.98 },
  { intent: 'RENT_RURAL', pattern: /alug(ar|uel)|arrend|rural|fazenda|sítio|chácara/i, confidence: 0.88 },
  { intent: 'BUY_RURAL', pattern: /fazenda|sítio|chácara|hectare|alqueire|aptidão agrícola|car\b|ccir\b|sigef\b/i, confidence: 0.86 },
  { intent: 'RENT_PROPERTY', pattern: /alug(ar|uel)|loca(ção|r)/i, confidence: 0.9 },
  { intent: 'SELL_PROPERTY', pattern: /vender meu imóvel|quero vender|avaliar meu imóvel|captação/i, confidence: 0.92 },
  { intent: 'BUY_PROPERTY', pattern: /compr(ar|a)|apartamento|casa|terreno|imóvel|imovel/i, confidence: 0.84 },
  { intent: 'SCHEDULE_VISIT', pattern: /visita|conhecer|ver o imóvel|agendar/i, confidence: 0.9 },
  { intent: 'FINANCING', pattern: /financiamento|financiar|entrada|parcela|juros/i, confidence: 0.91 }
];

export function classifyIntent(message = '', previousIntent = null) {
  const normalized = String(message).trim();
  if (!normalized) return { intent: previousIntent, operation: null, segment: null, confidence: 0, source: 'empty' };
  const match = rules.find((rule) => rule.pattern.test(normalized));
  const rural = /fazenda|sítio|chácara|hectare|alqueire|rural|arrend/i.test(normalized);
  const operation = /arrend/i.test(normalized)
    ? 'LEASE_RURAL'
    : /alug|loca(ção|r)/i.test(normalized)
      ? 'RENT'
      : /vend[ae]|captação|captar/i.test(normalized)
        ? 'SELL'
        : /compr|adquir/i.test(normalized)
          ? 'BUY'
          : null;
  if (!match) return { intent: previousIntent || 'GENERAL_REAL_ESTATE', operation, segment: rural ? 'RURAL_REAL_ESTATE' : 'URBAN_REAL_ESTATE', confidence: 0.35, source: 'fallback' };
  return { intent: match.intent, operation, segment: rural ? 'RURAL_REAL_ESTATE' : 'URBAN_REAL_ESTATE', confidence: match.confidence, source: 'deterministic' };
}
