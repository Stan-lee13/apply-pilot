import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Tables } from '@/integrations/supabase/types';

type Resume = Tables<'resumes'>;

export function useResumes() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['resumes', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('resumes')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as Resume[];
    },
    enabled: !!user,
  });
}

export function usePrimaryResume() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['primary-resume', user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from('resumes')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_primary', true)
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      return data as Resume | null;
    },
    enabled: !!user,
  });
}

export function useUploadResume() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ file, parsedData }: { file: File; parsedData?: Partial<Resume> }) => {
      if (!user) throw new Error('Not authenticated');
      
      // Upload file to storage
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('resumes')
        .upload(filePath, file);
      
      if (uploadError) throw uploadError;

      // Store just the file path (edge function downloads via service role key)
      const fileUrl = filePath;

      // Check if this is the first resume
      const { count } = await supabase
        .from('resumes')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);

      // Create resume record
      const { data, error } = await supabase
        .from('resumes')
        .insert({
          user_id: user.id,
          file_name: file.name,
          file_url: fileUrl,
          is_primary: count === 0,
        })
        .select()
        .single();
      
      if (error) throw error;

      // Trigger AI parsing in background
      supabase.functions.invoke('parse-resume', {
        body: { resume_id: data.id },
      }).catch(console.error);

      return data as Resume;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resumes', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['primary-resume', user?.id] });
    },
  });
}

export function useSetPrimaryResume() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (resumeId: string) => {
      if (!user) throw new Error('Not authenticated');
      
      // Unset all primary
      await supabase
        .from('resumes')
        .update({ is_primary: false })
        .eq('user_id', user.id);
      
      // Set new primary
      const { data, error } = await supabase
        .from('resumes')
        .update({ is_primary: true })
        .eq('id', resumeId)
        .select()
        .single();
      
      if (error) throw error;
      return data as Resume;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resumes', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['primary-resume', user?.id] });
    },
  });
}

export function useReparseResume() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (resumeId: string) => {
      const { data, error } = await supabase.functions.invoke('parse-resume', {
        body: { resume_id: resumeId },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resumes', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['primary-resume', user?.id] });
    },
  });
}

export function useDeleteResume() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (resumeId: string) => {
      if (!user) throw new Error('Not authenticated');
      
      const { error } = await supabase
        .from('resumes')
        .delete()
        .eq('id', resumeId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resumes', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['primary-resume', user?.id] });
    },
  });
}
