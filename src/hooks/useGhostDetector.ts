import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface GhostAnalysis {
  ghost_risk_score: number;
  risk_level: string;
  red_flags: { flag: string; severity: string; explanation: string }[];
  green_flags: { flag: string; explanation: string }[];
  estimated_response_days: number;
  follow_up_strategy: {
    optimal_follow_up_day: number;
    email_template: string;
    linkedin_approach: string;
  };
  company_responsiveness_estimate: string;
  recommendation: string;
}

export function useGhostDetector() {
  return useMutation({
    mutationFn: async (params: {
      job_title: string;
      company: string;
      job_description: string;
      posted_at: string | null;
    }) => {
      const { data, error } = await supabase.functions.invoke('ghost-detector', { body: params });
      if (error) throw error;
      if (!data.success) throw new Error(data.error);
      return data.analysis as GhostAnalysis;
    },
  });
}
