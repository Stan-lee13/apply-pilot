import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface TimelineMilestone {
  year: number;
  title: string;
  salary_estimate: number;
  key_skills_gained: string[];
  description: string;
}

interface CareerPath {
  path_name: string;
  likelihood_percent: number;
  milestones: TimelineMilestone[];
  risks: string[];
  accelerators: string[];
}

export interface CareerTimeline {
  current_position: { title: string; estimated_salary: number; level: string };
  paths: CareerPath[];
  industry_trends: string[];
  recommended_path: string;
  reasoning: string;
}

export function useCareerTimeline() {
  return useMutation({
    mutationFn: async (params: {
      resume_skills: string[];
      resume_experience: number | null;
      current_role: string;
      target_jobs: { title: string; company: string }[];
    }) => {
      const { data, error } = await supabase.functions.invoke('career-timeline', { body: params });
      if (error) throw error;
      if (!data.success) throw new Error(data.error);
      return data.timeline as CareerTimeline;
    },
  });
}
