import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export interface TailoredResume {
  success: boolean;
  job: { id: string; title: string; company: string };
  resume_id: string;
  tailored_summary: string;
  tailored_skills: string[];
  tailored_experience: { title: string; company: string; duration: string; bullets: string[] }[];
  tailored_education: { degree: string; school: string; year: string }[];
  ats_score: number;
  ats_keywords_matched: string[];
  ats_keywords_missing: string[];
  improvement_suggestions: string[];
  bullet_strength_scores: { original: string; improved: string; score_before: number; score_after: number }[];
}

export function useTailorResume() {
  return useMutation({
    mutationFn: async ({ job_id, resume_id, tone }: { job_id: string; resume_id?: string; tone?: string }): Promise<TailoredResume> => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Not authenticated');

      const response = await fetch(`${SUPABASE_URL}/functions/v1/tailor-resume`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ job_id, resume_id, tone }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to tailor resume');
      return data;
    },
  });
}
