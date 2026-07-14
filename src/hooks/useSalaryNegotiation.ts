import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface NegotiationStrategy {
  market_analysis: {
    estimated_range_low: number;
    estimated_range_high: number;
    median: number;
    your_position: string;
    leverage_rating: number;
  };
  negotiation_script: { phase: string; what_to_say: string; tone: string; tip: string }[];
  counter_offer_template: string;
  power_moves: { move: string; when_to_use: string; risk_level: string }[];
  common_traps: { trap: string; how_to_handle: string }[];
  non_salary_levers: { benefit: string; typical_value: string; negotiation_tip: string }[];
  walk_away_signals: string[];
  confidence_boosters: string[];
  final_recommendation: string;
}

export function useSalaryNegotiation() {
  return useMutation({
    mutationFn: async (params: {
      job_title: string;
      company?: string;
      location?: string;
      current_salary?: number;
      desired_salary?: number;
      years_experience?: number;
      skills?: string[];
      scenario: string;
    }) => {
      const { data, error } = await supabase.functions.invoke('salary-negotiation', { body: params });
      if (error) throw error;
      if (!data.success) throw new Error(data.error);
      return data.strategy as NegotiationStrategy;
    },
  });
}
