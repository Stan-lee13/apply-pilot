import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAdminUsers, useAdminJobs, useAdminApplications, useAdminResumes, useAdminJobMatches, useAdminTriggerJobFetch } from '@/hooks/useAdmin';
import { Users, Briefcase, Send, RefreshCw, Loader2, FileText, Target, Activity } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

export default function AdminOverview() {
  const { data: users } = useAdminUsers();
  const { data: jobs } = useAdminJobs();
  const { data: applications } = useAdminApplications();
  const { data: resumes } = useAdminResumes();
  const { data: matches } = useAdminJobMatches();
  const triggerFetch = useAdminTriggerJobFetch();

  const handleRefreshJobs = async () => {
    try {
      const result = await triggerFetch.mutateAsync();
      toast.success(`Job refresh complete: ${result?.inserted || 0} new, ${result?.updated || 0} updated`);
    } catch {
      toast.error('Failed to trigger job refresh');
    }
  };

  const stats = [
    { label: 'Total Users', value: users?.length || 0, icon: Users },
    { label: 'Total Jobs', value: jobs?.length || 0, icon: Briefcase },
    { label: 'Applications', value: applications?.length || 0, icon: Send },
    { label: 'Resumes', value: resumes?.length || 0, icon: FileText },
    { label: 'Job Matches', value: matches?.length || 0, icon: Target },
  ];

  const statusCounts = applications?.reduce((acc, app) => {
    acc[app.status] = (acc[app.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>) || {};

  // Job source distribution
  const sourceCounts = jobs?.reduce((acc, job) => {
    const src = job.source || 'unknown';
    acc[src] = (acc[src] || 0) + 1;
    return acc;
  }, {} as Record<string, number>) || {};

  // Recent activity
  const recentJobs = jobs?.slice(0, 5) || [];

  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{s.label}</p>
                  <p className="text-3xl font-bold">{s.value}</p>
                </div>
                <s.icon className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Application Status */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Application Status Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {Object.entries(statusCounts).map(([status, count]) => (
                <div key={status} className="p-3 bg-muted rounded-lg text-center">
                  <p className="text-2xl font-bold">{count}</p>
                  <p className="text-sm text-muted-foreground capitalize">{status.replace('_', ' ')}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Job Sources */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Job Sources</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(sourceCounts).sort((a, b) => b[1] - a[1]).map(([source, count]) => (
                <div key={source} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="capitalize">{source}</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${Math.min(100, (count / (jobs?.length || 1)) * 100)}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium w-8 text-right">{count}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Activity className="h-5 w-5" /> Quick Actions
          </CardTitle>
        </CardHeader>
        <CardContent className="flex gap-3 flex-wrap">
          <Button onClick={handleRefreshJobs} disabled={triggerFetch.isPending}>
            {triggerFetch.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            Refresh Jobs Now
          </Button>
        </CardContent>
      </Card>

      {/* Recent Jobs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Latest Ingested Jobs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {recentJobs.map((job) => (
              <div key={job.id} className="flex items-center justify-between p-2 bg-muted rounded-lg">
                <div className="truncate max-w-[60%]">
                  <p className="text-sm font-medium truncate">{job.title}</p>
                  <p className="text-xs text-muted-foreground">{job.company}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">{job.source}</Badge>
                  <Badge variant="secondary" className="text-xs capitalize">{job.work_location || '—'}</Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
