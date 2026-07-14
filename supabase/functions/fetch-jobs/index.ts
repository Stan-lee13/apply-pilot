import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Toggle: set to false to force mock fallback
const USE_REAL_APIS = true;

// ── Standard job schema ──────────────────────────────────────────────
interface NormalizedJob {
  external_id: string;
  title: string;
  company: string;
  location: string | null;
  work_location: "remote" | "hybrid" | "onsite" | null;
  employment_type: "full_time" | "part_time" | "contract" | "temporary" | "internship" | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_unit: "yearly" | null;
  description: string | null;
  required_skills: string[] | null;
  application_url: string | null;
  source: string;
  posted_at: string | null;
}

// ── Provider interface (pluggable adapter) ───────────────────────────
interface JobProvider {
  name: string;
  fetch(keywords?: string[]): Promise<NormalizedJob[]>;
}

// ── Provider 1: Remotive ─────────────────────────────────────────────
function createRemotiveProvider(): JobProvider {
  return {
    name: "remotive",
    async fetch(keywords?: string[]): Promise<NormalizedJob[]> {
      const params = new URLSearchParams({ limit: "50" });
      if (keywords && keywords.length > 0) {
        params.set("search", keywords.slice(0, 3).join(" "));
      }
      const url = `https://remotive.com/api/remote-jobs?${params}`;
      console.log(`[Remotive] Fetching: ${url}`);

      const res = await fetch(url, {
        headers: { "User-Agent": "ApplyPilot/1.0", Accept: "application/json" },
      });
      if (!res.ok) throw new Error(`Remotive ${res.status}`);

      const data = await res.json();
      const jobs: any[] = data.jobs || [];
      console.log(`[Remotive] Got ${jobs.length} jobs`);

      return jobs.map((j: any) => {
        let empType: NormalizedJob["employment_type"] = "full_time";
        const jt = (j.job_type || "").toLowerCase();
        if (jt.includes("contract")) empType = "contract";
        else if (jt.includes("part")) empType = "part_time";
        else if (jt.includes("intern")) empType = "internship";

        // Extract salary from salary field if present
        let salaryMin: number | null = null;
        let salaryMax: number | null = null;
        if (j.salary && typeof j.salary === "string") {
          const nums = j.salary.match(/[\d,]+/g);
          if (nums && nums.length >= 1) {
            salaryMin = parseInt(nums[0].replace(/,/g, ""), 10) || null;
            if (nums.length >= 2) salaryMax = parseInt(nums[1].replace(/,/g, ""), 10) || null;
          }
        }

        return {
          external_id: `remotive_${j.id}`,
          title: j.title || "Untitled",
          company: j.company_name || "Unknown",
          location: j.candidate_required_location || "Remote",
          work_location: "remote" as const,
          employment_type: empType,
          salary_min: salaryMin,
          salary_max: salaryMax,
          salary_unit: salaryMin || salaryMax ? ("yearly" as const) : null,
          description: (j.description || "").replace(/<[^>]*>/g, "").slice(0, 5000),
          required_skills: j.tags || null,
          application_url: j.url || null,
          source: "remotive",
          posted_at: j.publication_date ? new Date(j.publication_date).toISOString() : null,
        } satisfies NormalizedJob;
      });
    },
  };
}
// ── Provider 2: Jobicy ───────────────────────────────────────────────
function createJobicyProvider(): JobProvider {
  return {
    name: "jobicy",
    async fetch(): Promise<NormalizedJob[]> {
      console.log("[Jobicy] Fetching...");
      const res = await fetch("https://jobicy.com/api/v2/remote-jobs?count=50", {
        headers: { "User-Agent": "ApplyPilot/1.0", Accept: "application/json" },
      });
      if (!res.ok) throw new Error(`Jobicy ${res.status}`);

      const data = await res.json();
      const jobs: any[] = data.jobs || [];
      console.log(`[Jobicy] Got ${jobs.length} jobs`);

      return jobs.map((j: any) => ({
        external_id: `jobicy_${j.id || j.url}`,
        title: j.jobTitle || "Untitled",
        company: j.companyName || "Unknown",
        location: j.jobGeo || "Remote",
        work_location: "remote" as const,
        employment_type: (j.jobType || "").includes("part") ? "part_time" as const : "full_time" as const,
        salary_min: null,
        salary_max: null,
        salary_unit: null,
        description: (j.jobExcerpt || "").slice(0, 5000),
        required_skills: null,
        application_url: j.url || null,
        source: "jobicy",
        posted_at: j.pubDate ? new Date(j.pubDate).toISOString() : null,
      }));
    },
  };
}

