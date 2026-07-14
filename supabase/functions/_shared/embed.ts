// Embedding helper. The Lovable AI Gateway currently does not expose an
// embeddings endpoint, so this is a no-op that returns null. Callers must
// gracefully fall back to keyword-only matching when null is returned.
// When the gateway adds embedding support, swap the body of this function.
export async function embedText(_text: string, _apiKey: string): Promise<number[] | null> {
  return null;
}

export function buildResumeEmbeddingText(resume: any, profile: any): string {
  const parts = [
    profile?.full_name,
    profile?.headline,
    `Years of experience: ${profile?.years_of_experience || 0}`,
    (resume?.skills || []).join(", "),
    (resume?.tools || []).join(", "),
    (resume?.work_history || []).map((w: any) => `${w.title} at ${w.company}: ${w.description || ""}`).join("\n"),
    (resume?.education || []).map((e: any) => `${e.degree} in ${e.field} from ${e.institution}`).join("\n"),
  ].filter(Boolean);
  return parts.join("\n");
}

export function buildJobEmbeddingText(job: any): string {
  return [
    job.title,
    job.company,
    job.location,
    job.work_location,
    job.description,
    (job.required_skills || []).join(", "),
  ].filter(Boolean).join("\n");
}
