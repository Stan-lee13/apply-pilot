import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useNetworkIntel, NetworkIntel } from '@/hooks/useNetworkIntel';
import { usePrimaryResume } from '@/hooks/useResumes';
import { useProfile } from '@/hooks/useProfile';
import { useJobMatches } from '@/hooks/useJobs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Loader2, Network, Copy, Mail, Linkedin, Globe, Clock, Lightbulb, Users } from 'lucide-react';
import { toast } from 'sonner';

export default function NetworkIntelPage() {
  const { data: resume } = usePrimaryResume();
  const { data: profile } = useProfile();
  const { data: matches } = useJobMatches();
  const intel = useNetworkIntel();
  const [company, setCompany] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [result, setResult] = useState<NetworkIntel | null>(null);

  const handleAnalyze = async (c?: string, t?: string) => {
    const co = c || company;
    const ti = t || jobTitle;
    if (!co) { toast.error('Enter a company name'); return; }

    try {
      const data = await intel.mutateAsync({
        company: co,
        job_title: ti || 'General',
        user_background: profile?.full_name ? `${profile.full_name}, ${profile.years_of_experience || '?'} years experience` : undefined,
        user_skills: resume?.skills || undefined,
      });
      setResult(data);
      toast.success('Network intelligence gathered!');
    } catch (e: any) {
      toast.error(e.message || 'Analysis failed');
    }
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied!');
  };

  const platformIcon = (p: string) => {
    if (p === 'linkedin') return <Linkedin className="h-4 w-4" />;
    if (p === 'email') return <Mail className="h-4 w-4" />;
    return <Globe className="h-4 w-4" />;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Network className="h-8 w-8 text-primary" />
            Network Intelligence Map
          </h1>
          <p className="text-muted-foreground mt-1">
            Uncover hidden connections, warm intro strategies, and insider company intelligence
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Input */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="text-lg">Target Company</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input placeholder="Company name" value={company} onChange={(e) => setCompany(e.target.value)} />
              <Input placeholder="Target role (optional)" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
              <Button onClick={() => handleAnalyze()} disabled={intel.isPending} className="w-full">
                {intel.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Network className="h-4 w-4 mr-2" />}
                Gather Intel
              </Button>

              {matches && matches.length > 0 && (
                <div className="pt-3 border-t">
                  <p className="text-xs font-medium text-muted-foreground mb-2">Or analyze from matches:</p>
                  <div className="space-y-1 max-h-[200px] overflow-y-auto">
                    {matches.slice(0, 8).map((m: any) => (
                      <div
                        key={m.id}
                        className="p-2 rounded cursor-pointer hover:bg-muted text-sm"
                        onClick={() => {
                          setCompany(m.job?.company || '');
                          setJobTitle(m.job?.title || '');
                          handleAnalyze(m.job?.company, m.job?.title);
                        }}
                      >
                        {m.job?.company} — <span className="text-muted-foreground">{m.job?.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Results */}
          {result ? (
            <div className="lg:col-span-2 space-y-6">
              {/* Company Intel */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Company Intel</CardTitle>
                    <Badge className="capitalize">{result.company_intel?.hiring_velocity} hiring</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <p className="text-sm font-medium mb-1">Growth Stage</p>
                    <p className="text-sm text-muted-foreground">{result.company_intel?.growth_stage}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium mb-1">Culture Signals</p>
                    <div className="flex flex-wrap gap-1">
                      {result.company_intel?.culture_signals?.map((s, i) => (
                        <Badge key={i} variant="secondary" className="text-xs">{s}</Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium mb-1">Referral Probability</p>
                    <Progress value={result.referral_probability} className="h-3" />
                    <p className="text-xs text-muted-foreground mt-1">{result.referral_probability}% chance of getting a referral</p>
                  </div>
                </CardContent>
              </Card>

              {/* Networking Paths */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Users className="h-5 w-5" /> Networking Paths
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {result.networking_paths?.map((p, i) => (
                    <div key={i} className="p-4 bg-muted rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {platformIcon(p.platform)}
                          <span className="font-medium">{p.path_name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs capitalize">{p.difficulty}</Badge>
                          <Badge variant="secondary" className="text-xs">{p.effectiveness}/10</Badge>
                        </div>
                      </div>
                      <ol className="space-y-1 mb-3">
                        {p.steps?.map((s, si) => (
                          <li key={si} className="text-sm text-muted-foreground">{si + 1}. {s}</li>
                        ))}
                      </ol>
                      <div className="flex items-center justify-between">
                        <p className="text-xs italic text-muted-foreground truncate max-w-[80%]">"{p.sample_message?.slice(0, 100)}..."</p>
                        <Button variant="ghost" size="sm" onClick={() => copy(p.sample_message)}>
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Hidden Connections */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Hidden Connection Opportunities</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {result.hidden_connections?.map((c, i) => (
                    <div key={i} className="p-3 bg-primary/5 rounded-lg">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="outline" className="text-xs capitalize">{c.connection_type}</Badge>
                        <span className="font-medium text-sm">{c.description}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">How: {c.how_to_find}</p>
                      <p className="text-xs text-muted-foreground">Approach: {c.approach_strategy}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Outreach Templates */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Ready-to-Use Templates</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {Object.entries(result.outreach_templates || {}).map(([key, val]) => (
                    <div key={key}>
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-medium capitalize">{key.replace(/_/g, ' ')}</p>
                        <Button variant="ghost" size="sm" onClick={() => copy(val as string)}>
                          <Copy className="h-3 w-3 mr-1" /> Copy
                        </Button>
                      </div>
                      <div className="p-3 bg-muted rounded-lg text-sm whitespace-pre-wrap">{val as string}</div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Timing & Tips */}
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Clock className="h-5 w-5" /> Timing
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p><strong>Best day:</strong> {result.timing_advice?.best_day_to_reach_out}</p>
                    <p><strong>Best time:</strong> {result.timing_advice?.best_time}</p>
                    <p><strong>Avoid:</strong> {result.timing_advice?.avoid}</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Lightbulb className="h-5 w-5" /> Insider Tips
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {result.insider_tips?.map((t, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <Badge variant={t.impact === 'high' ? 'default' : 'secondary'} className="text-xs mt-0.5 shrink-0">
                          {t.impact}
                        </Badge>
                        <p className="text-sm">{t.tip}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>

              {/* Strategy Summary */}
              <Card className="border-primary/50">
                <CardContent className="pt-6">
                  <p className="font-semibold mb-1">Strategy Summary</p>
                  <p className="text-sm text-muted-foreground">{result.strategy_summary}</p>
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="lg:col-span-2 flex items-center justify-center">
              <div className="text-center text-muted-foreground">
                <Network className="h-16 w-16 mx-auto mb-4 opacity-20" />
                <p>Enter a company to uncover networking intelligence</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
