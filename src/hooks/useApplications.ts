import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Tables, Enums, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';

type Application = Tables<'applications'>;
type ApplicationStatus = Enums<'application_status'>;
type Job = Tables<'jobs'>;

interface ApplicationWithJob extends Application {
  job: Job | null;
}

export function useApplications(status?: ApplicationStatus | ApplicationStatus[]) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['applications', user?.id, status],
    queryFn: async () => {
      if (!user) return [];
      
      let query = supabase
        .from('applications')
        .select(`
          *,
          job:jobs(*)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (status) {
        if (Array.isArray(status)) {
          query = query.in('status', status);
        } else {
          query = query.eq('status', status);
        }
      }
      
      const { data, error } = await query;
      
      if (error) throw error;
      return data as ApplicationWithJob[];
    },
    enabled: !!user,
  });
}

export function useQueuedApplications() {
  // Includes both manually queued drafts AND auto-apply items that need user review.
  return useApplications(['queued', 'awaiting_user_review']);
}

export function useAwaitingReviewApplications() {
  return useApplications('awaiting_user_review');
}

export function useSubmittedApplications() {
  return useApplications(['submitted', 'response_received', 'interview', 'rejected']);
}

export function useCreateApplication() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (applicationData: Omit<TablesInsert<'applications'>, 'user_id'>) => {
      if (!user) throw new Error('Not authenticated');
      
      const { data, error } = await supabase
        .from('applications')
        .insert({
          ...applicationData,
          user_id: user.id,
        })
        .select(`
          *,
          job:jobs(*)
        `)
        .single();
      
      if (error) throw error;
      return data as ApplicationWithJob;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications', user?.id] });
    },
  });
}

export function useUpdateApplication() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: TablesUpdate<'applications'> & { id: string }) => {
      if (!user) throw new Error('Not authenticated');
      
      const { data, error } = await supabase
        .from('applications')
        .update(updates)
        .eq('id', id)
        .select(`
          *,
          job:jobs(*)
        `)
        .single();
      
      if (error) throw error;
      return data as ApplicationWithJob;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications', user?.id] });
    },
  });
}

export function useApproveApplication() {
  const updateApplication = useUpdateApplication();

  return useMutation({
    mutationFn: async (id: string) => {
      return updateApplication.mutateAsync({
        id,
        status: 'approved',
      });
    },
  });
}

export function useSubmitApplication() {
  const updateApplication = useUpdateApplication();

  return useMutation({
    mutationFn: async (id: string) => {
      return updateApplication.mutateAsync({
        id,
        status: 'submitted',
        submitted_at: new Date().toISOString(),
      });
    },
  });
}

export function useWithdrawApplication() {
  const updateApplication = useUpdateApplication();

  return useMutation({
    mutationFn: async (id: string) => {
      return updateApplication.mutateAsync({
        id,
        status: 'withdrawn',
      });
    },
  });
}
