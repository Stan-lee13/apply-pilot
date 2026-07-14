import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useJobMatches } from '@/hooks/useJobs';
import { usePrimaryResume } from '@/hooks/useResumes';
import { useProfile } from '@/hooks/useProfile';
import { useTailorResume, type TailoredResume } from '@/hooks/useResumeForge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { exportResumePDF } from '@/lib/pdf-export';
import {
  FileText, Loader2, Download, Printer, Sparkles, Target,
  CheckCircle2, XCircle, ArrowUp, Briefcase
} from 'lucide-react';

export default function ResumeForge() {
  const { data: matches } = useJobMatches();
  const { data: resume } = usePrimaryResume();
  const { data: profile } = useProfile();
  const tailorResume = useTailorResume();
  const [selectedJobId, setSelectedJobId] = useState('');
  const [tone, setTone] = useState('professional');
  const [result, setResult] = useState<TailoredResume | null>(null);

  const handleTailor = async () => {
    if (!selectedJobId) return;
    const data = await tailorResume.mutateAsync({ job_id: selectedJobId, tone });
    setResult(data);
  };

  const handleDownloadPDF = () => {
    if (!result) return;
    exportResumePDF({
      name: profile?.full_name || 'Candidate',
      email: profile?.email || '',
      phone: profile?.phone || '',
      summary: result.tailored_summary,
      skills: result.tailored_skills,
      experience: result.tailored_experience,
      education: result.tailored_education,
    }, `resume-${result.job.company.toLowerCase().replace(/\s/g, '-')}.pdf`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Resume Forge</h1>
          <p className="text-muted-foreground mt-1">AI-powered resume tailoring for each job</p>
        </div>

        {!resume ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="h-16 w-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">Upload a resume first</h3>
              <p className="text-muted-foreground">Go to Resume page to upload your resume</p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Controls */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Sparkles className="h-5 w-5" />
                  Tailor Resume
                </CardTitle>
                <CardDescription>Select a job to tailor your resume for</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <Select value={selectedJobId} onValueChange={setSelectedJobId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a matched job..." />
                      </SelectTrigger>
                      <SelectContent>
                        {matches?.map((m) => m.job && (
                          <SelectItem key={m.job.id} value={m.job.id}>
                            {m.job.title} at {m.job.company} ({m.match_score}% match)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Select value={tone} onValueChange={setTone}>
                    <SelectTrigger>
                      <SelectValue placeholder="Tone" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="professional">Professional</SelectItem>
                      <SelectItem value="modern">Modern</SelectItem>
                      <SelectItem value="concise">Concise</SelectItem>
                      <SelectItem value="creative">Creative</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={handleTailor} disabled={!selectedJobId || tailorResume.isPending}>
                  {tailorResume.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                  Tailor Resume
                </Button>
              </CardContent>
            </Card>

            {/* Results */}
            {result && (
              <>
                {/* ATS Score */}
                <div className="grid gap-4 md:grid-cols-3">
                  <Card>
                    <CardContent className="pt-6 text-center">
                      <Target className="h-8 w-8 mx-auto mb-2 text-primary" />
                      <p className="text-4xl font-bold">{result.ats_score}%</p>
                      <p className="text-sm text-muted-foreground">ATS Score</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6 text-center">
                      <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-green-500" />
                      <p className="text-4xl font-bold">{result.ats_keywords_matched.length}</p>
                      <p className="text-sm text-muted-foreground">Keywords Matched</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6 text-center">
                      <XCircle className="h-8 w-8 mx-auto mb-2 text-destructive" />
                      <p className="text-4xl font-bold">{result.ats_keywords_missing.length}</p>
                      <p className="text-sm text-muted-foreground">Keywords Missing</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Tailored Resume Preview */}
                <Card className="print:shadow-none" id="resume-preview">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>Tailored for: {result.job.title}</CardTitle>
                      <CardDescription>{result.job.company}</CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={handleDownloadPDF}>
                        <Download className="h-4 w-4 mr-1" /> PDF
                      </Button>
                      <Button variant="outline" size="sm" onClick={handlePrint}>
                        <Printer className="h-4 w-4 mr-1" /> Print
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Summary */}
                    <div>
                      <h3 className="font-semibold text-lg mb-2">Professional Summary</h3>
                      <p className="text-muted-foreground">{result.tailored_summary}</p>
                    </div>

                    {/* Skills */}
                    <div>
                      <h3 className="font-semibold text-lg mb-2">Skills</h3>
                      <div className="flex flex-wrap gap-2">
                        {result.tailored_skills.map((skill, i) => (
                          <Badge key={i} variant={result.ats_keywords_matched.includes(skill.toLowerCase()) ? 'default' : 'secondary'}>
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {/* Experience */}
                    <div>
                      <h3 className="font-semibold text-lg mb-3">Experience</h3>
                      <div className="space-y-4">
                        {result.tailored_experience.map((exp, i) => (
                          <div key={i}>
                            <div className="flex justify-between items-start">
                              <div>
                                <p className="font-semibold">{exp.title}</p>
                                <p className="text-sm text-muted-foreground">{exp.company}</p>
                              </div>
                              <span className="text-sm text-muted-foreground">{exp.duration}</span>
                            </div>
                            <ul className="mt-2 space-y-1">
                              {exp.bullets?.map((b, j) => (
                                <li key={j} className="text-sm text-muted-foreground flex gap-2">
                                  <span className="text-muted-foreground/60">•</span>
                                  <span>{b}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Education */}
                    {result.tailored_education.length > 0 && (
                      <div>
                        <h3 className="font-semibold text-lg mb-2">Education</h3>
                        {result.tailored_education.map((edu, i) => (
                          <div key={i} className="flex justify-between">
                            <div>
                              <p className="font-medium">{edu.degree}</p>
                              <p className="text-sm text-muted-foreground">{edu.school}</p>
                            </div>
                            <span className="text-sm text-muted-foreground">{edu.year}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Improvements */}
                {result.improvement_suggestions.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <ArrowUp className="h-5 w-5" />
                        Improvement Suggestions
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {result.improvement_suggestions.map((s, i) => (
                          <li key={i} className="flex gap-2 text-sm">
                            <ArrowUp className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}

                {/* Bullet Strength */}
                {result.bullet_strength_scores.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Bullet Strength Analysis</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {result.bullet_strength_scores.map((b, i) => (
                        <div key={i} className="p-3 bg-muted rounded-lg space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Original ({b.score_before}%)</span>
                            <span className="font-medium">Improved ({b.score_after}%)</span>
                          </div>
                          <Progress value={b.score_after} className="h-2" />
                          <p className="text-xs text-muted-foreground line-through">{b.original}</p>
                          <p className="text-sm">{b.improved}</p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}
              </>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
