import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface NetworkIntel {
  company_intel: {
    culture_signals: string[];
    recent_news: string[];
    growth_stage: string;
    hiring_velocity: string;
    glassdoor_sentiment: string;
  };
  networking_paths: {
    path_name: string;
    difficulty: string;
    effectiveness: number;
    steps: string[];
    sample_message: string;
    platform: string;
  }[];
  hidden_connections: {
    connection_type: string;
    description: string;
    how_to_find: string;
    approach_strategy: string;
  }[];
  insider_tips: { tip: string; source_type: string; impact: string }[];
  outreach_templates: {
    cold_email: string;
    linkedin_connection: string;
    informational_interview_request: string;
    follow_up_after_application: string;
  };
  timing_advice: { best_day_to_reach_out: string; best_time: string; avoid: string };
  referral_probability: number;
  strategy_summary: string;
}

export function useNetworkIntel() {
  return useMutation({
    mutationFn: async (params: {
      company: string;
      job_title: string;
      user_background?: string;
      user_skills?: string[];
    }) => {
      const { data, error } = await supabase.functions.invoke('network-intel', { body: params });
      if (error) throw error;
      if (!data.success) throw new Error(data.error);
      return data.intel as NetworkIntel;
    },
  });
}
