import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useAdminErrorLogs } from '@/hooks/useAdmin';

export default function AdminErrorLogs() {
  const { data: logs, isLoading } = useAdminErrorLogs();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const all = logs || [];
  const last24h = all.filter((l: any) => Date.now() - new Date(l.created_at).getTime() < 86400000);
  const byFn = all.reduce((acc: Record<string, number>, l: any) => {
    acc[l.function_name] = (acc[l.function_name] || 0) + 1;
    return acc;
  }, {});

  const timeAgo = (ts: string) => {
    const diff = Date.now() - new Date(ts).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
    return `${Math.floor(mins / 1440)}d ago`;
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-sm text-muted-foreground">Total Errors</p>
            <p className="text-2xl font-bold">{all.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-sm text-muted-foreground">Last 24h</p>
            <p className="text-2xl font-bold">{last24h.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-sm text-muted-foreground">Affected Functions</p>
            <p className="text-2xl font-bold">{Object.keys(byFn).length}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" /> Recent Errors
          </CardTitle>
        </CardHeader>
        <CardContent>
          {all.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No errors logged. Healthy system!
            </p>
          ) : (
            <div className="space-y-2">
              {all.map((log: any) => (
                <div key={log.id} className="p-3 bg-muted rounded-lg space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="destructive" className="text-xs">{log.severity}</Badge>
                      <p className="text-sm font-medium capitalize">
                        {log.function_name.replace(/-/g, ' ')}
                      </p>
                    </div>
                    <p className="text-xs text-muted-foreground">{timeAgo(log.created_at)}</p>
                  </div>
                  <p className="text-sm text-destructive">{log.error_message}</p>
                  {log.error_stack && (
                    <details className="text-xs text-muted-foreground">
                      <summary className="cursor-pointer">Stack trace</summary>
                      <pre className="mt-1 whitespace-pre-wrap break-all">{log.error_stack}</pre>
                    </details>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