// ── Provider 3: Scraping Adapter (static pages) ─────────────────────
function createScrapingProvider(name: string, url: string, parser: (html: string) => NormalizedJob[]): JobProvider {
  return {
    name,
    async fetch(): Promise<NormalizedJob[]> {
      try {
        console.log(`[${name}] Scraping: ${url}`);
        const res = await fetch(url, {
          headers: { "User-Agent": "ApplyPilot/1.0", Accept: "text/html" },
        });
        if (!res.ok) throw new Error(`${name} ${res.status}`);
        const html = await res.text();
        const jobs = parser(html);
        console.log(`[${name}] Scraped ${jobs.length} jobs`);
        return jobs;
      } catch (e) {
        console.warn(`[${name}] Scraping failed:`, e);
        return [];
      }
    },
  };
}

// ── Provider 4: Arbeitnow ────────────────────────────────────────────
function createArbeitnowProvider(): JobProvider {
  return {
    name: "arbeitnow",
    async fetch(keywords?: string[]): Promise<NormalizedJob[]> {
      const url = "https://www.arbeitnow.com/api/job-board-api";
      console.log(`[Arbeitnow] Fetching: ${url}`);

      const res = await fetch(url, {
        headers: { "User-Agent": "ApplyPilot/1.0", Accept: "application/json" },
      });
      if (!res.ok) throw new Error(`Arbeitnow ${res.status}`);

      const data = await res.json();
      const jobs: any[] = (data.data || []).slice(0, 50);
      console.log(`[Arbeitnow] Got ${jobs.length} jobs`);

      return jobs.map((j: any) => {
        let workLoc: NormalizedJob["work_location"] = "onsite";
        if (j.remote === true) workLoc = "remote";
        const loc = (j.location || "").toLowerCase();
        if (loc.includes("hybrid")) workLoc = "hybrid";
        else if (loc.includes("remote") || j.remote) workLoc = "remote";

        return {
          external_id: `arbeitnow_${j.slug}`,
          title: j.title || "Untitled",
          company: j.company_name || "Unknown",
          location: j.location || null,
          work_location: workLoc,
          employment_type: "full_time",
          salary_min: null,
          salary_max: null,
          salary_unit: null,
          description: (j.description || "").replace(/<[^>]*>/g, "").slice(0, 5000),
          required_skills: j.tags || null,
          application_url: j.url || null,
          source: "arbeitnow",
          posted_at: j.created_at ? new Date(j.created_at * 1000).toISOString() : null,
        } satisfies NormalizedJob;
      });
    },
  };
}

// ── Provider 3: RemoteOK ─────────────────────────────────────────────
function createRemoteOKProvider(): JobProvider {
  return {
    name: "remoteok",
    async fetch(): Promise<NormalizedJob[]> {
      console.log("[RemoteOK] Fetching...");
      const res = await fetch("https://remoteok.com/api", {
        headers: { "User-Agent": "ApplyPilot/1.0", Accept: "application/json" },
      });
      if (!res.ok) throw new Error(`RemoteOK ${res.status}`);

      const raw = await res.text();
      if (!raw || raw.length < 10) throw new Error("Empty response");
      const data = JSON.parse(raw);
      const jobs = (Array.isArray(data) ? data.slice(1) : []).slice(0, 50);
      console.log(`[RemoteOK] Got ${jobs.length} jobs`);

      return jobs.map((j: any) => ({
        external_id: `remoteok_${j.id || j.slug}`,
        title: j.position || "Untitled",
        company: j.company || "Unknown",
        location: j.location || "Remote",
        work_location: "remote" as const,
        employment_type: "full_time" as const,
        salary_min: j.salary_min || null,
        salary_max: j.salary_max || null,
        salary_unit: j.salary_min || j.salary_max ? ("yearly" as const) : null,
        description: (j.description || "").slice(0, 5000),
        required_skills: j.tags || null,
        application_url: j.url || null,
        source: "remoteok",
        posted_at: j.date ? new Date(j.date).toISOString() : null,
      }));
    },
  };
}

// ── Compute fingerprint for fuzzy dedup ──────────────────────────────
function computeFingerprint(title: string, company: string): string {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").replace(/[^\w\s]/g, "").trim();
  return `${norm(title)}|${norm(company)}`;
}

