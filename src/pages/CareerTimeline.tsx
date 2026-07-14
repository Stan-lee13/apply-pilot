import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useCareerTimeline, CareerTimeline } from '@/hooks/useCareerTimeline';
import { usePrimaryResume } from '@/hooks/useResumes';
import { useProfile } from '@/hooks/useProfile';
import { useJobMatches } from '@/hooks/useJobs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Loader2, TrendingUp, DollarSign, AlertTriangle, Zap, Star } from 'lucide-react';
import { toast } from 'sonner';

export default function CareerTimelinePage() {
  const { data: resume } = usePrimaryResume();
  const { data: profile } = useProfile();
  const { data: matches } = useJobMatches();
  const timeline = useCareerTimeline();
  const [currentRole, setCurrentRole] = useState('');
  const [result, setResult] = useState<CareerTimeline | null>(null);

  const handleGenerate = async () => {
    if (!resume?.skills?.length) {
      toast.error('Upload a resume first to generate your career timeline');
      return;
    }

    try {
      const targetJobs = (matches?.slice(0, 5) || []).map((m: any) => ({
        title: m.job?.title || '',
        company: m.job?.company || '',
      }));

      const data = await timeline.mutateAsync({
        resume_skills: resume.skills || [],
        resume_experience: profile?.years_of_experience || null,
        current_role: currentRole || 'Not specified',
        target_jobs: targetJobs,
      });
      setResult(data);
      toast.success('Career timeline generated!');
    } catch (e: any) {
      toast.error(e.message || 'Failed to generate timeline');
    }
  };

  const formatSalary = (n: number) => {
    if (!n) return '—';
    return `$${(n / 1000).toFixed(0)}k`;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <TrendingUp className="h-8 w-8 text-primary" />
            Career Timeline Simulator
          </h1>
          <p className="text-muted-foreground mt-1">
            See where different career paths take you in 1, 3, and 5 years — with salary projections
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Generate Your Timeline</CardTitle>
            <CardDescription>We'll use your resume and job matches to project multiple career paths</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Current Role</label>
              <Input
                placeholder="e.g. Senior Frontend Developer"
                value={currentRole}
                onChange={(e) => setCurrentRole(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Badge variant="outline">{resume?.skills?.length || 0} skills detected</Badge>
              <Badge variant="outline">{matches?.length || 0} job matches</Badge>
              <Badge variant="outline">{profile?.years_of_experience || '?'} yrs exp</Badge>
            </div>
            <Button onClick={handleGenerate} disabled={timeline.isPending} className="w-full">
              {timeline.isPending ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Projecting your future...</>
              ) : (
                <><TrendingUp className="h-4 w-4 mr-2" /> Simulate Career Paths</>
              )}
            </Button>
          </CardContent>
        </Card>

        {result && (
          <>
            {/* Current Position */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Current Position</p>
                    <p className="text-xl font-bold">{result.current_position?.title || currentRole}</p>
                    <p className="text-sm text-muted-foreground">{result.current_position?.level}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">Est. Salary</p>
                    <p className="text-2xl font-bold text-primary">{formatSalary(result.current_position?.estimated_salary)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recommended Path */}
            {result.recommended_path && (
              <Card className="border-primary/50 bg-primary/5">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-3">
                    <Star className="h-5 w-5 text-primary mt-0.5" />
                    <div>
                      <p className="font-semibold">Recommended: {result.recommended_path}</p>
                      <p className="text-sm text-muted-foreground mt-1">{result.reasoning}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Career Paths */}
            <div className="space-y-6">
              {result.paths?.map((path, idx) => (
                <Card key={idx}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">{path.path_name}</CardTitle>
                      <Badge>{path.likelihood_percent}% likely</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Milestones */}
                    <div className="relative">
                      <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />
                      <div className="space-y-6">
                        {path.milestones?.map((m, mIdx) => (
                          <div key={mIdx} className="relative pl-10">
                            <div className="absolute left-2.5 top-1.5 h-3 w-3 rounded-full bg-primary" />
                            <div className="p-4 bg-muted rounded-lg">
                              <div className="flex items-center justify-between mb-2">
                                <div>
                                  <Badge variant="outline" className="mr-2">Year {m.year}</Badge>
                                  <span className="font-semibold">{m.title}</span>
                                </div>
                                <span className="text-lg font-bold flex items-center gap-1">
                                  <DollarSign className="h-4 w-4" />
                                  {formatSalary(m.salary_estimate)}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground mb-2">{m.description}</p>
                              <div className="flex flex-wrap gap-1">
                                {m.key_skills_gained?.map((s, sIdx) => (
                                  <Badge key={sIdx} variant="secondary" className="text-xs">{s}</Badge>
                                ))}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Risks & Accelerators */}
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <p className="text-sm font-medium mb-2 flex items-center gap-1">
                          <AlertTriangle className="h-4 w-4 text-destructive" /> Risks
                        </p>
                        <ul className="space-y-1">
                          {path.risks?.map((r, rIdx) => (
                            <li key={rIdx} className="text-sm text-muted-foreground">• {r}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-sm font-medium mb-2 flex items-center gap-1">
                          <Zap className="h-4 w-4 text-primary" /> Accelerators
                        </p>
                        <ul className="space-y-1">
                          {path.accelerators?.map((a, aIdx) => (
                            <li key={aIdx} className="text-sm text-muted-foreground">• {a}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Industry Trends */}
            {result.industry_trends?.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Industry Trends</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {result.industry_trends.map((t, i) => (
                      <li key={i} className="text-sm flex items-start gap-2">
                        <TrendingUp className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
