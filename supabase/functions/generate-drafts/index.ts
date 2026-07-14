import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { resolveUserId } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface GenerationResult {
  cover_letter: string;
  tailored_answers: Record<string, string>;
}

async function generateApplicationContent(
  profileData: any,
  resumeData: any,
  jobData: any,
  apiKey: string
): Promise<GenerationResult> {
  const systemPrompt = `You are an expert career coach and application writer. Your job is to create compelling, personalized job application materials that highlight the candidate's relevant experience and skills.

IMPORTANT: All generated content is a DRAFT for human review. Mark it clearly as AI-generated.

Guidelines:
- Be professional but personable
- Highlight specific, relevant experience from the resume
- Address the job requirements directly
- Keep cover letters to 3-4 paragraphs
- Be honest - don't fabricate experience
- Use action verbs and quantified achievements where possible`;

  const userPrompt = `Create application materials for this job:

JOB DETAILS:
Title: ${jobData.title}
Company: ${jobData.company}
Location: ${jobData.location || "Not specified"}
Description: ${jobData.description || "Not provided"}
Required Skills: ${jobData.required_skills?.join(", ") || "Not specified"}

CANDIDATE PROFILE:
Name: ${profileData.full_name || "Candidate"}
Years of Experience: ${profileData.years_of_experience || "Not specified"}
Certifications: ${profileData.certifications?.join(", ") || "None listed"}

RESUME HIGHLIGHTS:
Skills: ${resumeData.skills?.join(", ") || "Not parsed"}
Tools: ${resumeData.tools?.join(", ") || "Not parsed"}
Recent Experience: ${JSON.stringify(resumeData.work_history?.slice(0, 2) || [])}

Please generate:
1. A tailored cover letter (mark as "AI-GENERATED DRAFT - Please review and personalize")
2. Answers to common application questions:
   - "Why are you interested in this role?"
   - "What relevant experience do you have?"
   - "Why do you want to work at this company?"

Respond in JSON format:
{
  "cover_letter": "...",
  "tailored_answers": {
    "why_interested": "...",
    "relevant_experience": "...",
    "why_company": "..."
  }
}`;

  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error("Rate limit exceeded. Please try again later.");
    }
    if (response.status === 402) {
      throw new Error("AI credits exhausted. Please add credits to continue.");
    }
    const errorText = await response.text();
    console.error("AI gateway error:", response.status, errorText);
    throw new Error(`AI generation failed: ${response.status}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("No content received from AI");
  }

  // Parse JSON from response
  try {
    // Handle markdown code blocks
    let jsonContent = content;
    if (content.includes("```json")) {
      jsonContent = content.split("```json")[1].split("```")[0];
    } else if (content.includes("```")) {
      jsonContent = content.split("```")[1].split("```")[0];
    }
    
    return JSON.parse(jsonContent.trim());
  } catch (e) {
    console.error("Failed to parse AI response:", content);
    // Return a fallback structure
    return {
      cover_letter: `[AI-GENERATED DRAFT - Please review and personalize]\n\n${content}`,
      tailored_answers: {
        why_interested: "Please review the generated content above.",
        relevant_experience: "Please review the generated content above.",
        why_company: "Please review the generated content above.",
      },
    };
  }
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

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) {
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);


    // Quota check (server-side enforcement)
    const { data: quotaOk } = await supabase.rpc("check_quota", { _user_id: userId, _kind: "ai" });
    if (quotaOk === false) {
      return new Response(
        JSON.stringify({ error: "Daily AI quota reached. Upgrade to Pro for more capacity." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse request body for optional limit + targeted job_id
    let limit = 5;
    let targetJobId: string | null = null;
    try {
      const body = await req.json();
      if (body.limit && typeof body.limit === "number") {
        limit = Math.min(body.limit, 10);
      }
      if (body.job_id && typeof body.job_id === "string") {
        targetJobId = body.job_id;
      }
    } catch { /* no body */ }

    console.log(`Generating drafts for user: ${userId}, limit: ${limit}, job_id: ${targetJobId}`);

    // Fetch user profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (profileError || !profile) {
      return new Response(
        JSON.stringify({ error: "Profile not found. Please complete your profile first." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch primary resume
    const { data: resume, error: resumeError } = await supabase
      .from("resumes")
      .select("*")
      .eq("user_id", userId)
      .eq("is_primary", true)
      .single();

    if (resumeError || !resume) {
      return new Response(
        JSON.stringify({ error: "No primary resume found. Please upload and set a primary resume." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch matches: either a single targeted job, or the top N
    let matchQuery = supabase
      .from("job_matches")
      .select(`*, job:jobs(*)`)
      .eq("user_id", userId)
      .eq("is_dismissed", false);
    if (targetJobId) {
      matchQuery = matchQuery.eq("job_id", targetJobId).limit(1);
    } else {
      matchQuery = matchQuery.order("match_score", { ascending: false }).limit(limit);
    }
    const { data: matches, error: matchError } = await matchQuery;

    if (matchError) {
      throw new Error(`Failed to fetch matches: ${matchError.message}`);
    }

    if (!matches || matches.length === 0) {
      return new Response(
        JSON.stringify({ 
          error: "No job matches found. Please run job matching first.",
          drafts_created: 0 
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check which jobs already have applications
    const jobIds = matches.map((m: any) => m.job_id);
    const { data: existingApps } = await supabase
      .from("applications")
      .select("job_id")
      .eq("user_id", userId)
      .in("job_id", jobIds);

    const existingJobIds = new Set(existingApps?.map((a: any) => a.job_id) || []);
    
    // Filter to only new jobs
    const newMatches = matches.filter((m: any) => !existingJobIds.has(m.job_id));

    if (newMatches.length === 0) {
      return new Response(
        JSON.stringify({ 
          message: "All top matches already have applications",
          drafts_created: 0 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Generating drafts for ${newMatches.length} jobs`);

    const draftsCreated: string[] = [];
    const errors: string[] = [];

    for (const match of newMatches) {
      const job = match.job;
      if (!job) continue;

      try {
        console.log(`Generating draft for job: ${job.title} at ${job.company}`);
        
        const generated = await generateApplicationContent(
          profile,
          resume,
          job,
          lovableApiKey
        );

        // Create application draft
        const { data: application, error: appError } = await supabase
          .from("applications")
          .insert({
            user_id: userId,
            job_id: job.id,
            resume_id: resume.id,
            status: "queued",
            cover_letter: generated.cover_letter,
            answers: generated.tailored_answers,
            confidence_level: match.match_score,
            warnings: [],
            notes: "AI-generated draft - Please review before submission",
          })
          .select()
          .single();

        if (appError) {
          console.error(`Failed to create draft for ${job.id}:`, appError);
          errors.push(`${job.company}: ${appError.message}`);
        } else {
          draftsCreated.push(application.id);
          console.log(`Created draft: ${application.id}`);
        }

        // Small delay to avoid rate limiting
        await new Promise((resolve) => setTimeout(resolve, 500));
      } catch (error) {
        console.error(`Error generating draft for ${job.id}:`, error);
        errors.push(`${job.company}: ${error instanceof Error ? error.message : "Unknown error"}`);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        drafts_created: draftsCreated.length,
        draft_ids: draftsCreated,
        errors: errors.length > 0 ? errors : undefined,
        message: `Created ${draftsCreated.length} application drafts for review`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-drafts function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
