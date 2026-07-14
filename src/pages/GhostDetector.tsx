import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useGhostDetector, GhostAnalysis } from '@/hooks/useGhostDetector';
import { useJobMatches } from '@/hooks/useJobs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Loader2, Ghost, AlertTriangle, CheckCircle2, Clock, Mail, Copy } from 'lucide-react';
import { toast } from 'sonner';

export default function GhostDetectorPage() {
  const { data: matches } = useJobMatches();
  const detector = useGhostDetector();
  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [manualTitle, setManualTitle] = useState('');
  const [manualCompany, setManualCompany] = useState('');
  const [manualDesc, setManualDesc] = useState('');
  const [result, setResult] = useState<GhostAnalysis | null>(null);

  const handleAnalyze = async (jobData?: any) => {
    const job = jobData || selectedJob;
    const title = job?.job?.title || manualTitle;
    const company = job?.job?.company || manualCompany;
    const desc = job?.job?.description || manualDesc;

    if (!title) {
      toast.error('Enter a job title to analyze');
      return;
    }

    try {
      const data = await detector.mutateAsync({
        job_title: title,
        company: company,
        job_description: desc,
        posted_at: job?.job?.posted_at || null,
      });
      setResult(data);
    } catch (e: any) {
      toast.error(e.message || 'Analysis failed');
    }
  };

  const riskColor = (level: string) => {
    const map: Record<string, string> = {
      low: 'text-green-500',
      medium: 'text-yellow-500',
      high: 'text-orange-500',
      critical: 'text-destructive',
    };
    return map[level] || 'text-muted-foreground';
  };

  const copyTemplate = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Ghost className="h-8 w-8 text-primary" />
            Ghost Detector
          </h1>
          <p className="text-muted-foreground mt-1">
            Predict which companies will ghost you — with follow-up strategies
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Select from matches */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Analyze from Matches</CardTitle>
              <CardDescription>Select a matched job to scan</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[300px] overflow-y-auto">
              {matches?.slice(0, 10).map((m: any) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-lg cursor-pointer border transition-colors ${
                    selectedJob?.id === m.id ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'
                  }`}
                  onClick={() => { setSelectedJob(m); handleAnalyze(m); }}
                >
                  <p className="font-medium text-sm">{m.job?.title}</p>
                  <p className="text-xs text-muted-foreground">{m.job?.company}</p>
                </div>
              ))}
              {(!matches || matches.length === 0) && (
                <p className="text-sm text-muted-foreground">No matches yet — use manual entry</p>
              )}
            </CardContent>
          </Card>

          {/* Manual Entry */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Manual Analysis</CardTitle>
              <CardDescription>Enter any job details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input placeholder="Job Title" value={manualTitle} onChange={(e) => setManualTitle(e.target.value)} />
              <Input placeholder="Company" value={manualCompany} onChange={(e) => setManualCompany(e.target.value)} />
              <Textarea placeholder="Job description (paste here)" value={manualDesc} onChange={(e) => setManualDesc(e.target.value)} className="h-24" />
              <Button onClick={() => handleAnalyze()} disabled={detector.isPending} className="w-full">
                {detector.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Ghost className="h-4 w-4 mr-2" />}
                Scan for Ghost Risk
              </Button>
            </CardContent>
          </Card>
        </div>

        {result && (
          <>
            {/* Risk Score */}
            <Card>
              <CardContent className="pt-6">
                <div className="text-center space-y-3">
                  <Ghost className={`h-16 w-16 mx-auto ${riskColor(result.risk_level)}`} />
                  <p className={`text-5xl font-bold ${riskColor(result.risk_level)}`}>{result.ghost_risk_score}%</p>
                  <Badge className="text-sm capitalize">{result.risk_level} Ghost Risk</Badge>
                  <Progress value={result.ghost_risk_score} className="h-3 max-w-md mx-auto" />
                  <div className="flex justify-center gap-6 text-sm">
                    <span className="flex items-center gap-1">
                      <Clock className="h-4 w-4" /> ~{result.estimated_response_days} days to hear back
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-6 md:grid-cols-2">
              {/* Red Flags */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-destructive" /> Red Flags
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {result.red_flags?.map((f, i) => (
                    <div key={i} className="p-3 bg-destructive/5 rounded-lg">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-sm">{f.flag}</span>
                        <Badge variant="outline" className="text-xs capitalize">{f.severity}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{f.explanation}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Green Flags */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-green-500" /> Green Flags
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {result.green_flags?.map((f, i) => (
                    <div key={i} className="p-3 bg-green-500/5 rounded-lg">
                      <p className="font-medium text-sm">{f.flag}</p>
                      <p className="text-xs text-muted-foreground">{f.explanation}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Follow-Up Strategy */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Mail className="h-5 w-5" /> Follow-Up Strategy
                </CardTitle>
                <CardDescription>
                  Best time to follow up: Day {result.follow_up_strategy?.optimal_follow_up_day}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium">Email Template</p>
                    <Button variant="ghost" size="sm" onClick={() => copyTemplate(result.follow_up_strategy?.email_template || '')}>
                      <Copy className="h-3 w-3 mr-1" /> Copy
                    </Button>
                  </div>
                  <div className="p-3 bg-muted rounded-lg text-sm whitespace-pre-wrap">
                    {result.follow_up_strategy?.email_template}
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium mb-2">LinkedIn Approach</p>
                  <div className="p-3 bg-muted rounded-lg text-sm">
                    {result.follow_up_strategy?.linkedin_approach}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Recommendation */}
            <Card className="border-primary/50">
              <CardContent className="pt-6">
                <p className="text-sm font-medium mb-1">AI Recommendation</p>
                <p className="text-muted-foreground">{result.recommendation}</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
