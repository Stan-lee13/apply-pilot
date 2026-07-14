import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useSalaryNegotiation, NegotiationStrategy } from '@/hooks/useSalaryNegotiation';
import { usePrimaryResume } from '@/hooks/useResumes';
import { useProfile } from '@/hooks/useProfile';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, DollarSign, Shield, AlertTriangle, Zap, Copy, Target } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';

const scenarios = [
  { value: 'initial_offer', label: 'Just Got an Offer' },
  { value: 'counter_offer', label: 'Need Counter-Offer' },
  { value: 'competing_offers', label: 'Have Competing Offers' },
  { value: 'promotion', label: 'Negotiating Raise' },
  { value: 'practice', label: 'Practice Session' },
];

export default function SalaryNegotiationPage() {
  const { data: resume } = usePrimaryResume();
  const { data: profile } = useProfile();
  const negotiation = useSalaryNegotiation();
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [currentSalary, setCurrentSalary] = useState('');
  const [desiredSalary, setDesiredSalary] = useState('');
  const [scenario, setScenario] = useState('initial_offer');
  const [result, setResult] = useState<NegotiationStrategy | null>(null);

  const handleGenerate = async () => {
    if (!jobTitle) { toast.error('Enter a job title'); return; }
    try {
      const data = await negotiation.mutateAsync({
        job_title: jobTitle,
        company: company || undefined,
        location: location || undefined,
        current_salary: currentSalary ? parseInt(currentSalary) : undefined,
        desired_salary: desiredSalary ? parseInt(desiredSalary) : undefined,
        years_experience: profile?.years_of_experience || undefined,
        skills: resume?.skills || undefined,
        scenario,
      });
      setResult(data);
      toast.success('Negotiation strategy ready!');
    } catch (e: any) {
      toast.error(e.message || 'Failed to generate strategy');
    }
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied!');
  };

  const formatK = (n: number) => n ? `$${(n / 1000).toFixed(0)}k` : '—';

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <DollarSign className="h-8 w-8 text-primary" />
            Salary Negotiation War Room
          </h1>
          <p className="text-muted-foreground mt-1">
            AI-powered negotiation coaching with scripts, counter-offers, and power moves
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Set Up Your Negotiation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="text-sm font-medium">Job Title *</label>
                <Input placeholder="e.g. Senior Engineer" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">Company</label>
                <Input placeholder="e.g. Google" value={company} onChange={(e) => setCompany(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">Location</label>
                <Input placeholder="e.g. San Francisco, CA" value={location} onChange={(e) => setLocation(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">Scenario</label>
                <Select value={scenario} onValueChange={setScenario}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {scenarios.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Current Salary ($)</label>
                <Input type="number" placeholder="80000" value={currentSalary} onChange={(e) => setCurrentSalary(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">Desired Salary ($)</label>
                <Input type="number" placeholder="120000" value={desiredSalary} onChange={(e) => setDesiredSalary(e.target.value)} />
              </div>
            </div>
            <Button onClick={handleGenerate} disabled={negotiation.isPending} className="w-full">
              {negotiation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Target className="h-4 w-4 mr-2" />}
              Generate Negotiation Strategy
            </Button>
          </CardContent>
        </Card>

        {result && (
          <>
            {/* Market Analysis */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Market Analysis</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-4 text-center">
                  <div className="p-4 bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground">Range Low</p>
                    <p className="text-2xl font-bold">{formatK(result.market_analysis?.estimated_range_low)}</p>
                  </div>
                  <div className="p-4 bg-primary/10 rounded-lg">
                    <p className="text-sm text-muted-foreground">Median</p>
                    <p className="text-2xl font-bold text-primary">{formatK(result.market_analysis?.median)}</p>
                  </div>
                  <div className="p-4 bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground">Range High</p>
                    <p className="text-2xl font-bold">{formatK(result.market_analysis?.estimated_range_high)}</p>
                  </div>
                  <div className="p-4 bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground">Leverage</p>
                    <p className="text-2xl font-bold">{result.market_analysis?.leverage_rating}/10</p>
                    <Progress value={(result.market_analysis?.leverage_rating || 0) * 10} className="h-2 mt-2" />
                  </div>
                </div>
                <div className="mt-3 text-center">
                  <Badge className="capitalize">{result.market_analysis?.your_position?.replace('_', ' ')}</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Negotiation Script */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Step-by-Step Script</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {result.negotiation_script?.map((step, i) => (
                  <div key={i} className="p-4 bg-muted rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="outline">{step.phase}</Badge>
                      <Badge variant="secondary" className="text-xs">{step.tone}</Badge>
                    </div>
                    <p className="text-sm italic mb-2">"{step.what_to_say}"</p>
                    <p className="text-xs text-muted-foreground">💡 {step.tip}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Counter Offer Template */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Counter-Offer Template</CardTitle>
                <Button variant="ghost" size="sm" onClick={() => copy(result.counter_offer_template || '')}>
                  <Copy className="h-3 w-3 mr-1" /> Copy
                </Button>
              </CardHeader>
              <CardContent>
                <div className="p-4 bg-muted rounded-lg text-sm whitespace-pre-wrap">
                  {result.counter_offer_template}
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-6 md:grid-cols-2">
              {/* Power Moves */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Zap className="h-5 w-5 text-primary" /> Power Moves
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {result.power_moves?.map((m, i) => (
                    <div key={i} className="p-3 bg-muted rounded-lg">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-sm">{m.move}</span>
                        <Badge variant="outline" className="text-xs capitalize">{m.risk_level} risk</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{m.when_to_use}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Common Traps */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-destructive" /> Traps to Avoid
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {result.common_traps?.map((t, i) => (
                    <div key={i} className="p-3 bg-destructive/5 rounded-lg">
                      <p className="font-medium text-sm">{t.trap}</p>
                      <p className="text-xs text-muted-foreground mt-1">{t.how_to_handle}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {/* Non-Salary Levers */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Beyond Salary — Other Levers</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {result.non_salary_levers?.map((l, i) => (
                    <div key={i} className="p-3 bg-muted rounded-lg">
                      <p className="font-medium text-sm">{l.benefit}</p>
                      <p className="text-xs text-primary">{l.typical_value}</p>
                      <p className="text-xs text-muted-foreground mt-1">{l.negotiation_tip}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Final Recommendation */}
            <Card className="border-primary/50">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <Shield className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-semibold mb-1">Final Recommendation</p>
                    <p className="text-muted-foreground text-sm">{result.final_recommendation}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
