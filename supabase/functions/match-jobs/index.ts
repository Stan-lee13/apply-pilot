import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { embedText, buildResumeEmbeddingText } from "../_shared/embed.ts";
import { resolveUserId } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface UserProfile {
  full_name: string | null;
  years_of_experience: number | null;
  certifications: string[] | null;
}

interface JobPreferences {
  salary_min: number | null;
  salary_max: number | null;
  salary_unit: string | null;
  employment_types: string[] | null;
  work_locations: string[] | null;
  preferred_locations: string[] | null;
  preferred_industries: string[] | null;
  willing_to_relocate: boolean;
  needs_visa_sponsorship: boolean;
}

interface Resume {
  skills: string[] | null;
  tools: string[] | null;
  work_history: any[] | null;
}

interface Job {
  id: string;
  title: string;
  company: string;
  location: string | null;
  work_location: string | null;
  employment_type: string | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_unit: string | null;
  description: string | null;
  required_skills: string[] | null;
  required_experience_years: number | null;
}

function calculateSkillOverlap(userSkills: string[], jobSkills: string[]): number {
  if (!jobSkills || jobSkills.length === 0) return 70; // No requirements = neutral score
  if (!userSkills || userSkills.length === 0) return 30;

  const normalizedUserSkills = userSkills.map((s) => s.toLowerCase().trim());
  const normalizedJobSkills = jobSkills.map((s) => s.toLowerCase().trim());

  let matchCount = 0;
  for (const jobSkill of normalizedJobSkills) {
    if (normalizedUserSkills.some((us) => 
      us.includes(jobSkill) || jobSkill.includes(us)
    )) {
      matchCount++;
    }
  }

  return Math.round((matchCount / normalizedJobSkills.length) * 100);
}

function calculateTitleSimilarity(resumeTitles: string[], jobTitle: string): number {
  if (!resumeTitles || resumeTitles.length === 0) return 50;

  const normalizedJobTitle = jobTitle.toLowerCase();
  const jobTitleWords = normalizedJobTitle.split(/\s+/).filter((w) => w.length > 2);

  let bestScore = 0;
  for (const title of resumeTitles) {
    const normalizedTitle = title.toLowerCase();
    let wordMatches = 0;
    for (const word of jobTitleWords) {
      if (normalizedTitle.includes(word)) {
        wordMatches++;
      }
    }
    const score = jobTitleWords.length > 0 
      ? Math.round((wordMatches / jobTitleWords.length) * 100)
      : 50;
    if (score > bestScore) bestScore = score;
  }

  return bestScore;
}

function calculateExperienceMatch(
  userYears: number | null,
  requiredYears: number | null
): number {
  if (requiredYears === null || requiredYears === 0) return 80;
  if (userYears === null) return 50;

  if (userYears >= requiredYears) {
    return 100;
  } else if (userYears >= requiredYears * 0.7) {
    return 70;
  } else if (userYears >= requiredYears * 0.5) {
    return 50;
  }
  return 30;
}

function calculateSalaryCompatibility(
  userMin: number | null,
  userMax: number | null,
  jobMin: number | null,
  jobMax: number | null
): number {
  // If no salary info available, neutral score
  if ((jobMin === null && jobMax === null) || (userMin === null && userMax === null)) {
    return 70;
  }

  const userMinSalary = userMin || 0;
  const userMaxSalary = userMax || Infinity;
  const jobMinSalary = jobMin || 0;
  const jobMaxSalary = jobMax || Infinity;

  // Check if ranges overlap
  if (jobMaxSalary >= userMinSalary && jobMinSalary <= userMaxSalary) {
    // Calculate overlap quality
    const overlapStart = Math.max(userMinSalary, jobMinSalary);
    const overlapEnd = Math.min(userMaxSalary, jobMaxSalary);
    const overlapSize = overlapEnd - overlapStart;
    const userRange = userMaxSalary - userMinSalary || 1;
    
    return Math.min(100, Math.round(50 + (overlapSize / userRange) * 50));
  }

  // No overlap - calculate how far apart
  if (jobMaxSalary < userMinSalary) {
    const gap = (userMinSalary - jobMaxSalary) / userMinSalary;
    return Math.max(0, Math.round(50 - gap * 100));
  }

  return 40; // Job pays more than expected - still relevant
}

