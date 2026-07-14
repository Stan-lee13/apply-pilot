import { useAdminJobs, useAdminDeleteJob, useAdminTriggerJobFetch } from '@/hooks/useAdmin';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Trash2, RefreshCw, Loader2, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

export default function AdminJobs() {
  const { data: jobs, isLoading } = useAdminJobs();
  const deleteJob = useAdminDeleteJob();
  const triggerFetch = useAdminTriggerJobFetch();

  const handleDelete = async (id: string) => {
    try {
      await deleteJob.mutateAsync(id);
      toast.success('Job deleted');
    } catch {
      toast.error('Failed to delete job');
    }
  };

  const handleRefresh = async () => {
    try {
      await triggerFetch.mutateAsync();
      toast.success('Job fetch triggered');
    } catch {
      toast.error('Failed to trigger job fetch');
    }
  };

  if (isLoading) return <p className="text-muted-foreground">Loading jobs...</p>;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>All Jobs ({jobs?.length || 0})</CardTitle>
        <Button size="sm" onClick={handleRefresh} disabled={triggerFetch.isPending}>
          {triggerFetch.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          <span className="ml-2">Fetch New Jobs</span>
        </Button>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Posted</TableHead>
              <TableHead className="w-[80px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {jobs?.map((job) => (
              <TableRow key={job.id}>
                <TableCell className="font-medium max-w-[200px] truncate">
                  {job.application_url ? (
                    <a href={job.application_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 hover:underline">
                      {job.title} <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : job.title}
                </TableCell>
                <TableCell>{job.company}</TableCell>
                <TableCell>{job.location || '—'}</TableCell>
                <TableCell><Badge variant="outline">{job.source || '—'}</Badge></TableCell>
                <TableCell>{job.employment_type?.replace('_', ' ') || '—'}</TableCell>
                <TableCell>{job.posted_at ? format(new Date(job.posted_at), 'MMM d') : '—'}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(job.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
