import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useSkillGapAnalysis, type SkillGapResult } from '@/hooks/useSkillGap';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Loader2, Sparkles, Target, CheckCircle2, XCircle,
  TrendingUp, BookOpen, AlertTriangle, Shield, Radar
} from 'lucide-react';

export default function SkillGap() {
  const analyze = useSkillGapAnalysis();
  const [result, setResult] = useState<SkillGapResult | null>(null);

  const handleAnalyze = async () => {
    const data = await analyze.mutateAsync();
    setResult(data);
  };

  const priorityColors: Record<string, string> = {
    critical: 'bg-red-100 text-red-700',
    high: 'bg-orange-100 text-orange-700',
    medium: 'bg-yellow-100 text-yellow-700',
    low: 'bg-green-100 text-green-700',
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Skill Gap Radar</h1>
            <p className="text-muted-foreground mt-1">Analyze your skills against market demand</p>
          </div>
          <Button onClick={handleAnalyze} disabled={analyze.isPending}>
            {analyze.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Radar className="mr-2 h-4 w-4" />}
            Analyze Skills
          </Button>
        </div>

        {!result && !analyze.isPending && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Radar className="h-16 w-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">Run Skill Gap Analysis</h3>
              <p className="text-muted-foreground text-center max-w-md">
                Click "Analyze Skills" to compare your resume against job requirements from your matches.
              </p>
            </CardContent>
          </Card>
        )}

        {result && (
          <>
            {/* Score Cards */}
            <div className="grid gap-4 sm:grid-cols-3">
              <Card>
                <CardContent className="pt-6 text-center">
                  <Target className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="text-4xl font-bold">{result.coverage_score}%</p>
                  <p className="text-sm text-muted-foreground">Skill Coverage</p>
                  <Progress value={result.coverage_score} className="mt-2 h-2" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6 text-center">
                  <Shield className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="text-4xl font-bold">{result.readiness_score}%</p>
                  <p className="text-sm text-muted-foreground">Application Readiness</p>
                  <Progress value={result.readiness_score} className="mt-2 h-2" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6 text-center">
                  <TrendingUp className="h-8 w-8 mx-auto mb-2 text-primary" />
                  <p className="text-4xl font-bold">{result.total_jobs_analyzed}</p>
                  <p className="text-sm text-muted-foreground">Jobs Analyzed</p>
                </CardContent>
              </Card>
            </div>

            {/* Readiness Checklist */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Readiness Checklist</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {result.readiness_factors.map((f, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {f.met ? <CheckCircle2 className="h-5 w-5 text-green-500" /> : <XCircle className="h-5 w-5 text-destructive" />}
                        <span className={f.met ? '' : 'text-muted-foreground'}>{f.factor}</span>
                      </div>
                      <Badge variant={f.met ? 'default' : 'outline'}>{f.weight}pts</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Category Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Category Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {result.categories.map((cat, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium">{cat.name}</span>
                      <span>{cat.matched}/{cat.total} ({cat.score}%)</span>
                    </div>
                    <Progress value={cat.score} className="h-2" />
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              {/* Strong Skills */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2 text-green-600">
                    <CheckCircle2 className="h-5 w-5" />
                    Your Strong Skills ({result.matched_skills.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {result.matched_skills.map((s, i) => (
                      <Badge key={i} variant="secondary">{s}</Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Missing Skills */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2 text-amber-600">
                    <AlertTriangle className="h-5 w-5" />
                    Skills to Develop ({result.missing_skills.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {result.missing_skills.map((s, i) => (
                      <div key={i} className="flex items-center justify-between">
                        <span className="text-sm">{s.skill}</span>
                        <div className="flex items-center gap-2">
                          <Badge className={priorityColors[s.priority] || ''}>{s.priority}</Badge>
                          <span className="text-xs text-muted-foreground">{s.demand} jobs</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Learning Suggestions */}
            {result.learning_suggestions.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <BookOpen className="h-5 w-5" />
                    Learning Path Suggestions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {result.learning_suggestions.map((ls, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 bg-muted rounded-lg">
                        <BookOpen className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{ls.skill}</span>
                            <Badge variant="outline" className="text-xs">{ls.resource_type}</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">{ls.suggestion}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
