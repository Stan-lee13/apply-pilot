import { useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';
import { usePrimaryResume } from '@/hooks/useResumes';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

interface AutoJobEngineResponse {
  success: boolean;
  matches_found: number;
  top_score: number;
  drafts_created: number;
  draft_ids?: string[];
  errors?: string[];
  message: string;
  error?: string;
  status?: string;
}

async function runAutoJobEngine(): Promise<AutoJobEngineResponse> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${SUPABASE_URL}/functions/v1/auto-job-engine`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
  });

  const data = await response.json();
  
  if (!response.ok) {
    // Handle missing prerequisites gracefully
    if (data.status === 'missing_profile' || data.status === 'missing_resume') {
      return { ...data, success: false, matches_found: 0, drafts_created: 0, top_score: 0, message: '' };
    }
    throw new Error(data.error || 'Failed to run auto job engine');
  }

  return data;
}

export function useAutoJobEngine() {
  const { user } = useAuth();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const { data: primaryResume, isLoading: resumeLoading } = usePrimaryResume();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const hasRun = useRef(false);
  const lastRunKey = useRef<string>('');

  const mutation = useMutation({
    mutationFn: runAutoJobEngine,
    onSuccess: (data) => {
      if (data.success && (data.matches_found > 0 || data.drafts_created > 0)) {
        // Invalidate relevant queries to refresh data
        queryClient.invalidateQueries({ queryKey: ['job-matches', user?.id] });
        queryClient.invalidateQueries({ queryKey: ['applications', user?.id] });
        
        if (data.drafts_created > 0) {
          toast({
            title: 'Applications Ready',
            description: `Found ${data.matches_found} matching jobs and created ${data.drafts_created} application drafts for your review.`,
          });
        } else if (data.matches_found > 0) {
          toast({
            title: 'Jobs Matched',
            description: `Found ${data.matches_found} matching jobs. Top match score: ${data.top_score}%`,
          });
        }
      }
    },
    onError: (error: Error) => {
      // Only show error for actual failures, not missing prerequisites
      if (!error.message.includes('required')) {
        console.error('Auto job engine error:', error);
      }
    },
  });

  useEffect(() => {
    // Don't run while loading or if already running
    if (profileLoading || resumeLoading || mutation.isPending) {
      return;
    }

    // Check prerequisites
    const hasProfile = !!profile?.full_name;
    const hasResume = !!primaryResume;

    if (!hasProfile || !hasResume || !user?.id) {
      return;
    }

    // Create a key based on current state to prevent duplicate runs
    const runKey = `${user.id}-${profile.updated_at}-${primaryResume.id}`;
    
    // Only run if we haven't run with this exact state before
    if (hasRun.current && lastRunKey.current === runKey) {
      return;
    }

    // Run the auto job engine
    hasRun.current = true;
    lastRunKey.current = runKey;
    mutation.mutate();
  }, [user?.id, profile, primaryResume, profileLoading, resumeLoading, mutation.isPending]);

  return {
    isRunning: mutation.isPending,
    runManually: mutation.mutate,
    lastResult: mutation.data,
    error: mutation.error,
  };
}

// Hook for manual triggering (e.g., from a button)
export function useRunAutoJobEngine() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: runAutoJobEngine,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['job-matches', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['applications', user?.id] });
      
      if (data.success) {
        toast({
          title: 'Job Search Complete',
          description: data.message,
        });
      }
    },
    onError: (error: Error) => {
      toast({
        variant: 'destructive',
        title: 'Job Search Failed',
        description: error.message,
      });
    },
  });
}
