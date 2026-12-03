/**
 * Tool Registry - Centralized Tool Definitions
 * 
 * Manages all available tools, their schemas, handlers, and permissions.
 * Provides lookup, validation, and execution interface.
 */

import { getSupabaseServer } from '../../lib/supabase-server.js';
import { logger } from '../../utils/logger.js';
import crypto from 'node:crypto';

// ============================================================
// TOOL REGISTRY CLASS
// ============================================================

export class ToolRegistry {
  constructor() {
    this.cache = new Map();
    this.cacheExpiry = new Map();
    this.CACHE_TTL = 5 * 60 * 1000; // 5 minutes
  }

  /**
   * Get all active tools for an organization (global + tenant-specific)
   */
  async getToolsForOrganization(organizationId) {
    const cacheKey = `tools_${organizationId}`;
    const now = Date.now();
    
    if (this.cache.has(cacheKey) && this.cacheExpiry.get(cacheKey) > now) {
      return this.cache.get(cacheKey);
    }

    const supabase = getSupabaseServer();
    
    // Get global tools (organization_id IS NULL) + tenant tools
    const { data: tools, error } = await supabase
      .from('ai_tools')
      .select('*')
      .or(`organization_id.is.null,organization_id.eq.${organizationId}`)
      .eq('is_active', true)
      .order('category', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      logger.error('[ToolRegistry] Failed to fetch tools', { error: error.message, organizationId });
      throw new Error('Failed to load tool registry');
    }

    const formatted = tools?.map(t => ({
      id: t.id,
      name: t.name,
      displayName: t.display_name,
      category: t.category,
      description: t.description,
      inputSchema: t.input_schema,
      outputSchema: t.output_schema,
      handlerType: t.handler_type,
      handlerConfig: t.handler_config,
      requiresApproval: t.requires_approval
    })) || [];

    this.cache.set(cacheKey, formatted);
    this.cacheExpiry.set(cacheKey, now + this.CACHE_TTL);
    
    return formatted;
  }

  /**
   * Get tool by name for organization
   */
  async getTool(organizationId, toolName) {
    const tools = await this.getToolsForOrganization(organizationId);
    return tools.find(t => t.name === toolName);
  }

  /**
   * Get tools by category
   */
  async getToolsByCategory(organizationId, category) {
    const tools = await this.getToolsForOrganization(organizationId);
    return tools.filter(t => t.category === category);
  }

  async getAgentTools(agentVersionId) {
    const supabase = getSupabaseServer();
    
    // 1. Get the tool names from the agent version
    const { data: versionData, error: versionError } = await supabase
      .from('ai_agent_versions')
      .select('tools, ai_agents!ai_agent_versions_agent_id_fkey!inner(organization_id)')
      .eq('id', agentVersionId)
      .single();

    if (versionError) {
      logger.error('[ToolRegistry] Failed to fetch agent version tools', { error: versionError.message, agentVersionId });
      throw new Error('Failed to load agent version tools');
    }

    const configuredToolNames = versionData.tools || [];
    const { data: linkedTools, error: linkedToolsError } = await supabase
      .from('ai_agent_tools')
      .select('tool_id, ai_tools!inner(name)')
      .eq('agent_version_id', agentVersionId);

    if (linkedToolsError) {
      logger.error('[ToolRegistry] Failed to fetch linked agent tools', {
        error: linkedToolsError.message,
        agentVersionId
      });
      throw new Error('Failed to load agent tool permissions');
    }

    // New versions must use the explicit relation. Legacy versions without
    // relation rows remain compatible through their immutable tools snapshot.
    const linkedToolNames = (linkedTools || [])
      .map((item) => item.ai_tools?.name)
      .filter(Boolean);
    const toolNames = linkedToolNames.length > 0 ? linkedToolNames : configuredToolNames;
    if (!toolNames.length) return [];

    // 2. Fetch the tool definitions from ai_tools
    // Need to handle both global tools (organization_id is null) and tenant tools
    const orgId = versionData.ai_agents?.organization_id;
    
    const { data: toolsData, error: toolsError } = await supabase
      .from('ai_tools')
      .select('id, name, display_name, category, description, input_schema, output_schema, handler_type, handler_config, requires_approval')
      .in('name', toolNames)
      .or(`organization_id.is.null${orgId ? `,organization_id.eq.${orgId}` : ''}`);

    if (toolsError) {
      logger.error('[ToolRegistry] Failed to fetch tool definitions', { error: toolsError.message, toolNames });
      throw new Error('Failed to load tool definitions');
    }

    return toolsData?.map(t => ({
      id: t.id,
      name: t.name,
      displayName: t.display_name,
      category: t.category,
      description: t.description,
      inputSchema: t.input_schema,
      outputSchema: t.output_schema,
      handlerType: t.handler_type,
      handlerConfig: t.handler_config,
      requiresApproval: t.requires_approval,
      configOverride: {} // We don't have overrides yet since we bypassed ai_agent_tools
    })) || [];
  }

