import { useAdminUsers } from '@/hooks/useAdmin';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';

export default function AdminUsers() {
  const { data: users, isLoading } = useAdminUsers();

  if (isLoading) return <p className="text-muted-foreground">Loading users...</p>;

  return (
    <Card>
      <CardHeader>
        <CardTitle>All Users ({users?.length || 0})</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Country</TableHead>
              <TableHead>Experience</TableHead>
              <TableHead>Tier</TableHead>
              <TableHead>Joined</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users?.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.full_name || '—'}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>{u.country || '—'}</TableCell>
                <TableCell>{u.years_of_experience != null ? `${u.years_of_experience}y` : '—'}</TableCell>
                <TableCell>
                  <Badge variant={u.subscription_tier === 'pro' ? 'default' : 'secondary'}>
                    {u.subscription_tier}
                  </Badge>
                </TableCell>
                <TableCell>{format(new Date(u.created_at), 'MMM d, yyyy')}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
