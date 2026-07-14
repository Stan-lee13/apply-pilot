import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const startTime = Date.now();

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "Missing authorization" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const jwt = authHeader.replace("Bearer ", "");
    const { data: { user } } = await createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!).auth.getUser(jwt);
    if (!user) return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    // Fetch user data
    const [resumeRes, matchesRes, profileRes] = await Promise.all([
      supabase.from("resumes").select("*").eq("user_id", user.id).eq("is_primary", true).single(),
      supabase.from("job_matches").select("*, job:jobs(*)").eq("user_id", user.id).eq("is_dismissed", false).order("match_score", { ascending: false }).limit(20),
      supabase.from("profiles").select("*").eq("user_id", user.id).single(),
    ]);

    const resume = resumeRes.data;
    const matches = matchesRes.data || [];
    const profile = profileRes.data;

    if (!resume) return new Response(JSON.stringify({ error: "Resume required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const userSkillsArr = [...(resume.skills || []), ...(resume.tools || [])]
      .map((s: string) => s.toLowerCase().trim())
      .filter(Boolean);
    const userSkills = new Set(userSkillsArr);

    // Generic umbrella terms — exclude from "missing" since they aren't real skills
    const GENERIC_TERMS = new Set([
      "software development", "software engineering", "engineering", "it",
      "information technology", "technology", "computer science", "programming",
      "development", "general", "other",
    ]);

    // Word-boundary fuzzy match: tokenize both sides, require a shared token of length >=3
    const STOP = new Set(["and","or","the","a","of","in","for","with","on","to","at","it","is","be","an"]);
    function tokens(s: string): Set<string> {
      return new Set(
        s.split(/[\s\-/.,()&+]+/)
          .map((w) => w.trim())
          .filter((w) => w.length >= 3 && !STOP.has(w))
      );
    }
    const userTokens = new Set<string>();
    for (const us of userSkillsArr) for (const t of tokens(us)) userTokens.add(t);
    function userHasSkill(demanded: string): boolean {
      if (userSkills.has(demanded)) return true;
      for (const t of tokens(demanded)) if (userTokens.has(t)) return true;
      return false;
    }

    // Aggregate required skills from matched jobs
    const demandedSkills: Record<string, number> = {};
    for (const match of matches) {
      const job = (match as any).job;
      if (!job?.required_skills) continue;
      for (const skill of job.required_skills) {
        const normalized = skill.toLowerCase().trim();
        if (!normalized) continue;
        demandedSkills[normalized] = (demandedSkills[normalized] || 0) + 1;
      }
    }

    // Categorize skills
    const matchedSkills: string[] = [];
    const missingSkills: { skill: string; demand: number; priority: string }[] = [];
    const strongSkills: string[] = [];

    for (const [skill, demand] of Object.entries(demandedSkills)) {
      if (userHasSkill(skill)) {
        matchedSkills.push(skill);
        if (demand >= 3) strongSkills.push(skill);
      } else if (!GENERIC_TERMS.has(skill)) {
        const priority = demand >= 5 ? "critical" : demand >= 3 ? "high" : demand >= 2 ? "medium" : "low";
        missingSkills.push({ skill, demand, priority });
      }
    }

    missingSkills.sort((a, b) => b.demand - a.demand);

    const totalDemanded = Object.keys(demandedSkills).length || 1;
    const coverageScore = Math.round((matchedSkills.length / totalDemanded) * 100);

    // Category breakdown
    const categories: Record<string, { matched: number; total: number; skills: string[] }> = {};
    const techKeywords = ["python","javascript","typescript","react","vue","angular","svelte","node","next","nest","express","sql","postgres","mysql","mongodb","redis","graphql","rest","api","html","css","tailwind","sass"];
    const cloudKeywords = ["aws","azure","gcp","cloud","docker","kubernetes","k8s","terraform","ansible","ci/cd","devops","linux"];
    const dataKeywords = ["data","ml","machine learning","ai","analytics","pandas","numpy","tensorflow","pytorch","etl","spark","hadoop"];
    const webKeywords = ["web","frontend","front-end","backend","back-end","full-stack","fullstack","ui","ux","responsive"];
    const softKeywords = ["communication","leadership","teamwork","problem","analytical","management","collaboration"];
    const designKeywords = ["design","figma","sketch","photoshop","illustrator"];
    const mgmtKeywords = ["agile","scrum","jira","kanban","project management"];

    for (const [skill] of Object.entries(demandedSkills)) {
      let category = "Other";
      if (techKeywords.some(t => skill.includes(t))) category = "Technical";
      else if (cloudKeywords.some(t => skill.includes(t))) category = "Cloud & DevOps";
      else if (dataKeywords.some(t => skill.includes(t))) category = "Data & AI";
      else if (webKeywords.some(t => skill.includes(t))) category = "Web Development";
      else if (designKeywords.some(t => skill.includes(t))) category = "Design";
      else if (mgmtKeywords.some(t => skill.includes(t))) category = "Methodology";
      else if (softKeywords.some(t => skill.includes(t))) category = "Soft Skills";

      if (!categories[category]) categories[category] = { matched: 0, total: 0, skills: [] };
      categories[category].total++;
      categories[category].skills.push(skill);
      if (userHasSkill(skill)) categories[category].matched++;
    }

    // Generate learning suggestions using AI if available
    let learningSuggestions: { skill: string; resource_type: string; suggestion: string }[] = [];
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

    if (lovableApiKey && missingSkills.length > 0) {
      try {
        const topMissing = missingSkills.slice(0, 5).map(s => s.skill);
        const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${lovableApiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "google/gemini-3-flash-preview",
            messages: [{
              role: "user",
              content: `For someone with skills in ${[...userSkills].slice(0, 10).join(", ")}, suggest brief learning paths for these missing skills: ${topMissing.join(", ")}. Return JSON array: [{"skill": "...", "resource_type": "course|tutorial|certification|project", "suggestion": "brief 1-line suggestion"}]`,
            }],
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const content = data.choices?.[0]?.message?.content || "";
          const tokensIn = data.usage?.prompt_tokens || 0;
          const tokensOut = data.usage?.completion_tokens || 0;
          try {
            let jsonStr = content;
            if (content.includes("```json")) jsonStr = content.split("```json")[1].split("```")[0];
            else if (content.includes("```")) jsonStr = content.split("```")[1].split("```")[0];
            learningSuggestions = JSON.parse(jsonStr.trim());
          } catch { /* ignore */ }

          await logAI(supabaseUrl, supabaseServiceKey, user.id, 'skill-gap', 'google/gemini-3-flash-preview', tokensIn, tokensOut, Date.now() - startTime, 'success');
        }
      } catch { /* ignore AI failures */ }
    }

    // Application readiness score
    const hasResume = !!resume;
    const hasProfile = !!(profile?.full_name && profile?.phone);
    const hasSkills = (resume.skills?.length || 0) > 0;
    const readinessFactors = [
      { factor: "Resume uploaded", met: hasResume, weight: 25 },
      { factor: "Profile complete", met: hasProfile, weight: 20 },
      { factor: "Skills parsed", met: hasSkills, weight: 20 },
      { factor: "Skill coverage > 50%", met: coverageScore > 50, weight: 20 },
      { factor: "Job matches found", met: matches.length > 0, weight: 15 },
    ];
    const readinessScore = readinessFactors.reduce((sum, f) => sum + (f.met ? f.weight : 0), 0);

    return new Response(JSON.stringify({
      success: true,
      coverage_score: coverageScore,
      readiness_score: readinessScore,
      readiness_factors: readinessFactors,
      matched_skills: matchedSkills,
      strong_skills: strongSkills,
      missing_skills: missingSkills.slice(0, 15),
      categories: Object.entries(categories).map(([name, data]) => ({
        name,
        score: Math.round((data.matched / data.total) * 100),
        matched: data.matched,
        total: data.total,
      })),
      learning_suggestions: learningSuggestions,
      total_jobs_analyzed: matches.length,
      user_skill_count: userSkills.size,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("skill-gap error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function logAI(supabaseUrl: string, serviceKey: string, userId: string | null, fnName: string, model: string, tokensIn: number, tokensOut: number, durationMs: number, status: string, error?: string) {
  try {
    await fetch(`${supabaseUrl}/rest/v1/ai_logs`, {
      method: 'POST',
      headers: { 'apikey': serviceKey, 'Authorization': `Bearer ${serviceKey}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
      body: JSON.stringify({ user_id: userId, function_name: fnName, model, tokens_in: tokensIn, tokens_out: tokensOut, duration_ms: durationMs, status, error: error || null }),
    });
  } catch (e) { console.error('Failed to log AI call:', e); }
}