  /**
   * Validate tool input against schema
   */
  validateInput(tool, input) {
    const schema = tool.inputSchema;
    if (!schema) return { valid: true };
    
    // Basic validation - in production use a JSON Schema validator like ajv
    const required = schema.required || [];
    for (const field of required) {
      if (!(field in input)) {
        return { valid: false, error: `Campo obrigatório ausente: ${field}` };
      }
    }
    
    // Type checking for properties
    if (schema.properties) {
      for (const [key, value] of Object.entries(input)) {
        const propSchema = schema.properties[key];
        if (propSchema && propSchema.type) {
          const expectedType = propSchema.type;
          const actualType = Array.isArray(value) ? 'array' : typeof value;
          
          if (expectedType === 'number' && actualType !== 'number') {
            return { valid: false, error: `Campo ${key} deve ser número` };
          }
          if (expectedType === 'string' && actualType !== 'string') {
            return { valid: false, error: `Campo ${key} deve ser string` };
          }
          if (expectedType === 'boolean' && actualType !== 'boolean') {
            return { valid: false, error: `Campo ${key} deve ser booleano` };
          }
          if (expectedType === 'array' && actualType !== 'array') {
            return { valid: false, error: `Campo ${key} deve ser array` };
          }
        }
      }
    }
    
    return { valid: true };
  }

  /**
   * Clear cache (call after tool updates)
   */
  clearCache(organizationId = null) {
    if (organizationId) {
      this.cache.delete(`tools_${organizationId}`);
      this.cacheExpiry.delete(`tools_${organizationId}`);
    } else {
      this.cache.clear();
      this.cacheExpiry.clear();
    }
  }
}

// Singleton
let toolRegistryInstance = null;

export function getToolRegistry() {
  if (!toolRegistryInstance) {
    toolRegistryInstance = new ToolRegistry();
  }
  return toolRegistryInstance;
}

// ============================================================
// POLICY ENGINE - Security Layer between LLM and Tools
// ============================================================

export class PolicyEngine {
  constructor(toolRegistry = null) {
    this.toolRegistry = toolRegistry || getToolRegistry();
    this.rateLimits = new Map(); // tool -> { count, windowStart }
    this.RATE_LIMIT_WINDOW = 60000; // 1 minute
    this.DEFAULT_RATE_LIMIT = 30; // per minute per agent
    this.idempotencyCache = new Map();
  }

