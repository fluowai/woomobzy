/**
 * Internal Tool Handlers
 * 
 * Server-side implementations for tools that don't map directly to Supabase RPCs.
 */

import { getSupabaseServer } from '../../lib/supabase-server.js';
import { logger } from '../../utils/logger.js';
import { isFutureDate } from './runtimeContracts.js';
import { eventBus, EVENTS } from '../../lib/eventBus.js';

/**
 * Simulate real estate financing (Tabela Price)
 */
export async function simulateFinancing(input, context) {
  const { property_value, down_payment, term_months, interest_rate = 0.095 } = input;
  
  if (!property_value || !down_payment || !term_months) {
    throw new Error('property_value, down_payment e term_months são obrigatórios');
  }
  
  const principal = property_value - down_payment;
  
  if (principal <= 0) {
    return {
      success: false,
      error: 'Valor de entrada maior ou igual ao imóvel. Não há necessidade de financiamento.'
    };
  }
  
  // Tabela Price: PMT = P * (i * (1+i)^n) / ((1+i)^n - 1)
  const monthlyRate = interest_rate / 12;
  const n = term_months;
  const factor = Math.pow(1 + monthlyRate, n);
  const monthlyPayment = principal * (monthlyRate * factor) / (factor - 1);
  
  const totalPaid = monthlyPayment * n;
  const totalInterest = totalPaid - principal;
  
  return {
    success: true,
    property_value,
    down_payment,
    financed_amount: principal,
    term_months: n,
    interest_rate_annual: (interest_rate * 100).toFixed(2) + '%',
    monthly_payment: Math.round(monthlyPayment * 100) / 100,
    total_interest: Math.round(totalInterest * 100) / 100,
    total_paid: Math.round(totalPaid * 100) / 100,
    disclaimer: 'Simulação aproximada (Tabela Price). Valores finais dependem de análise de crédito e condições do banco.'
  };
}

/**
 * Send message via channel (WhatsApp, Instagram, WebChat)
 */
export async function sendMessage(input, context) {
  const { conversation_id, channel, content, media_url } = input;
  const { organizationId } = context;
  
  if (!conversation_id || !channel || !content) {
    throw new Error('conversation_id, channel e content são obrigatórios');
  }
  
  const supabase = getSupabaseServer();
  
  logger.info('[sendMessage] Sending message', { conversation_id, channel, organizationId });

  const correlationId = context.correlationId || `ai_${Date.now()}`;
  eventBus.publish(EVENTS.COMMUNICATION.OUTBOUND_QUEUED, {
    tenant_id: organizationId,
    correlation_id: correlationId,
    conversation_id,
    channel,
    content,
    media_url: media_url || null,
    lead_id: context.leadId || null,
    source: 'ai_agent'
  });
  
  // Log the outbound message
  if (context.leadId) {
    await supabase.from('lead_activities').insert({
      organization_id: organizationId,
      lead_id: context.leadId,
      type: channel || 'WhatsApp',
      description: content,
      metadata: {
        conversation_id,
        media_url: media_url || null,
        direction: 'outbound',
      },
      created_at: new Date().toISOString(),
    });
  }
  
  return {
    success: true,
    message_id: correlationId,
    queued: true,
    delivered: false
  };
}

/**
 * Match lead properties using existing service
 */
export async function matchLeadProperties(input, context) {
  const { lead_id, limit = 5 } = input;
  const { organizationId } = context;
  
  if (!lead_id) {
    throw new Error('lead_id é obrigatório');
  }
  
  // Import and use existing matcher
  const { matchLeadProperties: matcher } = await import('../leadPropertyMatcher.js');
  
  const result = await matcher(lead_id, organizationId, { limit });
  
  return {
    success: true,
    matches: result.matches || [],
    summary: result.summary
  };
}

/**
 * Calculate lead score based on profile and interactions
 */
