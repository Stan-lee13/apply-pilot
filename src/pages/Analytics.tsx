import DashboardLayout from '@/components/layout/DashboardLayout';
import { useJobMatches } from '@/hooks/useJobs';
import { useQueuedApplications, useSubmittedApplications } from '@/hooks/useApplications';
import { usePrimaryResume } from '@/hooks/useResumes';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import {
  BarChart3, TrendingUp, Target, CheckCircle2,
  Briefcase, Send, FileText, Clock
} from 'lucide-react';

export default function Analytics() {
  const { data: matches } = useJobMatches();
  const { data: queuedApps } = useQueuedApplications();
  const { data: submittedApps } = useSubmittedApplications();
  const { data: resume } = usePrimaryResume();

  const totalMatches = matches?.length || 0;
  const totalQueued = queuedApps?.length || 0;
  const totalSubmitted = submittedApps?.length || 0;
  const totalApplications = totalQueued + totalSubmitted;

  // Match score distribution
  const scoreDistribution = {
    excellent: matches?.filter(m => m.match_score >= 80).length || 0,
    good: matches?.filter(m => m.match_score >= 60 && m.match_score < 80).length || 0,
    fair: matches?.filter(m => m.match_score >= 40 && m.match_score < 60).length || 0,
  };

  const avgScore = totalMatches > 0
    ? Math.round((matches?.reduce((sum, m) => sum + m.match_score, 0) || 0) / totalMatches)
    : 0;

  // Application status breakdown
  const statusBreakdown = submittedApps?.reduce((acc, app) => {
    acc[app.status] = (acc[app.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>) || {};

  // Automation metrics
  const automationSaved = {
    jobsSearched: totalMatches,
    applicationsGenerated: totalApplications,
    coverLettersWritten: [...(queuedApps || []), ...(submittedApps || [])].filter(a => a.cover_letter).length,
    hoursEstimatedSaved: Math.round((totalMatches * 0.5 + totalApplications * 2 + totalApplications * 1.5) * 10) / 10,
  };

  const stressReduction = Math.min(95, Math.round(
    (automationSaved.hoursEstimatedSaved > 0 ? 40 : 0) +
    (totalApplications > 0 ? 25 : 0) +
    (totalMatches > 5 ? 15 : 0) +
    (resume ? 15 : 0)
  ));

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Performance Analytics</h1>
          <p className="text-muted-foreground mt-1">Track your job search progress and automation impact</p>
        </div>

        {/* Key Metrics */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Job Matches</p>
                  <p className="text-3xl font-bold">{totalMatches}</p>
                </div>
                <Briefcase className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Avg Match Score</p>
                  <p className="text-3xl font-bold">{avgScore}%</p>
                </div>
                <Target className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Applications</p>
                  <p className="text-3xl font-bold">{totalApplications}</p>
                </div>
                <Send className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Hours Saved</p>
                  <p className="text-3xl font-bold">{automationSaved.hoursEstimatedSaved}</p>
                </div>
                <Clock className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Stress Reduction */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Stress Reduction Score
            </CardTitle>
            <CardDescription>Estimated reduction in job search effort through automation</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center mb-4">
              <p className="text-5xl font-bold text-primary">{stressReduction}%</p>
              <p className="text-muted-foreground">less manual effort</p>
            </div>
            <Progress value={stressReduction} className="h-4" />
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-2 bg-muted rounded">
                <p className="text-lg font-bold">{automationSaved.jobsSearched}</p>
                <p className="text-xs text-muted-foreground">Jobs Searched</p>
              </div>
              <div className="p-2 bg-muted rounded">
                <p className="text-lg font-bold">{automationSaved.applicationsGenerated}</p>
                <p className="text-xs text-muted-foreground">Drafts Generated</p>
              </div>
              <div className="p-2 bg-muted rounded">
                <p className="text-lg font-bold">{automationSaved.coverLettersWritten}</p>
                <p className="text-xs text-muted-foreground">Cover Letters</p>
              </div>
              <div className="p-2 bg-muted rounded">
                <p className="text-lg font-bold">{automationSaved.hoursEstimatedSaved}h</p>
                <p className="text-xs text-muted-foreground">Time Saved</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Match Score Distribution */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Match Score Distribution</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Excellent (80%+)</span>
                  <span className="font-medium">{scoreDistribution.excellent}</span>
                </div>
                <Progress value={totalMatches ? (scoreDistribution.excellent / totalMatches) * 100 : 0} className="h-2" />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Good (60-79%)</span>
                  <span className="font-medium">{scoreDistribution.good}</span>
                </div>
                <Progress value={totalMatches ? (scoreDistribution.good / totalMatches) * 100 : 0} className="h-2" />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Fair (40-59%)</span>
                  <span className="font-medium">{scoreDistribution.fair}</span>
                </div>
                <Progress value={totalMatches ? (scoreDistribution.fair / totalMatches) * 100 : 0} className="h-2" />
              </div>
            </CardContent>
          </Card>

          {/* Application Status */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Application Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-muted rounded-lg text-center">
                  <p className="text-2xl font-bold">{totalQueued}</p>
                  <p className="text-sm text-muted-foreground">In Queue</p>
                </div>
                {Object.entries(statusBreakdown).map(([status, count]) => (
                  <div key={status} className="p-3 bg-muted rounded-lg text-center">
                    <p className="text-2xl font-bold">{count}</p>
                    <p className="text-sm text-muted-foreground capitalize">{status.replace('_', ' ')}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Resume Strength */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Resume Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            {resume ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="p-4 bg-muted rounded-lg text-center">
                  <p className="text-2xl font-bold">{resume.skills?.length || 0}</p>
                  <p className="text-sm text-muted-foreground">Skills Parsed</p>
                </div>
                <div className="p-4 bg-muted rounded-lg text-center">
                  <p className="text-2xl font-bold">{resume.tools?.length || 0}</p>
                  <p className="text-sm text-muted-foreground">Tools Known</p>
                </div>
                <div className="p-4 bg-muted rounded-lg text-center">
                  <p className="text-2xl font-bold">{(resume.work_history as any[])?.length || 0}</p>
                  <p className="text-sm text-muted-foreground">Work Entries</p>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-6">Upload a resume to see insights</p>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