  /**
   * Main entry point - validates and executes tool call
   */
  async executeToolCall(agentVersionId, toolName, input, context = {}) {
    const startTime = Date.now();
    const { organizationId, conversationId, leadId, agentId, idempotencyKey } = context;
    const idempotencyScope = idempotencyKey
      ? `${organizationId || 'unknown'}:${agentVersionId}:${toolName}:${idempotencyKey}`
      : null;
    
    try {
      if (idempotencyScope && this.idempotencyCache.has(idempotencyScope)) {
        return this.idempotencyCache.get(idempotencyScope);
      }

      const persistedIdempotency = await this.getPersistedIdempotency(
        organizationId,
        toolName,
        idempotencyKey
      );
      if (persistedIdempotency) {
        this.idempotencyCache.set(idempotencyScope, persistedIdempotency);
        return persistedIdempotency;
      }

      // 1. Get agent's authorized tools
      const agentTools = await this.toolRegistry.getAgentTools(agentVersionId);
      const tool = agentTools.find(t => t.name === toolName);
      
      if (!tool) {
        return this.auditAndReturn({
          success: false,
          error: `Tool '${toolName}' not authorized for this agent`,
          code: 'TOOL_NOT_AUTHORIZED',
          executionTimeMs: Date.now() - startTime
        }, { agentVersionId, agentId, toolName, input, organizationId });
      }

      // 2. Validate input schema
      const validation = this.toolRegistry.validateInput(tool, input);
      if (!validation.valid) {
        return this.auditAndReturn({
          success: false,
          error: validation.error,
          code: 'INVALID_INPUT',
          executionTimeMs: Date.now() - startTime
        }, { agentVersionId, agentId, toolName, input, organizationId });
      }

      // 3. Check rate limits
      const rateLimitCheck = this.checkRateLimit(agentVersionId, toolName);
      if (!rateLimitCheck.allowed) {
        return this.auditAndReturn({
          success: false,
          error: `Rate limit exceeded for ${toolName}`,
          code: 'RATE_LIMIT_EXCEEDED',
          retryAfter: rateLimitCheck.retryAfter,
          executionTimeMs: Date.now() - startTime
        }, { agentVersionId, agentId, toolName, input, organizationId });
      }

      // 4. Check approval requirement
      if (tool.requiresApproval && !context.approved) {
        return this.auditAndReturn({
          success: false,
          error: 'Tool requires human approval',
          code: 'APPROVAL_REQUIRED',
          requiresApproval: true,
          executionTimeMs: Date.now() - startTime
        }, { agentVersionId, agentId, toolName, input, organizationId });
      }

      // 5. Execute tool based on handler type
      const result = await this.executeHandler(tool, input, context);
      
      // 6. Record successful execution for rate limiting
      this.recordExecution(agentVersionId, toolName);
      
      const response = await this.auditAndReturn({
        success: true,
        data: result,
        executionTimeMs: Date.now() - startTime
      }, { agentVersionId, agentId, toolName, input, organizationId, conversationId, leadId });

      if (idempotencyScope) {
        this.idempotencyCache.set(idempotencyScope, response);
        await this.persistIdempotency({
          organizationId,
          agentVersionId,
          toolName,
          idempotencyKey,
          input,
          response
        });
        setTimeout(() => this.idempotencyCache.delete(idempotencyScope), 15 * 60 * 1000).unref?.();
      }

      return response;

    } catch (error) {
      logger.error('[PolicyEngine] Tool execution error', { 
        error: error.message, 
        agentVersionId, 
        toolName 
      });
      
      return this.auditAndReturn({
        success: false,
        error: error.message,
        code: 'EXECUTION_ERROR',
        executionTimeMs: Date.now() - startTime
      }, { agentVersionId, agentId, toolName, input, organizationId });
    }
  }

  /**
   * Execute tool handler based on type
   */
  async executeHandler(tool, input, context) {
    const { handlerType, handlerConfig } = tool;
    const { organizationId, conversationId, leadId } = context;
    const supabase = getSupabaseServer();

    switch (handlerType) {
      case 'SUPABASE_RPC':
        return await this.executeSupabaseRpc(handlerConfig.function, input, organizationId);
      
      case 'SUPABASE_QUERY':
        return await this.executeSupabaseQuery(handlerConfig, input, organizationId);
      
      case 'INTERNAL_FUNCTION':
        return await this.executeInternalFunction(handlerConfig.handler, input, context);
      
      case 'HTTP_WEBHOOK':
        return await this.executeWebhook(handlerConfig, input, context);
      
      case 'EXTERNAL_API':
        return await this.executeExternalApi(handlerConfig, input, context);
      
      default:
        throw new Error(`Unknown handler type: ${handlerType}`);
    }
  }