function inferRemoteFromText(title: string | null, location: string | null, description: string | null): string | null {
  const blob = `${title || ""} ${location || ""} ${description || ""}`.toLowerCase();
  if (/\b(remote|work\s*from\s*home|wfh|distributed|anywhere)\b/.test(blob)) return "remote";
  if (/\bhybrid\b/.test(blob)) return "hybrid";
  if (/\b(on[- ]?site|in[- ]?office|in[- ]?person)\b/.test(blob)) return "onsite";
  return null;
}

function calculateLocationCompatibility(
  preferredLocations: string[] | null,
  workLocations: string[] | null,
  willingToRelocate: boolean,
  jobLocation: string | null,
  jobWorkLocation: string | null
): number {
  // Check work location type match
  if (workLocations && workLocations.length > 0 && jobWorkLocation) {
    if (!workLocations.includes(jobWorkLocation)) {
      return 20; // Work location type doesn't match preference
    }
  }

  // If remote, location doesn't matter much
  if (jobWorkLocation === "remote") {
    return 100;
  }

  // Check specific location preference
  if (preferredLocations && preferredLocations.length > 0 && jobLocation) {
    const normalizedJobLocation = jobLocation.toLowerCase();
    for (const preferred of preferredLocations) {
      if (normalizedJobLocation.includes(preferred.toLowerCase())) {
        return 100;
      }
    }
    // Location not in preferred list
    return willingToRelocate ? 60 : 30;
  }

  return 70; // No specific preference
}


