import type { SaasPlanSpec } from './saasPlansService';
import { resolveBrandPlanSpec } from './saasPlansService';
import { t2AgentApi } from './t2AgentApiClient';

export function resolveAgentPlanType(planId: string): 'starter' | 'pro' | 'enterprise' {
  const lower = String(planId || '').toLowerCase();
  if (lower.includes('1750') || lower.includes('starter')) return 'starter';
  if (lower.includes('20000') || lower.includes('25000') || lower.includes('50000') || lower.includes('enterprise') || lower.includes('sovereign')) {
    return 'enterprise';
  }
  return 'pro';
}

/**
 * Synchronizes an activated paid subscription (Paymob or manual receipt) to T2 Agent
 * so WhatsApp quota limits and ACTIVE_PRO state are upgraded immediately without stalling at trial's 500-msg cap.
 */
export async function syncActivatedSubscriptionToAgent(params: {
  brandId: string;
  agentBrandId?: string;
  planId?: string;
  planAmount?: number;
  planSpec?: SaasPlanSpec;
  expiresAt?: string;
  notes?: string;
}): Promise<{ synced: boolean; agentBrandId: string; monthlyQuotaLimit: number; error?: string }> {
  const spec = params.planSpec || resolveBrandPlanSpec({ planId: params.planId, planAmount: params.planAmount });
  const targetAgentBrandId = String(params.agentBrandId || params.brandId || '').trim();
  const monthlyQuotaLimit = Number(spec.monthlyWhatsappChats || 4000);
  if (!targetAgentBrandId) {
    return { synced: false, agentBrandId: '', monthlyQuotaLimit, error: 'Missing brandId' };
  }

  try {
    await t2AgentApi.executeExternalAdminAction('activate_subscription', {
      brandId: targetAgentBrandId,
      planId: spec.id,
      planType: resolveAgentPlanType(spec.id),
      planTitle: spec.nameAr,
      monthlyQuotaLimit,
      expiresAt: params.expiresAt,
      monthsCount: 1,
      notes: params.notes || `Activated via T2OS (${spec.id})`,
    });

    const st: any = await t2AgentApi.getBrandStatus(targetAgentBrandId).catch(() => null);
    if (st?.isPaused) {
      await t2AgentApi.togglePauseBot(targetAgentBrandId).catch(() => {});
    }
    return { synced: true, agentBrandId: targetAgentBrandId, monthlyQuotaLimit };
  } catch (err: any) {
    return {
      synced: false,
      agentBrandId: targetAgentBrandId,
      monthlyQuotaLimit,
      error: String(err?.message || err || 'Agent sync failed'),
    };
  }
}
