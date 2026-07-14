import { useNavigate } from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useProfile } from '@/hooks/useProfile';
import { usePrimaryResume } from '@/hooks/useResumes';
import { useJobMatches } from '@/hooks/useJobs';
import { useQueuedApplications, useSubmittedApplications } from '@/hooks/useApplications';
import QuotaCard from '@/components/QuotaCard';
import { useAutoJobEngine } from '@/hooks/useAutoJobEngine';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { 
  FileText, 
  Briefcase, 
  ClipboardList, 
  Send, 
  ArrowRight,
  CheckCircle2,
  Circle,
  Upload,
  Loader2
} from 'lucide-react';

export default function Dashboard() {
  const navigate = useNavigate();
  const { data: profile } = useProfile();
  const { data: primaryResume } = usePrimaryResume();
  const { data: jobMatches } = useJobMatches();
  const { data: queuedApps } = useQueuedApplications();
  const { data: submittedApps } = useSubmittedApplications();
  
  // Auto-trigger job matching when profile + resume are ready
  const { isRunning: isAutoJobRunning } = useAutoJobEngine();

  // Calculate onboarding progress
  const steps = [
    { label: 'Upload Resume', completed: !!primaryResume, path: '/resume' },
    { label: 'Complete Profile', completed: !!profile?.full_name && !!profile?.phone, path: '/profile' },
    { label: 'Set Preferences', completed: true, path: '/profile' }, // Default preferences exist
    { label: 'Review Matches', completed: (jobMatches?.length || 0) > 0 || isAutoJobRunning, path: '/jobs' },
  ];
  const completedSteps = steps.filter((s) => s.completed).length;
  const progress = (completedSteps / steps.length) * 100;

  const stats = [
    { 
      label: 'Job Matches', 
      value: jobMatches?.length || 0, 
      icon: Briefcase, 
      path: '/jobs',
      color: 'text-blue-500'
    },
    { 
      label: 'Queued Applications', 
      value: queuedApps?.length || 0, 
      icon: ClipboardList, 
      path: '/queue',
      color: 'text-amber-500'
    },
    { 
      label: 'Submitted', 
      value: submittedApps?.length || 0, 
      icon: Send, 
      path: '/applications',
      color: 'text-green-500'
    },
    { 
      label: 'Resumes', 
      value: primaryResume ? 1 : 0, 
      icon: FileText, 
      path: '/resume',
      color: 'text-purple-500'
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Welcome Section */}
        <div>
          <h1 className="text-3xl font-bold">
            Welcome back{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}!
          </h1>
          <p className="text-muted-foreground mt-1">
            Here's your application overview
          </p>
        </div>

        <QuotaCard />

        {(() => {
          const reviewCount = (queuedApps || []).filter((a) => a.status === 'awaiting_user_review').length;
          if (reviewCount === 0) return null;
          return (
            <Card className="border-primary/40 bg-primary/5 cursor-pointer hover:bg-primary/10 transition-colors"
              onClick={() => navigate('/queue?tab=review')}>
              <CardContent className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <ClipboardList className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold">Awaiting your review ({reviewCount})</p>
                    <p className="text-sm text-muted-foreground">Auto-Apply drafted these — approve to send.</p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-muted-foreground" />
              </CardContent>
            </Card>
          );
        })()}

        {/* Onboarding Progress */}
        {progress < 100 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Get Started</CardTitle>
              <CardDescription>
                Complete these steps to start receiving job matches
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Progress value={progress} className="h-2" />
              <div className="grid gap-2">
                {steps.map((step, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 cursor-pointer"
                    onClick={() => navigate(step.path)}
                  >
                    <div className="flex items-center gap-3">
                      {step.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-green-500" />
                      ) : (
                        <Circle className="h-5 w-5 text-muted-foreground" />
                      )}
                      <span className={step.completed ? 'text-muted-foreground' : ''}>
                        {step.label}
                      </span>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Stats Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <Card 
              key={stat.label} 
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate(stat.path)}
            >
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.label}</p>
                    <p className="text-3xl font-bold">{stat.value}</p>
                  </div>
                  <stat.icon className={`h-8 w-8 ${stat.color}`} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Resume Section */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Resume
              </CardTitle>
            </CardHeader>
            <CardContent>
              {primaryResume ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div className="flex items-center gap-3">
                      <FileText className="h-8 w-8 text-primary" />
                      <div>
                        <p className="font-medium">{primaryResume.file_name}</p>
                        <p className="text-sm text-muted-foreground">Primary Resume</p>
                      </div>
                    </div>
                    <Badge variant="secondary">Active</Badge>
                  </div>
                  <Button variant="outline" className="w-full" onClick={() => navigate('/resume')}>
                    Manage Resumes
                  </Button>
                </div>
              ) : (
                <div className="text-center py-6">
                  <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                  <p className="text-muted-foreground mb-4">No resume uploaded yet</p>
                  <Button onClick={() => navigate('/resume')}>
                    Upload Resume
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Application Queue Preview */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <ClipboardList className="h-5 w-5" />
                Application Queue
              </CardTitle>
              <CardDescription>
                Applications ready for your review
              </CardDescription>
            </CardHeader>
            <CardContent>
              {(queuedApps?.length || 0) > 0 ? (
                <div className="space-y-3">
                  {queuedApps?.slice(0, 3).map((app) => (
                    <div key={app.id} className="flex items-center justify-between p-2 bg-muted rounded-lg">
                      <div>
                        <p className="font-medium">{app.job?.title || 'Unknown Position'}</p>
                        <p className="text-sm text-muted-foreground">{app.job?.company || 'Unknown Company'}</p>
                      </div>
                      <Badge>Ready</Badge>
                    </div>
                  ))}
                  <Button variant="outline" className="w-full" onClick={() => navigate('/queue')}>
                    View All ({queuedApps?.length})
                  </Button>
                </div>
              ) : (
                <div className="text-center py-6">
                  <ClipboardList className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                  <p className="text-muted-foreground mb-4">No applications in queue</p>
                  <Button variant="outline" onClick={() => navigate('/jobs')}>
                    Browse Job Matches
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
