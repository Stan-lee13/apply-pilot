import { useAdminResumes } from '@/hooks/useAdmin';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ExternalLink } from 'lucide-react';
import { format } from 'date-fns';

export default function AdminResumes() {
  const { data: resumes, isLoading } = useAdminResumes();

  if (isLoading) return <p className="text-muted-foreground">Loading resumes...</p>;

  return (
    <Card>
      <CardHeader>
        <CardTitle>All Resumes ({resumes?.length || 0})</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>File Name</TableHead>
              <TableHead>Skills</TableHead>
              <TableHead>Primary</TableHead>
              <TableHead>Confidence</TableHead>
              <TableHead>Uploaded</TableHead>
              <TableHead>Link</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {resumes?.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.file_name}</TableCell>
                <TableCell className="max-w-[200px] truncate">
                  {r.skills?.slice(0, 5).join(', ') || '—'}
                </TableCell>
                <TableCell>
                  {r.is_primary ? <Badge>Primary</Badge> : <Badge variant="secondary">No</Badge>}
                </TableCell>
                <TableCell>{r.confidence_score != null ? `${Math.round(Number(r.confidence_score) * 100)}%` : '—'}</TableCell>
                <TableCell>{format(new Date(r.created_at), 'MMM d, yyyy')}</TableCell>
                <TableCell>
                  <a href={r.file_url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                  </a>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
