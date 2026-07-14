import { useAdminApplications, useAdminDeleteApplication, useAdminUpdateApplicationStatus } from '@/hooks/useAdmin';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

const statuses = ['queued', 'approved', 'submitted', 'response_received', 'interview', 'rejected', 'withdrawn'];

export default function AdminApplications() {
  const { data: apps, isLoading } = useAdminApplications();
  const deleteApp = useAdminDeleteApplication();
  const updateStatus = useAdminUpdateApplicationStatus();

  const handleDelete = async (id: string) => {
    try {
      await deleteApp.mutateAsync(id);
      toast.success('Application deleted');
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await updateStatus.mutateAsync({ id, status });
      toast.success('Status updated');
    } catch {
      toast.error('Failed to update status');
    }
  };

  if (isLoading) return <p className="text-muted-foreground">Loading applications...</p>;

  return (
    <Card>
      <CardHeader>
        <CardTitle>All Applications ({apps?.length || 0})</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Confidence</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead className="w-[80px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {apps?.map((app: any) => (
              <TableRow key={app.id}>
                <TableCell className="font-medium max-w-[180px] truncate">{app.job?.title || '—'}</TableCell>
                <TableCell>{app.job?.company || '—'}</TableCell>
                <TableCell>
                  <Select defaultValue={app.status} onValueChange={(v) => handleStatusChange(app.id, v)}>
                    <SelectTrigger className="w-[140px] h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {statuses.map((s) => (
                        <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>{app.confidence_level != null ? `${Math.round(app.confidence_level * 100)}%` : '—'}</TableCell>
                <TableCell>{format(new Date(app.created_at), 'MMM d, yyyy')}</TableCell>
                <TableCell>{app.submitted_at ? format(new Date(app.submitted_at), 'MMM d, yyyy') : '—'}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(app.id)}>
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