  async executeSupabaseRpc(functionName, input, organizationId) {
    const supabase = getSupabaseServer();
    
    // Add organization_id to input if not present
    const rpcInput = { ...input, organization_id: organizationId };
    
    const { data, error } = await supabase.rpc(functionName, rpcInput);
    
    if (error) {
      throw new Error(`RPC ${functionName} failed: ${error.message}`);
    }
    
    return data;
  }

  async executeSupabaseQuery(config, input, organizationId) {
    const supabase = getSupabaseServer();
    const { table, select, filters = {}, limit = 10 } = config;
    
    let query = supabase.from(table).select(select || '*');
    
    // Apply organization filter
    query = query.eq('organization_id', organizationId);
    
    // Apply additional filters
    for (const [key, value] of Object.entries(filters)) {
      const inputValue = input[key];
      if (inputValue !== undefined) {
        query = query.eq(key, inputValue);
      }
    }
    
    query = query.limit(limit);
    
    const { data, error } = await query;
    
    if (error) {
      throw new Error(`Query failed: ${error.message}`);
    }
    
    return { results: data };
  }

  async executeInternalFunction(handlerName, input, context) {
    // Import handlers dynamically
    const { 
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
    } = await import('./toolHandlers.js');
    
    const handlers = {
      simulate_financing: simulateFinancing,
      send_message: sendMessage,
      match_lead_properties: matchLeadProperties,
      calculate_lead_score: calculateLeadScore,
      generate_document: generateDocument,
      extract_document_text: extractDocumentText,
      check_availability: checkAvailability,
      schedule_visit: scheduleVisit,
      create_followup: createFollowup,
      list_pending_followups: listPendingFollowups
    };
    
    const handler = handlers[handlerName];
    if (!handler) {
      throw new Error(`Internal handler not found: ${handlerName}`);
    }
    
    return await handler(input, context);
  }

