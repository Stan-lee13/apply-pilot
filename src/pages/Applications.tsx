import DashboardLayout from '@/components/layout/DashboardLayout';
import { useSubmittedApplications } from '@/hooks/useApplications';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Send, 
  Building2,
  MapPin,
  Loader2,
  Clock,
  CheckCircle2,
  XCircle,
  MessageSquare,
  Calendar
} from 'lucide-react';
import { format } from 'date-fns';
import type { Enums } from '@/integrations/supabase/types';

type ApplicationStatus = Enums<'application_status'>;

const statusConfig: Record<ApplicationStatus, { label: string; icon: typeof CheckCircle2; className: string }> = {
  queued: { label: 'Queued', icon: Clock, className: 'bg-gray-100 text-gray-700' },
  awaiting_user_review: { label: 'Awaiting Review', icon: Clock, className: 'bg-amber-100 text-amber-700' },
  approved: { label: 'Approved', icon: CheckCircle2, className: 'bg-blue-100 text-blue-700' },
  submitted: { label: 'Submitted', icon: Send, className: 'bg-green-100 text-green-700' },
  response_received: { label: 'Response Received', icon: MessageSquare, className: 'bg-purple-100 text-purple-700' },
  interview: { label: 'Interview', icon: Calendar, className: 'bg-indigo-100 text-indigo-700' },
  rejected: { label: 'Rejected', icon: XCircle, className: 'bg-red-100 text-red-700' },
  withdrawn: { label: 'Withdrawn', icon: XCircle, className: 'bg-gray-100 text-gray-700' },
};

export default function Applications() {
  const { data: applications, isLoading } = useSubmittedApplications();

  const formatSalary = (min?: number | null, max?: number | null, unit?: string | null) => {
    if (!min && !max) return null;
    const unitLabel = unit === 'hourly' ? '/hr' : unit === 'monthly' ? '/mo' : '/yr';
    if (min && max) {
      return `$${min.toLocaleString()} - $${max.toLocaleString()}${unitLabel}`;
    }
    if (min) return `$${min.toLocaleString()}+${unitLabel}`;
    if (max) return `Up to $${max.toLocaleString()}${unitLabel}`;
    return null;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Submissions</h1>
          <p className="text-muted-foreground mt-1">
            Track the status of your submitted applications
          </p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (applications?.length || 0) === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Send className="h-16 w-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No submissions yet</h3>
              <p className="text-muted-foreground text-center max-w-md">
                Once you submit applications from your queue, they'll appear here for tracking.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {applications?.map((app) => {
              const job = app.job;
              if (!job) return null;

              const status = statusConfig[app.status];
              const StatusIcon = status.icon;

              return (
                <Card key={app.id}>
                  <CardContent className="p-6">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-start gap-3">
                          <div className="flex-1">
                            <h3 className="text-xl font-semibold">{job.title}</h3>
                            <div className="flex items-center gap-2 text-muted-foreground mt-1">
                              <Building2 className="h-4 w-4" />
                              <span>{job.company}</span>
                            </div>
                          </div>
                          <Badge className={status.className}>
                            <StatusIcon className="h-3 w-3 mr-1" />
                            {status.label}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap gap-3 mt-3">
                          {job.location && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <MapPin className="h-4 w-4" />
                              <span>{job.location}</span>
                            </div>
                          )}
                          {app.submitted_at && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Clock className="h-4 w-4" />
                              <span>Submitted {format(new Date(app.submitted_at), 'MMM d, yyyy')}</span>
                            </div>
                          )}
                        </div>

                        {app.notes && (
                          <p className="text-sm text-muted-foreground mt-3 p-2 bg-muted rounded">
                            {app.notes}
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Stats Summary */}
        {(applications?.length || 0) > 0 && (
          <Card>
            <CardContent className="p-6">
              <h3 className="font-semibold mb-4">Application Summary</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {Object.entries(
                  applications?.reduce((acc, app) => {
                    acc[app.status] = (acc[app.status] || 0) + 1;
                    return acc;
                  }, {} as Record<ApplicationStatus, number>) || {}
                ).map(([status, count]) => {
                  const config = statusConfig[status as ApplicationStatus];
                  const Icon = config.icon;
                  return (
                    <div key={status} className="text-center p-3 bg-muted rounded-lg">
                      <Icon className="h-6 w-6 mx-auto mb-2 text-muted-foreground" />
                      <p className="text-2xl font-bold">{count}</p>
                      <p className="text-sm text-muted-foreground">{config.label}</p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