function calculateOverallScore(scores: {
  skillOverlap: number;
  titleSimilarity: number;
  experienceMatch: number;
  salaryCompatibility: number;
  locationCompatibility: number;
}): number {
  const weights = {
    skillOverlap: 0.40,
    titleSimilarity: 0.35,
    experienceMatch: 0.10,
    salaryCompatibility: 0.08,
    locationCompatibility: 0.07,
  };

  let score = Math.round(
    scores.skillOverlap * weights.skillOverlap +
    scores.titleSimilarity * weights.titleSimilarity +
    scores.experienceMatch * weights.experienceMatch +
    scores.salaryCompatibility * weights.salaryCompatibility +
    scores.locationCompatibility * weights.locationCompatibility
  );

  // Hard penalty: if BOTH title and skills are bad, the role is not relevant.
  if (scores.titleSimilarity < 25 && scores.skillOverlap < 25) {
    score = Math.round(score * 0.4);
  }
  return score;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const userId = await resolveUserId(req);
    if (!userId) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log(`Matching jobs for user: ${userId}`);

    // Fetch user profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .single();

    // Fetch job preferences
    const { data: preferences } = await supabase
      .from("job_preferences")
      .select("*")
      .eq("user_id", userId)
      .single();

    // Fetch primary resume
    const { data: resume } = await supabase
      .from("resumes")
      .select("*")
      .eq("user_id", userId)
      .eq("is_primary", true)
      .single();

    // Extract user skills from resume
    const userSkills = [
      ...(resume?.skills || []),
      ...(resume?.tools || []),
    ];

    // Extract job titles from work history + parsed headline/primary_role
    const resumeTitles = [
      ...(resume?.work_history?.map((w: any) => w.title).filter(Boolean) || []),
      (resume as any)?.parsed_data?.headline,
      (resume as any)?.parsed_data?.primary_role,
      (profile as any)?.headline,
    ].filter(Boolean) as string[];

    // Fetch all active jobs
    const { data: jobs, error: jobsError } = await supabase
      .from("jobs")
      .select("*")
      .order("posted_at", { ascending: false })
      .limit(200);

    if (jobsError) {
      throw new Error(`Failed to fetch jobs: ${jobsError.message}`);
    }

    console.log(`Processing ${jobs?.length || 0} jobs for matching`);

    // ── HARD FILTERS (drop jobs that violate explicit user preferences) ──
    const strict = (profile as any)?.auto_apply_strict_filters !== false; // default true
    const allowedWorkLocs = preferences?.work_locations || null;
    const allowedEmpTypes = preferences?.employment_types || null;
    const blacklistCompanies = ((profile as any)?.blacklist_companies || []).map((c: string) => c.toLowerCase());
    const blacklistKeywords = ((profile as any)?.blacklist_keywords || []).map((k: string) => k.toLowerCase());

    const filteredJobs = (jobs || []).filter((j: Job) => {
      // Company blacklist (always enforced)
      if (blacklistCompanies.length && blacklistCompanies.includes((j.company || "").toLowerCase())) return false;
      // Keyword blacklist on title
      if (blacklistKeywords.length) {
        const t = (j.title || "").toLowerCase();
        if (blacklistKeywords.some((k: string) => k && t.includes(k))) return false;
      }
      if (!strict) return true;
      // Work location hard filter — infer from text when null
      if (allowedWorkLocs && allowedWorkLocs.length > 0) {
        const effective = j.work_location || inferRemoteFromText(j.title, j.location, j.description);
        // If we still can't determine, drop it when user is strict-remote-only (single preference)
        if (!effective) {
          if (allowedWorkLocs.length === 1 && allowedWorkLocs[0] === "remote") return false;
        } else if (!allowedWorkLocs.includes(effective)) {
          return false;
        }
      }
      // Employment type hard filter
      if (allowedEmpTypes && allowedEmpTypes.length > 0 && j.employment_type && !allowedEmpTypes.includes(j.employment_type)) return false;
      return true;
    });
    console.log(`After hard filters: ${filteredJobs.length} jobs (strict=${strict})`);


    // --- SEMANTIC LAYER ---
    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    let semanticById: Record<string, number> = {};
    if (apiKey && resume) {
      const resumeText = buildResumeEmbeddingText(resume, profile);
      const userEmbedding = await embedText(resumeText, apiKey);
      if (userEmbedding) {
        // Persist resume embedding for reuse
        await supabase.from("resumes").update({
          embedding: userEmbedding as any,
          embedded_at: new Date().toISOString(),
        }).eq("id", resume.id);

        // Pull semantic similarities via SQL function
        const { data: sem } = await supabase.rpc("match_jobs_semantic", {
          _user_embedding: userEmbedding as any,
          _limit: 200,
        });
        for (const row of sem || []) {
          semanticById[row.job_id] = row.similarity_score;
        }
      }
    }

    // Calculate match scores for each job
    const matchedJobs = filteredJobs.map((job: Job) => {
      const skillOverlap = calculateSkillOverlap(userSkills, job.required_skills || []);
      const titleSimilarity = calculateTitleSimilarity(resumeTitles, job.title);
      const experienceMatch = calculateExperienceMatch(
        profile?.years_of_experience,
        job.required_experience_years
      );
      const salaryCompatibility = calculateSalaryCompatibility(
        preferences?.salary_min,
        preferences?.salary_max,
        job.salary_min,
        job.salary_max
      );
      const locationCompatibility = calculateLocationCompatibility(
        preferences?.preferred_locations,
        preferences?.work_locations,
        preferences?.willing_to_relocate || false,
        job.location,
        job.work_location
      );

      const keywordScore = calculateOverallScore({
        skillOverlap,
        titleSimilarity,
        experienceMatch,
        salaryCompatibility,
        locationCompatibility,
      });

      const semanticScore = semanticById[job.id];
      // Hybrid: 60% semantic + 40% keyword when semantic available, else 100% keyword
      const matchScore = semanticScore !== undefined
        ? Math.round(semanticScore * 0.6 + keywordScore * 0.4)
        : keywordScore;

      return {
        job_id: job.id,
        user_id: userId,
        match_score: matchScore,
        skill_overlap_score: skillOverlap,
        title_similarity_score: titleSimilarity,
        experience_match_score: experienceMatch,
        salary_compatibility_score: salaryCompatibility,
        location_compatibility_score: locationCompatibility,
      };
    });

    // Sort by match score
    matchedJobs.sort((a, b) => b.match_score - a.match_score);

    const topMatches = matchedJobs.filter((m) => m.match_score >= 50).slice(0, 50);

    console.log(`Found ${topMatches.length} matches with score >= 40 (semantic used: ${Object.keys(semanticById).length > 0})`);

    // Clear existing matches and insert new ones
    await supabase
      .from("job_matches")
      .delete()
      .eq("user_id", userId);

    if (topMatches.length > 0) {
      const { error: insertError } = await supabase
        .from("job_matches")
        .insert(topMatches);

      if (insertError) {
        console.error("Error inserting matches:", insertError);
        throw new Error(`Failed to store matches: ${insertError.message}`);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        matches_found: topMatches.length,
        top_score: topMatches[0]?.match_score || 0,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in match-jobs function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