// ── Provider 5: The Muse ─────────────────────────────────────────────
function createTheMuseProvider(): JobProvider {
  return {
    name: "themuse",
    async fetch(): Promise<NormalizedJob[]> {
      const all: NormalizedJob[] = [];
      // Fetch a couple of pages to get more variety
      for (let page = 1; page <= 2; page++) {
        const url = `https://www.themuse.com/api/public/jobs?page=${page}&descending=true`;
        try {
          const res = await fetch(url, { headers: { "User-Agent": "ApplyPilot/1.0", Accept: "application/json" } });
          if (!res.ok) { console.warn(`[TheMuse] page ${page} ${res.status}`); break; }
          const data = await res.json();
          const jobs: any[] = data.results || [];
          for (const j of jobs) {
            const loc = j.locations?.[0]?.name || null;
            const remote = (loc || "").toLowerCase().includes("flexible") || (loc || "").toLowerCase().includes("remote");
            all.push({
              external_id: `themuse_${j.id}`,
              title: j.name || "Untitled",
              company: j.company?.name || "Unknown",
              location: loc,
              work_location: remote ? "remote" : "onsite",
              employment_type: "full_time",
              salary_min: null, salary_max: null, salary_unit: null,
              description: (j.contents || "").replace(/<[^>]*>/g, "").slice(0, 5000),
              required_skills: (j.categories || []).map((c: any) => c.name).filter(Boolean),
              application_url: j.refs?.landing_page || null,
              source: "themuse",
              posted_at: j.publication_date || null,
            });
          }
        } catch (e) { console.warn("[TheMuse] error", e); break; }
      }
      console.log(`[TheMuse] Got ${all.length} jobs`);
      return all;
    },
  };
}