export async function calculateLeadScore(input, context) {
  const { lead_id } = input;
  const { organizationId } = context;
  
  if (!lead_id) {
    throw new Error('lead_id é obrigatório');
  }
  
  const supabase = getSupabaseServer();
  
  // Get lead data
  const { data: lead } = await supabase
    .from('leads')
    .select('budget, ai_profile, classification, status, last_contacted_at, matched_properties')
    .eq('id', lead_id)
    .eq('organization_id', organizationId)
    .single();
  
  if (!lead) {
    throw new Error('Lead não encontrado');
  }
  
  let score = 0;
  const factors = {};
  
  // Budget alignment (0-30)
  if (lead.budget && lead.budget > 0) {
    score += 20;
    factors.budget = 'defined';
  }
  
  // AI profile temperature (0-25)
  const temp = lead.ai_profile?.temperature;
  if (temp === 'quente') { score += 25; factors.temperature = 'hot'; }
  else if (temp === 'morno') { score += 15; factors.temperature = 'warm'; }
  else if (temp === 'frio') { score += 5; factors.temperature = 'cold'; }
  
  // Classification (0-20)
  if (lead.classification) {
    score += 15;
    factors.classified = true;
  }
  
  // Status progress (0-15)
  const statusScores = { 'Novo': 5, 'Contato': 10, 'Qualificado': 15, 'Visita': 20, 'Proposta': 25, 'Fechado': 30 };
  score += statusScores[lead.status] || 0;
  factors.status = lead.status;
  
  // Recency (0-10)
  if (lead.last_contacted_at) {
    const daysSince = (Date.now() - new Date(lead.last_contacted_at).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSince <= 1) score += 10;
    else if (daysSince <= 3) score += 7;
    else if (daysSince <= 7) score += 5;
    factors.recency_days = Math.round(daysSince);
  }
  
  // Property matches (0-15)
  const matches = lead.matched_properties?.length || 0;
  if (matches > 0) {
    score += Math.min(15, matches * 3);
    factors.property_matches = matches;
  }
  
  // Cap at 100
  score = Math.min(100, score);
  
  // Update lead score in database
  await supabase
    .from('leads')
    .update({ lead_score: score })
    .eq('id', lead_id)
    .eq('organization_id', organizationId);
  
  return {
    success: true,
    score,
    factors,
    updated_at: new Date().toISOString()
  };
}

/**
 * Generate document from template
 */
export async function generateDocument(input, context) {
  const { template_id, data } = input;
  const { organizationId } = context;
  
  if (!template_id || !data) {
    throw new Error('template_id e data são obrigatórios');
  }
  
  const supabase = getSupabaseServer();
  
  // Get template
  const { data: template } = await supabase
    .from('contract_templates')
    .select('content, variables')
    .eq('id', template_id)
    .eq('organization_id', organizationId)
    .single();
  
  if (!template) {
    throw new Error('Template não encontrado');
  }
  
  // Simple variable replacement (in production, use a proper template engine)
  let content = template.content;
  for (const [key, value] of Object.entries(data)) {
    content = content.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(value));
  }
  
  // Save generated document (best-effort in urban_documents)
  let savedId = `doc_${Date.now()}`;
  try {
    const { data: doc, error: docErr } = await supabase
      .from('urban_documents')
      .insert({
        organization_id: organizationId,
        name: `Documento Gerado (${template_id})`,
        document_type: 'contract',
        status: 'generated',
      })
      .select('id')
      .maybeSingle();
    if (!docErr && doc?.id) {
      savedId = doc.id;
    }
  } catch (err) {
    logger.warn('[generateDocument] Optional persistence skipped:', err?.message);
  }

  return {
    success: true,
    document_id: savedId,
    content,
    preview: content.substring(0, 500) + (content.length > 500 ? '...' : ''),
  };
}

/**
 * Extract text from document (PDF, DOCX)
 */
export async function extractDocumentText(input, context) {
  const { document_id } = input;
  const { organizationId } = context;

  if (!document_id) {
    throw new Error('document_id é obrigatório');
  }

  const supabase = getSupabaseServer();

  // Get document record
  const { data: doc } = await supabase
    .from('documents')
    .select('id, bucket, object_key, original_name, mime_type, document_type, raw_text, extracted_data, status')
    .eq('id', document_id)
    .eq('organization_id', organizationId)
    .single();

  if (!doc) {
    throw new Error('Documento não encontrado');
  }

  return {
    success: true,
    text: doc.raw_text || `[Texto extraído de ${doc.original_name || 'documento'}]`,
    extracted_data: doc.extracted_data || {},
    status: doc.status,
    extracted_at: new Date().toISOString(),
  };
}

/**
 * Check availability for a visit
 */
export async function checkAvailability(input, context) {
  const { organizationId } = context;
  const requestedDateTime = input.datetime || input.date_time;
  const requestedDate = input.date || requestedDateTime?.slice(0, 10);

  if (!requestedDate) {
    throw new Error('date ou datetime é obrigatório para consultar disponibilidade');
  }

  const supabase = getSupabaseServer();
  const start = requestedDateTime || `${requestedDate}T00:00:00.000Z`;
  const end = requestedDateTime
    ? new Date(new Date(requestedDateTime).getTime() + 60 * 60 * 1000).toISOString()
    : `${requestedDate}T23:59:59.999Z`;

  const { data: appointments, error } = await supabase
    .from('lead_appointments')
    .select('id, appointment_date, status, title')
    .eq('organization_id', organizationId)
    .gte('appointment_date', start)
    .lte('appointment_date', end)
    .neq('status', 'canceled')
    .order('appointment_date', { ascending: true });

  if (error) throw error;

  return {
    success: true,
    date: requestedDate,
    requested_datetime: requestedDateTime || null,
    available: requestedDateTime ? (appointments || []).length === 0 : null,
    busy_appointments: appointments || [],
    message: requestedDateTime
      ? ((appointments || []).length === 0 ? 'Horário sem conflito registrado.' : 'Horário possui conflito registrado.')
      : 'Consulta retornou compromissos já registrados para a data.'
  };
}

