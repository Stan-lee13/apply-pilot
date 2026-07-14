import { useMutation, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export interface SkillGapResult {
  success: boolean;
  coverage_score: number;
  readiness_score: number;
  readiness_factors: { factor: string; met: boolean; weight: number }[];
  matched_skills: string[];
  strong_skills: string[];
  missing_skills: { skill: string; demand: number; priority: string }[];
  categories: { name: string; score: number; matched: number; total: number }[];
  learning_suggestions: { skill: string; resource_type: string; suggestion: string }[];
  total_jobs_analyzed: number;
  user_skill_count: number;
}

export function useSkillGapAnalysis() {
  return useMutation({
    mutationFn: async (): Promise<SkillGapResult> => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');

      const response = await fetch(`${SUPABASE_URL}/functions/v1/skill-gap`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to analyze skills');
      return data;
    },
  });
}
