import { supabase } from '@/integrations/supabase/client';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

interface FetchJobsResponse {
  success: boolean;
  message: string;
  inserted: number;
  updated: number;
  total_fetched?: number;
  error?: string;
}

interface MatchJobsResponse {
  success: boolean;
  matches_found: number;
  top_score: number;
  error?: string;
}

interface GenerateDraftsResponse {
  success: boolean;
  drafts_created: number;
  draft_ids?: string[];
  errors?: string[];
  message: string;
  error?: string;
}

interface SubmitApplicationResponse {
  success: boolean;
  submission_type: 'assisted_apply' | 'manual_tracking';
  apply_url?: string;
  message: string;
  application_id: string;
  job?: {
    id: string;
    title: string;
    company: string;
  };
  cover_letter?: string;
  answers?: Record<string, string>;
  error?: string;
}

async function getAuthHeader(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Not authenticated');
  }
  return {
    'Authorization': `Bearer ${session.access_token}`,
    'Content-Type': 'application/json',
  };
}

export async function fetchJobs(): Promise<FetchJobsResponse> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/fetch-jobs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to fetch jobs');
  }

  return response.json();
}

export async function matchJobsForUser(): Promise<MatchJobsResponse> {
  const headers = await getAuthHeader();
  
  const response = await fetch(`${SUPABASE_URL}/functions/v1/match-jobs`, {
    method: 'POST',
    headers,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to match jobs');
  }

  return response.json();
}

export async function generateDrafts(limit?: number): Promise<GenerateDraftsResponse> {
  const headers = await getAuthHeader();
  
  const response = await fetch(`${SUPABASE_URL}/functions/v1/generate-drafts`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ limit: limit || 5 }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to generate drafts');
  }

  return response.json();
}

export async function submitApplication(applicationId: string): Promise<SubmitApplicationResponse> {
  const headers = await getAuthHeader();
  
  const response = await fetch(`${SUPABASE_URL}/functions/v1/submit-application`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ application_id: applicationId }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to submit application');
  }

  return response.json();
}