/**
 * Schedule a visit
 */
export async function scheduleVisit(input, context) {
  const { property_id, datetime, date_time } = input;
  const { organizationId, leadId } = context;

  const finalDatetime = datetime || date_time;

  if (!finalDatetime || !leadId) {
    throw new Error('datetime e leadId são obrigatórios para agendar a visita');
  }

  const visitDate = new Date(finalDatetime);
  if (!isFutureDate(finalDatetime)) {
    throw new Error('datetime deve ser uma data futura válida');
  }

  const supabase = getSupabaseServer();
  
  const { data: conflicts, error: conflictError } = await supabase
    .from('lead_appointments')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('appointment_date', visitDate.toISOString())
    .neq('status', 'canceled')
    .limit(1);

  if (conflictError) throw conflictError;
  if (conflicts?.length) throw new Error('Já existe um compromisso nesse horário');

  const { data: visit, error } = await supabase
    .from('lead_appointments')
    .insert({
      organization_id: organizationId,
      lead_id: leadId,
      title: 'Visita Agendada via IA',
      appointment_date: visitDate.toISOString(),
      type: 'Visita',
      status: 'pending',
      notes: [
        input.notes || 'Agendado pela assistente virtual',
        property_id ? `property_id=${property_id}` : null
      ].filter(Boolean).join('\n')
    })
    .select()
    .single();

  if (error) throw error;

  // Update lead status and visit flag
  const { error: leadError } = await supabase
    .from('leads')
    .update({ 
      status: 'Visita',
      next_visit_at: visitDate.toISOString()
    })
    .eq('id', leadId)
    .eq('organization_id', organizationId);

  if (leadError) throw leadError;

  return {
    success: true,
    visit_id: visit.id,
    confirmed_datetime: visit.appointment_date,
    message: "Visita agendada com sucesso!"
  };
}

/**
 * Create a follow-up reminder
 */
export async function createFollowup(input, context) {
  const { due_at, reason } = input;
  const { organizationId, leadId } = context;

  if (!due_at || !leadId) {
    throw new Error('due_at é obrigatório para o follow-up');
  }

  const dueDate = new Date(due_at);
  if (!isFutureDate(due_at)) {
    throw new Error('due_at deve ser uma data futura válida');
  }

  const supabase = getSupabaseServer();

  const { data: followup, error: followupError } = await supabase
    .from('lead_followups')
    .insert({
      organization_id: organizationId,
      lead_id: leadId,
      title: reason || 'Follow-up automático da IA',
      notes: reason || null,
      due_at: dueDate.toISOString(),
      kind: 'follow_up',
      status: 'pending',
      metadata: {
        source: 'ai_agent',
        conversation_id: context.conversationId || null,
        idempotency_key: context.idempotencyKey || null
      }
    })
    .select('id, due_at, kind, status')
    .single();

  if (followupError) throw followupError;

  const { error: leadError } = await supabase
    .from('leads')
    .update({ 
      next_follow_up_at: dueDate.toISOString(),
      ai_next_action: reason || 'Follow-up agendado'
    })
    .eq('id', leadId)
    .eq('organization_id', organizationId);

  if (leadError) throw leadError;

  return {
    success: true,
    follow_up_id: followup.id,
    follow_up_date: followup.due_at,
    message: "Follow-up agendado com sucesso."
  };
}

/**
 * List pending follow-ups for the organization/agent
 */
export async function listPendingFollowups(input, context) {
  const { organizationId } = context;
  const supabase = getSupabaseServer();
  
  const { data: leads } = await supabase
    .from('leads')
    .select('id, name, next_follow_up_at, ai_next_action')
    .eq('organization_id', organizationId)
    .not('next_follow_up_at', 'is', null)
    .lte('next_follow_up_at', new Date(Date.now() + 86400000 * 3).toISOString()) // next 3 days
    .order('next_follow_up_at', { ascending: true })
    .limit(10);
    
  return {
    success: true,
    pending_count: leads?.length || 0,
    leads: leads || []
  };
}

export default {
  simulateFinancing,
  sendMessage,
  matchLeadProperties,
  calculateLeadScore,
  generateDocument,
  extractDocumentText,
  checkAvailability,
  scheduleVisit,
  createFollowup,
  listPendingFollowups
};
