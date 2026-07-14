import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const PARSE_SYSTEM = `You are an expert resume parser. Extract structured data from the resume.

Rules:
- Read the ENTIRE document carefully (work experience, projects, education, summary).
- Infer skills/tools even when not in a "Skills" section. E.g. a "Web Developer" who mentions React projects has skills: ["JavaScript","React","HTML","CSS"].
- Distinguish HARD skills (technologies, frameworks, languages, methodologies) from SOFT skills.
- Tools = software/platforms (Figma, Jira, Photoshop, AWS Console, Postman, VS Code, Git, etc.).
- Compute years_of_experience from work_history dates (sum of unique years; round to integer).
- Return ONLY valid JSON, no commentary, no code fences.

Schema:
{
  "full_name": string|null,
  "headline": string|null,           // e.g. "Senior Web Developer"
  "summary": string|null,
  "skills": string[],                // hard skills + relevant soft skills
  "tools": string[],
  "primary_role": string|null,       // most recent job title or self-described role
  "years_of_experience": number|null,
  "work_history": [{"company":string,"title":string,"start":string,"end":string,"highlights":string[]}],
  "education": [{"institution":string,"degree":string,"field":string,"year":string}],
  "certifications": string[]
}`;

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const startTime = Date.now();
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return json({ error: 'Unauthorized' }, 401);
    }

    const { resume_id } = await req.json();
    if (!resume_id) return json({ error: 'resume_id required' }, 400);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');

    const jwt = authHeader.replace('Bearer ', '');
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { 'apikey': anonKey, 'Authorization': `Bearer ${jwt}` },
    });
    if (!userRes.ok) return json({ error: 'Invalid token' }, 401);
    const userData = await userRes.json();
    const callerUserId = userData?.id;
    if (!callerUserId) return json({ error: 'Invalid user' }, 401);

    const resumeRes = await fetch(`${supabaseUrl}/rest/v1/resumes?id=eq.${resume_id}&select=*`, {
      headers: { 'apikey': serviceKey, 'Authorization': `Bearer ${serviceKey}` },
    });
    const resumes = await resumeRes.json();
    if (!resumes?.length) return json({ error: 'Resume not found' }, 404);
    const resume = resumes[0];
    if (resume.user_id !== callerUserId) return json({ error: 'Forbidden' }, 403);

    // Resolve storage path
    let storagePath = resume.file_url || '';
    if (storagePath.includes('/storage/v1/object/')) {
      const m = storagePath.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/resumes\/(.+)/);
      if (m) storagePath = m[1];
    }

    const fileRes = await fetch(`${supabaseUrl}/storage/v1/object/resumes/${storagePath}`, {
      headers: { 'apikey': serviceKey, 'Authorization': `Bearer ${serviceKey}` },
    });
    if (!fileRes.ok) {
      const t = await fileRes.text();
      throw new Error(`Storage download failed ${fileRes.status}: ${t.slice(0, 200)}`);
    }

    const contentType = (fileRes.headers.get('content-type') || '').toLowerCase();
    const isPdf = contentType.includes('pdf') || storagePath.toLowerCase().endsWith('.pdf');
    const isDocx = storagePath.toLowerCase().endsWith('.docx');
    const buffer = await fileRes.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    // Always extract a fallback raw text snapshot
    let rawText = '';
    try {
      const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
      const tm = decoded.match(/\(([^)]{2,})\)/g);
      if (tm) rawText = tm.map((m) => m.slice(1, -1)).join(' ');
      if (!rawText || rawText.length < 80) {
        rawText = decoded.replace(/[^\x20-\x7E\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim();
      }
    } catch { /* ignore */ }

    if (!lovableApiKey) {
      const skills = extractKeywords(rawText);
      await updateResume(supabaseUrl, serviceKey, resume_id, {
        raw_text: rawText.substring(0, 50000),
        skills, tools: [],
        parsed_data: { source: 'basic_extraction' },
      });
      await logAI(supabaseUrl, serviceKey, resume.user_id, 'parse-resume', 'basic', 0, 0, Date.now() - startTime, 'success');
      return json({ success: true, method: 'basic', skills_found: skills.length });
    }

    // Build multimodal request: send file directly to Gemini for PDFs/DOCX, else text.
    let userContent: any;
    if (isPdf || isDocx) {
      const b64 = base64Encode(bytes);
      const mime = isPdf ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      userContent = [
        { type: 'text', text: 'Parse this resume. Return JSON only.' },
        { type: 'file', file: { filename: resume.file_name || 'resume', file_data: `data:${mime};base64,${b64}` } },
      ];
    } else {
      userContent = `Parse this resume:\n\n${rawText.substring(0, 25000)}`;
    }

    const aiRes = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${lovableApiKey}` },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: PARSE_SYSTEM },
          { role: 'user', content: userContent },
        ],
        temperature: 0.1,
      }),
    });

    if (!aiRes.ok) {
      const errText = await aiRes.text();
      await logAI(supabaseUrl, serviceKey, resume.user_id, 'parse-resume', 'google/gemini-2.5-flash', 0, 0, Date.now() - startTime, 'error', errText.slice(0, 500));
      // Fallback to keyword extraction so the user still gets *something*
      const skills = extractKeywords(rawText);
      await updateResume(supabaseUrl, serviceKey, resume_id, {
        raw_text: rawText.substring(0, 50000),
        skills, tools: [],
        parsed_data: { source: 'fallback_after_ai_error', ai_error: errText.slice(0, 300) },
      });
      return json({ success: true, method: 'fallback', skills_found: skills.length, ai_status: aiRes.status });
    }

    const aiData = await aiRes.json();
    const tokensIn = aiData.usage?.prompt_tokens || 0;
    const tokensOut = aiData.usage?.completion_tokens || 0;
    const content = aiData.choices?.[0]?.message?.content || '';
    const parsed = safeJson(content) || {};

    const skills: string[] = uniqLower(parsed.skills || []);
    const tools: string[] = uniqLower(parsed.tools || []);
    // Merge with keyword fallback so we never miss obvious tech
    const merged = uniqLower([...skills, ...extractKeywords(rawText + ' ' + (parsed.summary || ''))]);

    await updateResume(supabaseUrl, serviceKey, resume_id, {
      raw_text: rawText.substring(0, 50000),
      skills: merged,
      tools,
      work_history: parsed.work_history || [],
      education: parsed.education || [],
      parsed_data: {
        source: 'ai_parsed',
        full_name: parsed.full_name || null,
        headline: parsed.headline || parsed.primary_role || null,
        summary: parsed.summary || null,
        years_of_experience: parsed.years_of_experience ?? null,
        primary_role: parsed.primary_role || null,
        certifications: parsed.certifications || [],
      },
    });

    // Best-effort: backfill profile fields if user hasn't set them
    try {
      await fetch(`${supabaseUrl}/rest/v1/profiles?user_id=eq.${resume.user_id}`, {
        method: 'PATCH',
        headers: {
          'apikey': serviceKey, 'Authorization': `Bearer ${serviceKey}`,
          'Content-Type': 'application/json', 'Prefer': 'return=minimal',
        },
        body: JSON.stringify({
          headline: parsed.headline || parsed.primary_role || undefined,
          years_of_experience: parsed.years_of_experience ?? undefined,
          full_name: parsed.full_name || undefined,
        }),
      });
    } catch { /* best effort */ }

    await logAI(supabaseUrl, serviceKey, resume.user_id, 'parse-resume', 'google/gemini-2.5-flash', tokensIn, tokensOut, Date.now() - startTime, 'success');

    return json({
      success: true, method: 'ai',
      skills_found: merged.length,
      jobs_found: (parsed.work_history || []).length,
      headline: parsed.headline || parsed.primary_role || null,
    });
  } catch (error) {
    console.error('Parse error:', error);
    return json({ error: error instanceof Error ? error.message : 'Unknown error' }, 500);
  }
});

function json(body: any, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

function safeJson(content: string): any | null {
  if (!content) return null;
  let s = content.trim();
  if (s.includes('```json')) s = s.split('```json')[1].split('```')[0];
  else if (s.includes('```')) s = s.split('```')[1].split('```')[0];
  const m = s.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

function uniqLower(arr: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of arr) {
    if (!v || typeof v !== 'string') continue;
    const k = v.trim();
    if (!k) continue;
    const lk = k.toLowerCase();
    if (seen.has(lk)) continue;
    seen.add(lk);
    out.push(k);
  }
  return out;
}

