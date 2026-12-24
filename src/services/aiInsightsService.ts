import type { DailyOverviewMetrics, WeeklySummaryMetrics } from '../types';

export interface AIInsightContext {
  userName: string;
  timezone: string;
  dailyMetrics: DailyOverviewMetrics;
  weeklyMetrics: WeeklySummaryMetrics;
}

export interface AIInsightResponse {
  status: 'not_connected' | 'insufficient_data' | 'ready';
  summary: string;
  observations: string[];
  generatedAt: string;
}

export interface AIInsightsProvider {
  readonly id: string;
  readonly isConfigured: boolean;
  generateInsights(context: AIInsightContext): Promise<AIInsightResponse>;
}

/**
 * Prepared service interface for future server-side Gemini API integration.
 * Intentionally unconnected at this stage; deterministic analytics remain the sole source of truth.
 */
class UnconnectedGeminiInsightsProvider implements AIInsightsProvider {
  readonly id = 'gemini-pending';
  readonly isConfigured = false;

  async generateInsights(_context: AIInsightContext): Promise<AIInsightResponse> {
    return {
      status: 'not_connected',
      summary:
        'AI narrative summaries are prepared for future server-side Gemini integration and are not yet connected.',
      observations: [],
      generatedAt: new Date().toISOString(),
    };
  }
}

export const aiInsightsService: AIInsightsProvider = new UnconnectedGeminiInsightsProvider();