// ── Provider 6: WeWorkRemotely RSS ───────────────────────────────────
function createWWRProvider(): JobProvider {
  return {
    name: "weworkremotely",
    async fetch(): Promise<NormalizedJob[]> {
      const feeds = [
        "https://weworkremotely.com/categories/remote-programming-jobs.rss",
        "https://weworkremotely.com/categories/remote-design-jobs.rss",
        "https://weworkremotely.com/categories/remote-marketing-jobs.rss",
      ];
      const all: NormalizedJob[] = [];
      for (const url of feeds) {
        try {
          const res = await fetch(url, { headers: { "User-Agent": "ApplyPilot/1.0", Accept: "application/rss+xml" } });
          if (!res.ok) { console.warn(`[WWR] ${url} ${res.status}`); continue; }
          const xml = await res.text();
          const items = xml.split("<item>").slice(1);
          for (const block of items.slice(0, 25)) {
            const seg = block.split("</item>")[0];
            const get = (tag: string) => {
              const m = seg.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
              if (!m) return "";
              return m[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim();
            };
            const title = get("title");
            const link = get("link");
            const desc = get("description").replace(/<[^>]*>/g, "").slice(0, 5000);
            const pub = get("pubDate");
            // WWR titles are "Company: Position"
            let company = "Unknown", role = title;
            const colon = title.indexOf(":");
            if (colon > 0) { company = title.slice(0, colon).trim(); role = title.slice(colon + 1).trim(); }
            if (!link || !role) continue;
            all.push({
              external_id: `wwr_${link}`,
              title: role, company,
              location: "Remote", work_location: "remote",
              employment_type: "full_time",
              salary_min: null, salary_max: null, salary_unit: null,
              description: desc, required_skills: null,
              application_url: link, source: "weworkremotely",
              posted_at: pub ? new Date(pub).toISOString() : null,
            });
          }
        } catch (e) { console.warn("[WWR] error", e); }
      }
      console.log(`[WWR] Got ${all.length} jobs`);
      return all;
    },
  };
}

async function fetchFromProviders(keywords?: string[]): Promise<NormalizedJob[]> {
  if (!USE_REAL_APIS) {
    console.log("USE_REAL_APIS=false, skipping real providers");
    return [];
  }

  const providers: JobProvider[] = [
    createRemotiveProvider(),
    createJobicyProvider(),
    createArbeitnowProvider(),
    createTheMuseProvider(),
    createWWRProvider(),
  ];

  const allJobs: NormalizedJob[] = [];
  const errors: string[] = [];

  const results = await Promise.allSettled(
    providers.map((p) => p.fetch(keywords).then((jobs) => ({ name: p.name, jobs })))
  );

  for (const result of results) {
    if (result.status === "fulfilled") {
      console.log(`[${result.value.name}] Success: ${result.value.jobs.length} jobs`);
      allJobs.push(...result.value.jobs);
    } else {
      const msg = result.reason instanceof Error ? result.reason.message : String(result.reason);
      console.warn(`Provider failed: ${msg}`);
      errors.push(msg);
    }
  }

  if (allJobs.length === 0 && errors.length > 0) {
    console.warn("All providers failed:", errors.join("; "));
  }

  // Step 1: Dedup by external_id (same source twice)
  const seenIds = new Set<string>();
  const uniqueByExternal = allJobs.filter((j) => {
    if (seenIds.has(j.external_id)) return false;
    seenIds.add(j.external_id);
    return true;
  });

  // Step 2: Fuzzy dedup by fingerprint (same job posted across multiple sources)
  const seenFingerprints = new Set<string>();
  return uniqueByExternal.filter((j) => {
    const fp = computeFingerprint(j.title, j.company);
    if (seenFingerprints.has(fp)) return false;
    seenFingerprints.add(fp);
    return true;
  });
}

// ── Handler ──────────────────────────────────────────────────────────
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Parse optional keywords + force from body
    let keywords: string[] | undefined;
    let force = false;
    try {
      const body = await req.json();
      if (body.keywords && Array.isArray(body.keywords)) keywords = body.keywords;
      if (body.force === true) force = true;
    } catch { /* no body */ }

    if (!force) {
      // Cache: skip fetch if we have recent jobs (< 6 hours old) AND enough variety
      const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
      const { count } = await supabase
        .from("jobs")
        .select("id", { count: "exact", head: true })
        .gte("created_at", sixHoursAgo);

      if ((count || 0) > 100) {
        console.log(`Cache valid: ${count} recent jobs exist, skipping fetch`);
        return new Response(
          JSON.stringify({ success: true, message: "Jobs cache is fresh", inserted: 0, updated: 0, total_fetched: 0, cached: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Fetch from real providers
    const jobs = await fetchFromProviders(keywords);
    console.log(`Total normalized jobs: ${jobs.length}`);

    if (jobs.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: "No new jobs fetched from providers", inserted: 0, updated: 0, total_fetched: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Upsert into database — also dedup against existing fingerprints
    let inserted = 0;
    let updated = 0;

    const externalIds = jobs.map((j) => j.external_id);
    const fingerprints = jobs.map((j) => computeFingerprint(j.title, j.company));

    const [existingByExtRes, existingByFpRes] = await Promise.all([
      supabase.from("jobs").select("id, external_id").in("external_id", externalIds),
      supabase.from("jobs").select("id, fingerprint").in("fingerprint", fingerprints),
    ]);

    const existingByExt = new Map((existingByExtRes.data || []).map((e: any) => [e.external_id, e.id]));
    const existingByFp = new Map((existingByFpRes.data || []).map((e: any) => [e.fingerprint, e.id]));

    const toInsert: (NormalizedJob & { fingerprint: string })[] = [];
    const toUpdate: { id: string; data: Record<string, unknown> }[] = [];

    for (const job of jobs) {
      const fp = computeFingerprint(job.title, job.company);
      const existingId = existingByExt.get(job.external_id) || existingByFp.get(fp);
      if (existingId) {
        toUpdate.push({
          id: existingId,
          data: {
            title: job.title,
            company: job.company,
            location: job.location,
            work_location: job.work_location,
            employment_type: job.employment_type,
            salary_min: job.salary_min,
            salary_max: job.salary_max,
            salary_unit: job.salary_unit,
            description: job.description,
            required_skills: job.required_skills,
            application_url: job.application_url,
            posted_at: job.posted_at,
            fingerprint: fp,
          },
        });
      } else {
        toInsert.push({ ...job, fingerprint: fp });
      }
    }

    if (toInsert.length > 0) {
      const { error } = await supabase.from("jobs").insert(toInsert);
      if (error) console.error("Batch insert error:", error.message);
      else inserted = toInsert.length;
    }

    for (const item of toUpdate) {
      const { error } = await supabase.from("jobs").update(item.data).eq("id", item.id);
      if (!error) updated++;
    }

    console.log(`Job sync: ${inserted} inserted, ${updated} updated`);

    return new Response(
      JSON.stringify({ success: true, message: "Job sync complete", inserted, updated, total_fetched: jobs.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in fetch-jobs:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
