import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useJobMatches } from '@/hooks/useJobs';
import { useGenerateInterviewQuestions, useEvaluateAnswers, type InterviewQuestion, type InterviewPrepResult, type EvaluationResult } from '@/hooks/useInterviewPrep';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  MessageSquare, Loader2, Sparkles, Target, CheckCircle2,
  Brain, Zap, Users, ChevronRight, ChevronDown
} from 'lucide-react';

export default function InterviewPrep() {
  const { data: matches } = useJobMatches();
  const generateQuestions = useGenerateInterviewQuestions();
  const evaluateAnswers = useEvaluateAnswers();

  const [selectedJobId, setSelectedJobId] = useState('');
  const [mode, setMode] = useState('practice');
  const [prepResult, setPrepResult] = useState<InterviewPrepResult | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [activeQuestion, setActiveQuestion] = useState<number | null>(null);
  const [showTips, setShowTips] = useState<Record<number, boolean>>({});

  const handleGenerate = async () => {
    if (!selectedJobId) return;
    const data = await generateQuestions.mutateAsync({ job_id: selectedJobId, mode });
    setPrepResult(data);
    setAnswers({});
    setEvaluation(null);
    setActiveQuestion(0);
  };

  const handleEvaluate = async () => {
    if (!prepResult) return;
    const answersToEvaluate = prepResult.questions
      .filter(q => answers[q.id])
      .map(q => ({ question: q.question, answer: answers[q.id] }));
    if (answersToEvaluate.length === 0) return;
    const data = await evaluateAnswers.mutateAsync(answersToEvaluate);
    setEvaluation(data);
  };

  const modeIcons = { practice: Brain, rapid_fire: Zap, panel: Users };
  const difficultyColors = { easy: 'bg-green-100 text-green-700', medium: 'bg-yellow-100 text-yellow-700', hard: 'bg-red-100 text-red-700' };
  const typeColors = { behavioral: 'bg-blue-100 text-blue-700', technical: 'bg-purple-100 text-purple-700', role_specific: 'bg-indigo-100 text-indigo-700', situational: 'bg-orange-100 text-orange-700' };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Interview Simulator</h1>
          <p className="text-muted-foreground mt-1">AI-powered interview practice with real-time feedback</p>
        </div>

        {/* Setup */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Start Practice Session
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Select value={selectedJobId} onValueChange={setSelectedJobId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a job to practice for..." />
                  </SelectTrigger>
                  <SelectContent>
                    {matches?.map((m) => m.job && (
                      <SelectItem key={m.job.id} value={m.job.id}>
                        {m.job.title} at {m.job.company}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Select value={mode} onValueChange={setMode}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="practice">Practice Mode</SelectItem>
                  <SelectItem value="rapid_fire">Rapid Fire</SelectItem>
                  <SelectItem value="panel">Panel Simulation</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleGenerate} disabled={!selectedJobId || generateQuestions.isPending}>
              {generateQuestions.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
              Generate Questions
            </Button>
          </CardContent>
        </Card>

        {/* Questions */}
        {prepResult && (
          <Tabs defaultValue="questions">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="questions">Questions ({prepResult.questions.length})</TabsTrigger>
              <TabsTrigger value="research">Company Research</TabsTrigger>
              <TabsTrigger value="results" disabled={!evaluation}>Results</TabsTrigger>
            </TabsList>

            <TabsContent value="questions" className="space-y-4 mt-4">
              {prepResult.questions.map((q, i) => (
                <Card key={q.id} className={activeQuestion === i ? 'border-primary' : ''}>
                  <CardContent className="pt-6 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Badge className={typeColors[q.type] || ''}>{q.type.replace('_', ' ')}</Badge>
                          <Badge className={difficultyColors[q.difficulty] || ''}>{q.difficulty}</Badge>
                          {q.interviewer_perspective && (
                            <Badge variant="outline">{q.interviewer_perspective}</Badge>
                          )}
                        </div>
                        <h3 className="font-semibold text-lg">Q{i + 1}: {q.question}</h3>
                      </div>
                    </div>

                    {/* Tips toggle */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowTips(prev => ({ ...prev, [q.id]: !prev[q.id] }))}
                      className="text-muted-foreground"
                    >
                      {showTips[q.id] ? <ChevronDown className="h-4 w-4 mr-1" /> : <ChevronRight className="h-4 w-4 mr-1" />}
                      {showTips[q.id] ? 'Hide Tips' : 'Show Tips'}
                    </Button>

                    {showTips[q.id] && (
                      <div className="p-3 bg-muted rounded-lg space-y-2">
                        <p className="text-sm"><strong>Tip:</strong> {q.tips}</p>
                        <div>
                          <p className="text-sm font-medium">Key Points to Cover:</p>
                          <ul className="text-sm text-muted-foreground space-y-1">
                            {q.ideal_answer_points.map((p, j) => (
                              <li key={j} className="flex gap-1">
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-green-500 mt-0.5" />
                                <span>{p}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {/* Answer area */}
                    <Textarea
                      placeholder="Type your answer here..."
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                      className="min-h-[120px]"
                      onFocus={() => setActiveQuestion(i)}
                    />

                    {/* Per-question evaluation */}
                    {evaluation?.evaluations.find(e => e.question_id === q.id) && (() => {
                      const ev = evaluation.evaluations.find(e => e.question_id === q.id)!;
                      return (
                        <div className="p-3 bg-muted rounded-lg space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="font-medium">Score: {ev.score}/100</span>
                            <Progress value={ev.score} className="w-32 h-2" />
                          </div>
                          <div className="grid grid-cols-4 gap-2 text-sm">
                            <div className="text-center"><p className="font-medium">{ev.clarity}%</p><p className="text-muted-foreground text-xs">Clarity</p></div>
                            <div className="text-center"><p className="font-medium">{ev.impact}%</p><p className="text-muted-foreground text-xs">Impact</p></div>
                            <div className="text-center"><p className="font-medium">{ev.star_usage}%</p><p className="text-muted-foreground text-xs">STAR</p></div>
                            <div className="text-center"><p className="font-medium">{ev.specificity}%</p><p className="text-muted-foreground text-xs">Specific</p></div>
                          </div>
                          <p className="text-sm">{ev.feedback}</p>
                          {ev.improved_answer && (
                            <div className="p-2 bg-background rounded border">
                              <p className="text-xs font-medium text-muted-foreground mb-1">Improved Answer:</p>
                              <p className="text-sm">{ev.improved_answer}</p>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </CardContent>
                </Card>
              ))}

              <Button
                className="w-full"
                onClick={handleEvaluate}
                disabled={evaluateAnswers.isPending || Object.keys(answers).length === 0}
              >
                {evaluateAnswers.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Target className="mr-2 h-4 w-4" />}
                Evaluate My Answers
              </Button>
            </TabsContent>

            <TabsContent value="research" className="mt-4 space-y-4">
              {prepResult.company_research && (
                <>
                  <Card>
                    <CardHeader><CardTitle className="text-lg">Key Facts</CardTitle></CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {prepResult.company_research.key_facts.map((f, i) => (
                          <li key={i} className="text-sm flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-primary mt-0.5" /><span>{f}</span></li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader><CardTitle className="text-lg">Talking Points</CardTitle></CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {prepResult.company_research.talking_points.map((p, i) => (
                          <li key={i} className="text-sm flex gap-2"><MessageSquare className="h-4 w-4 shrink-0 text-primary mt-0.5" /><span>{p}</span></li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader><CardTitle className="text-lg">Questions to Ask</CardTitle></CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {prepResult.company_research.questions_to_ask.map((q, i) => (
                          <li key={i} className="text-sm flex gap-2"><ChevronRight className="h-4 w-4 shrink-0 text-primary mt-0.5" /><span>{q}</span></li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                </>
              )}
            </TabsContent>

            <TabsContent value="results" className="mt-4 space-y-4">
              {evaluation && (
                <>
                  <Card>
                    <CardContent className="pt-6 text-center">
                      <p className="text-5xl font-bold">{evaluation.overall_score}/100</p>
                      <p className="text-muted-foreground mt-2">Overall Interview Score</p>
                      <Progress value={evaluation.overall_score} className="mt-4 h-3" />
                    </CardContent>
                  </Card>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                      <CardHeader><CardTitle className="text-lg text-green-600">Strengths</CardTitle></CardHeader>
                      <CardContent>
                        <ul className="space-y-2">
                          {evaluation.strengths.map((s, i) => (
                            <li key={i} className="text-sm flex gap-2"><CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" /><span>{s}</span></li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader><CardTitle className="text-lg text-amber-600">Areas to Improve</CardTitle></CardHeader>
                      <CardContent>
                        <ul className="space-y-2">
                          {evaluation.areas_to_improve.map((a, i) => (
                            <li key={i} className="text-sm flex gap-2"><Target className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" /><span>{a}</span></li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  </div>
                  <Card>
                    <CardContent className="pt-6">
                      <p className="text-muted-foreground">{evaluation.overall_feedback}</p>
                    </CardContent>
                  </Card>
                </>
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>
    </DashboardLayout>
  );
}