  async executeWebhook(config, input, context) {
    const { url, method = 'POST', headers = {}, timeout = 10000 } = config;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers
        },
        body: JSON.stringify({ ...input, context }),
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`Webhook failed: ${response.status} ${await response.text()}`);
      }
      
      return await response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new Error('Webhook timeout');
      }
      throw error;
    }
  }

  async executeExternalApi(config, input, context) {
    const { provider, endpoint, apiKey } = config;
    
    // Provider-specific implementations
    switch (provider) {
      case 'elevenlabs':
        return await this.callElevenLabs(endpoint, input, apiKey);
      case 'openai':
        return await this.callOpenAI(endpoint, input, apiKey);
      default:
        throw new Error(`External API provider not supported: ${provider}`);
    }
  }

  async callElevenLabs(endpoint, input, apiKey) {
    const response = await fetch(`https://api.elevenlabs.io/v1${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': apiKey
      },
      body: JSON.stringify(input)
    });
    
    if (!response.ok) {
      throw new Error(`ElevenLabs API error: ${response.status}`);
    }
    
    return await response.json();
  }

  async callOpenAI(endpoint, input, apiKey) {
    const response = await fetch(`https://api.openai.com/v1${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(input)
    });
    
    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }
    
    return await response.json();
  }

  /**
   * Rate limiting per agent per tool
   */
  checkRateLimit(agentVersionId, toolName) {
    const key = `${agentVersionId}:${toolName}`;
    const now = Date.now();
    const record = this.rateLimits.get(key);
    
    if (!record || now - record.windowStart > this.RATE_LIMIT_WINDOW) {
      this.rateLimits.set(key, { count: 0, windowStart: now });
      return { allowed: true };
    }
    
    const limit = this.DEFAULT_RATE_LIMIT;
    if (record.count >= limit) {
      return { 
        allowed: false, 
        retryAfter: this.RATE_LIMIT_WINDOW - (now - record.windowStart) 
      };
    }
    
    return { allowed: true };
  }

  recordExecution(agentVersionId, toolName) {
    const key = `${agentVersionId}:${toolName}`;
    const record = this.rateLimits.get(key);
    if (record) {
      record.count++;
    }
  }

  async getPersistedIdempotency(organizationId, toolName, idempotencyKey) {
    if (!organizationId || !idempotencyKey) return null;
    const { data, error } = await getSupabaseServer()
      .from('ai_tool_idempotency')
      .select('response')
      .eq('organization_id', organizationId)
      .eq('tool_name', toolName)
      .eq('idempotency_key', idempotencyKey)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (error) {
      logger.warn('[PolicyEngine] Idempotency lookup unavailable', { error: error.message });
      return null;
    }
    return data?.response || null;
  }

  async persistIdempotency({ organizationId, agentVersionId, toolName, idempotencyKey, input, response }) {
    if (!organizationId || !idempotencyKey) return;
    const requestHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(input || {}))
      .digest('hex');

    const { error } = await getSupabaseServer()
      .from('ai_tool_idempotency')
      .upsert({
        organization_id: organizationId,
        agent_version_id: agentVersionId,
        tool_name: toolName,
        idempotency_key: idempotencyKey,
        request_hash: requestHash,
        response
      }, { onConflict: 'organization_id,idempotency_key,tool_name' });

    if (error) {
      logger.warn('[PolicyEngine] Idempotency persistence unavailable', { error: error.message });
    }
  }

  /**
   * Audit logging for all tool executions
   */
  async auditAndReturn(result, context) {
    const supabase = getSupabaseServer();

    const redact = (value) => {
      if (value === null || value === undefined) return value;
      if (typeof value === 'string') {
        return value
          .replace(/([\w.+-]+)@[\w.-]+\.[A-Za-z]{2,}/g, '[email-redacted]')
          .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[cpf-redacted]')
          .replace(/\b(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?9?\d{4}[-\s]?\d{4}\b/g, '[phone-redacted]')
          .replace(/(api[_-]?key|token|secret|password|senha)\s*[:=]\s*[^,\s]+/gi, '$1=[secret-redacted]');
      }
      if (Array.isArray(value)) return value.map(redact);
      if (typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => {
          const sensitive = /cpf|cnpj|phone|telefone|email|token|secret|password|senha|api.?key/i.test(key);
          return [key, sensitive ? '[redacted]' : redact(item)];
        }));
      }
      return value;
    };

    // Log to execution logs (async, don't await)
    supabase.from('ai_execution_logs').insert({
      organization_id: context.organizationId,
      tenant_id: context.organizationId,
      agent_id: context.agentId || null,
      event_type: 'TOOL_EXECUTION',
      channel: context.channel,
      instance_id: context.instanceId,
      conversation_id: context.conversationId,
      metadata: { input: redact(context.input), output: redact(result), lead_id: context.leadId ? '[redacted]' : null },
      status: result.success ? 'success' : 'failed',
      created_at: new Date().toISOString()
    }).then(({ error }) => {
      if (error) logger.error('[PolicyEngine] Failed to log execution', { error: error.message });
    }).catch(e => logger.error('[PolicyEngine] Audit log error', { error: e.message }));
    
    return result;
  }
}

// Singleton
let policyEngineInstance = null;

export function getPolicyEngine() {
  if (!policyEngineInstance) {
    policyEngineInstance = new PolicyEngine();
  }
  return policyEngineInstance;
}

export default { ToolRegistry, PolicyEngine };
