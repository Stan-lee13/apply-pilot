import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export interface InterviewQuestion {
  id: number;
  question: string;
  type: 'behavioral' | 'technical' | 'role_specific' | 'situational';
  difficulty: 'easy' | 'medium' | 'hard';
  interviewer_perspective?: string;
  tips: string;
  ideal_answer_points: string[];
}

export interface InterviewPrepResult {
  success: boolean;
  job: { id: string; title: string; company: string };
  mode: string;
  questions: InterviewQuestion[];
  company_research: {
    key_facts: string[];
    talking_points: string[];
    questions_to_ask: string[];
  };
}

export interface AnswerEvaluation {
  question_id: number;
  score: number;
  clarity: number;
  impact: number;
  star_usage: number;
  specificity: number;
  feedback: string;
  improved_answer: string;
}

export interface EvaluationResult {
  success: boolean;
  evaluations: AnswerEvaluation[];
  overall_score: number;
  overall_feedback: string;
  strengths: string[];
  areas_to_improve: string[];
}

async function getAuthHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Not authenticated');
  return { 'Authorization': `Bearer ${session.access_token}`, 'Content-Type': 'application/json' };
}

export function useGenerateInterviewQuestions() {
  return useMutation({
    mutationFn: async ({ job_id, mode }: { job_id: string; mode?: string }): Promise<InterviewPrepResult> => {
      const headers = await getAuthHeaders();
      const response = await fetch(`${SUPABASE_URL}/functions/v1/interview-prep`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'generate', job_id, mode: mode || 'practice' }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to generate questions');
      return data;
    },
  });
}

export function useEvaluateAnswers() {
  return useMutation({
    mutationFn: async (answers: { question: string; answer: string }[]): Promise<EvaluationResult> => {
      const headers = await getAuthHeaders();
      const response = await fetch(`${SUPABASE_URL}/functions/v1/interview-prep`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'evaluate', answers }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to evaluate answers');
      return data;
    },
  });
}
