import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { fetchJobs, matchJobsForUser, generateDrafts, submitApplication } from '@/services/jobService';
import { useToast } from '@/hooks/use-toast';

export function useFetchJobs() {
  const { toast } = useToast();

  return useMutation({
    mutationFn: fetchJobs,
    onSuccess: (data) => {
      toast({
        title: 'Jobs Updated',
        description: `Found ${data.total_fetched || 0} jobs. ${data.inserted} new, ${data.updated} updated.`,
      });
    },
    onError: (error: Error) => {
      toast({
        variant: 'destructive',
        title: 'Failed to fetch jobs',
        description: error.message,
      });
    },
  });
}

export function useMatchJobs() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: matchJobsForUser,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['job-matches', user?.id] });
      toast({
        title: 'Job Matching Complete',
        description: `Found ${data.matches_found} matching jobs. Top match score: ${data.top_score}%`,
      });
    },
    onError: (error: Error) => {
      toast({
        variant: 'destructive',
        title: 'Failed to match jobs',
        description: error.message,
      });
    },
  });
}

export function useGenerateDrafts() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (limit?: number) => generateDrafts(limit),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['applications', user?.id] });
      toast({
        title: 'Drafts Generated',
        description: data.message,
      });
    },
    onError: (error: Error) => {
      toast({
        variant: 'destructive',
        title: 'Failed to generate drafts',
        description: error.message,
      });
    },
  });
}

export function useSubmitApplication() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: submitApplication,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['applications', user?.id] });
      
      if (data.apply_url) {
        toast({
          title: 'Application Ready',
          description: 'Opening application page...',
        });
        // Open the apply URL in a new tab
        window.open(data.apply_url, '_blank');
      } else {
        toast({
          title: 'Application Submitted',
          description: data.message,
        });
      }
    },
    onError: (error: Error) => {
      toast({
        variant: 'destructive',
        title: 'Failed to submit application',
        description: error.message,
      });
    },
  });
}