function base64Encode(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk) as unknown as number[]);
  }
  return btoa(bin);
}

function sanitizeForPg(v: any): any {
  if (typeof v === 'string') {
    // Postgres TEXT cannot contain NUL (\u0000); also strip other lone control chars except \n\r\t.
    return v.replace(/\u0000/g, '').replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  }
  if (Array.isArray(v)) return v.map(sanitizeForPg);
  if (v && typeof v === 'object') {
    const out: any = {};
    for (const [k, val] of Object.entries(v)) out[k] = sanitizeForPg(val);
    return out;
  }
  return v;
}

async function updateResume(supabaseUrl: string, serviceKey: string, resumeId: string, data: any) {
  const clean = sanitizeForPg(data);
  const res = await fetch(`${supabaseUrl}/rest/v1/resumes?id=eq.${resumeId}`, {
    method: 'PATCH',
    headers: {
      'apikey': serviceKey, 'Authorization': `Bearer ${serviceKey}`,
      'Content-Type': 'application/json', 'Prefer': 'return=minimal',
    },
    body: JSON.stringify(clean),
  });
  if (!res.ok) {
    const t = await res.text();
    console.error('updateResume failed:', res.status, t.slice(0, 300));
  }
}

async function logAI(supabaseUrl: string, serviceKey: string, userId: string, fnName: string, model: string, tokensIn: number, tokensOut: number, durationMs: number, status: string, error?: string) {
  try {
    await fetch(`${supabaseUrl}/rest/v1/ai_logs`, {
      method: 'POST',
      headers: { 'apikey': serviceKey, 'Authorization': `Bearer ${serviceKey}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
      body: JSON.stringify({ user_id: userId, function_name: fnName, model, tokens_in: tokensIn, tokens_out: tokensOut, duration_ms: durationMs, status, error: error || null }),
    });
  } catch (e) { console.error('Failed to log AI call:', e); }
}

function extractKeywords(text: string): string[] {
  const kw = [
    'JavaScript','TypeScript','Python','Java','C++','C#','Ruby','Go','Rust','Swift','PHP','Kotlin',
    'React','Next.js','Angular','Vue','Svelte','Node.js','Express','Django','Flask','Spring','Laravel','Rails',
    'AWS','Azure','GCP','Docker','Kubernetes','Terraform','CI/CD','Jenkins','GitHub Actions',
    'SQL','PostgreSQL','MySQL','MongoDB','Redis','Elasticsearch','Supabase','Firebase',
    'Git','Linux','Agile','Scrum','Jira','Figma','Photoshop','Illustrator','Canva',
    'Machine Learning','Deep Learning','NLP','Data Science','Analytics','TensorFlow','PyTorch',
    'HTML','CSS','SASS','Tailwind','Bootstrap','GraphQL','REST API','WebSockets',
    'SEO','Content Marketing','Social Media','Copywriting','Project Management','Leadership',
    'Communication','Problem Solving','Stakeholder Management',
  ];
  const lower = text.toLowerCase();
  return kw.filter((s) => lower.includes(s.toLowerCase()));
}
