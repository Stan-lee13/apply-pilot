import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, MapPin, Briefcase } from "lucide-react";

interface PublicProfile {
  full_name: string | null;
  headline: string | null;
  bio: string | null;
  country: string | null;
  years_of_experience: number | null;
  certifications: string[] | null;
  portfolio_links: string[] | null;
  public_slug: string;
}

export default function PublicProfile() {
  const { slug } = useParams();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    (async () => {
      const { data } = await (supabase as any)
        .from("profiles")
        .select("full_name,headline,bio,country,years_of_experience,certifications,portfolio_links,public_slug")
        .eq("public_slug", slug)
        .eq("is_public", true)
        .maybeSingle();
      setProfile(data as PublicProfile | null);
      setLoading(false);
    })();
  }, [slug]);

  useEffect(() => {
    if (!profile) return;
    document.title = `${profile.full_name || "Profile"} — ApplyPilot`;
    const desc = profile.bio?.slice(0, 155) || `${profile.full_name}'s public career profile`;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", desc);

    // OG tags
    const og = (prop: string, content: string) => {
      let tag = document.querySelector(`meta[property="${prop}"]`);
      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute("property", prop);
        document.head.appendChild(tag);
      }
      tag.setAttribute("content", content);
    };
    og("og:title", profile.full_name || "Profile");
    og("og:description", desc);
    og("og:type", "profile");

    // JSON-LD
    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Person",
      name: profile.full_name,
      description: profile.bio,
      address: profile.country,
    });
    document.head.appendChild(ld);
    return () => { document.head.removeChild(ld); };
  }, [profile]);

  if (loading) return <div className="flex items-center justify-center min-h-screen"><Loader2 className="animate-spin" /></div>;
  if (!profile) return <div className="flex items-center justify-center min-h-screen text-muted-foreground">Profile not found</div>;

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="text-center space-y-2">
          <h1 className="text-4xl font-bold">{profile.full_name}</h1>
          {profile.headline && <p className="text-xl text-muted-foreground">{profile.headline}</p>}
          <div className="flex justify-center gap-4 text-sm text-muted-foreground">
            {profile.country && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {profile.country}</span>}
            {profile.years_of_experience != null && <span className="flex items-center gap-1"><Briefcase className="h-3 w-3" /> {profile.years_of_experience}y experience</span>}
          </div>
        </header>
        {profile.bio && (
          <Card><CardContent className="pt-6 whitespace-pre-wrap leading-relaxed">{profile.bio}</CardContent></Card>
        )}
        {profile.certifications && profile.certifications.length > 0 && (
          <Card><CardContent className="pt-6">
            <h2 className="font-semibold mb-3">Certifications</h2>
            <div className="flex flex-wrap gap-2">{profile.certifications.map((c) => <Badge key={c} variant="secondary">{c}</Badge>)}</div>
          </CardContent></Card>
        )}
        {profile.portfolio_links && profile.portfolio_links.length > 0 && (
          <Card><CardContent className="pt-6">
            <h2 className="font-semibold mb-3">Portfolio</h2>
            <ul className="space-y-1">{profile.portfolio_links.map((l) => (
              <li key={l}><a href={l} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{l}</a></li>
            ))}</ul>
          </CardContent></Card>
        )}
        <footer className="text-center text-xs text-muted-foreground pt-8">
          Powered by <a href="/" className="underline">ApplyPilot</a>
        </footer>
      </div>
    </div>
  );
}
