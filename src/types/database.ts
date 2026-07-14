// Custom types for ApplyPilot

export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'temporary' | 'internship';
export type SalaryUnit = 'hourly' | 'monthly' | 'yearly';
export type WorkLocation = 'remote' | 'hybrid' | 'onsite';
export type ApplicationStatus = 'queued' | 'awaiting_user_review' | 'approved' | 'submitted' | 'response_received' | 'interview' | 'rejected' | 'withdrawn';
export type SubscriptionTier = 'free' | 'pro';

export interface Profile {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  address: string | null;
  country: string | null;
  years_of_experience: number | null;
  portfolio_links: string[] | null;
  certifications: string[] | null;
  subscription_tier: SubscriptionTier;
  created_at: string;
  updated_at: string;
  // Public profile
  public_slug?: string | null;
  is_public?: boolean;
  bio?: string | null;
  headline?: string | null;
  // Autonomous apply
  auto_apply_enabled?: boolean;
  auto_apply_min_score?: number;
  auto_apply_strict_filters?: boolean;
  auto_apply_paused_until?: string | null;
  last_auto_run_at?: string | null;
  training_wheels_remaining?: number;
  blacklist_companies?: string[] | null;
  blacklist_keywords?: string[] | null;
  // LinkedIn
  linkedin_connected_at?: string | null;
  linkedin_easy_apply_enabled?: boolean;
}

export interface JobPreferences {
  id: string;
  user_id: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_unit: SalaryUnit | null;
  employment_types: EmploymentType[] | null;
  work_locations: WorkLocation[] | null;
  preferred_locations: string[] | null;
  preferred_industries: string[] | null;
  willing_to_relocate: boolean;
  needs_visa_sponsorship: boolean;
  created_at: string;
  updated_at: string;
}

export interface Resume {
  id: string;
  user_id: string;
  file_name: string;
  file_url: string;
  raw_text: string | null;
  parsed_data: Record<string, unknown>;
  education: Education[];
  work_history: WorkExperience[];
  skills: string[] | null;
  tools: string[] | null;
  is_primary: boolean;
  confidence_score: number | null;
  created_at: string;
  updated_at: string;
}

export interface Education {
  institution: string;
  degree: string;
  field: string;
  start_date: string | null;
  end_date: string | null;
  gpa: string | null;
}

export interface WorkExperience {
  company: string;
  title: string;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
  achievements: string[];
}

export interface Job {
  id: string;
  external_id: string | null;
  title: string;
  company: string;
  description: string | null;
  location: string | null;
  work_location: WorkLocation | null;
  employment_type: EmploymentType | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_unit: SalaryUnit | null;
  required_skills: string[] | null;
  required_experience_years: number | null;
  application_url: string | null;
  source: string | null;
  posted_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface JobMatch {
  id: string;
  user_id: string;
  job_id: string;
  job?: Job;
  match_score: number;
  skill_overlap_score: number | null;
  title_similarity_score: number | null;
  experience_match_score: number | null;
  salary_compatibility_score: number | null;
  location_compatibility_score: number | null;
  is_dismissed: boolean;
  created_at: string;
}

export interface Application {
  id: string;
  user_id: string;
  job_id: string;
  job?: Job;
  resume_id: string | null;
  status: ApplicationStatus;
  cover_letter: string | null;
  tailored_resume_url: string | null;
  answers: Record<string, unknown>;
  warnings: ApplicationWarning[];
  confidence_level: number | null;
  submitted_at: string | null;
  response_received_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApplicationWarning {
  field: string;
  message: string;
  severity: 'low' | 'medium' | 'high';
}
