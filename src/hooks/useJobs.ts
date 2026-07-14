import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Job, JobMatch } from '@/types/database';

export function useJobMatches() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['job-matches', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('job_matches')
        .select(`
          *,
          job:jobs(*)
        `)
        .eq('user_id', user.id)
        .eq('is_dismissed', false)
        .order('match_score', { ascending: false });
      
      if (error) throw error;
      return data as unknown as JobMatch[];
    },
    enabled: !!user,
  });
}

export function useDismissJobMatch() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (matchId: string) => {
      if (!user) throw new Error('Not authenticated');
      
      const { error } = await supabase
        .from('job_matches')
        .update({ is_dismissed: true })
        .eq('id', matchId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-matches', user?.id] });
    },
  });
}

export function useAllJobs() {
  return useQuery({
    queryKey: ['all-jobs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('jobs')
        .select('*')
        .order('posted_at', { ascending: false })
        .limit(100);
      
      if (error) throw error;
      return data as unknown as Job[];
    },
  });
}
