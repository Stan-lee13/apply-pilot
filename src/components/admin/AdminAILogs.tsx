import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Brain, Loader2 } from 'lucide-react';
import { useAdminAILogs } from '@/hooks/useAdmin';
import { useState } from 'react';

export default function AdminAILogs() {
  const { data: logs, isLoading } = useAdminAILogs();
  const [filter, setFilter] = useState('all');

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const allLogs = logs || [];
  const filtered = filter === 'all' ? allLogs : allLogs.filter((l: any) => l.function_name === filter);
  const functions = [...new Set(allLogs.map((l: any) => l.function_name))];

  const totalTokensIn = allLogs.reduce((s: number, l: any) => s + (l.tokens_in || 0), 0);
  const totalTokensOut = allLogs.reduce((s: number, l: any) => s + (l.tokens_out || 0), 0);
  const avgDuration = allLogs.length ? Math.round(allLogs.reduce((s: number, l: any) => s + (l.duration_ms || 0), 0) / allLogs.length) : 0;
  const errorRate = allLogs.length ? Math.round((allLogs.filter((l: any) => l.status === 'error').length / allLogs.length) * 100) : 0;

  const functionStats = functions.map(fn => {
    const fnLogs = allLogs.filter((l: any) => l.function_name === fn);
    return {
      name: fn as string,
      count: fnLogs.length,
      avgTokens: Math.round(fnLogs.reduce((s: number, l: any) => s + (l.tokens_in || 0) + (l.tokens_out || 0), 0) / fnLogs.length),
    };
  });

  const timeAgo = (ts: string) => {
    const diff = Date.now() - new Date(ts).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
    return `${Math.floor(mins / 1440)}d ago`;
  };

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-sm text-muted-foreground">Total Tokens In</p>
            <p className="text-2xl font-bold">{(totalTokensIn / 1000).toFixed(1)}k</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-sm text-muted-foreground">Total Tokens Out</p>
            <p className="text-2xl font-bold">{(totalTokensOut / 1000).toFixed(1)}k</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-sm text-muted-foreground">Avg Duration</p>
            <p className="text-2xl font-bold">{(avgDuration / 1000).toFixed(1)}s</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-sm text-muted-foreground">Error Rate</p>
            <p className="text-2xl font-bold">{errorRate}%</p>
          </CardContent>
        </Card>
      </div>

      {/* Function Usage */}
      {functionStats.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Brain className="h-5 w-5" /> AI Function Usage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {functionStats.map((f) => (
                <div key={f.name} className="p-3 bg-muted rounded-lg">
                  <p className="text-sm font-medium capitalize">{f.name.replace(/-/g, ' ')}</p>
                  <p className="text-xs text-muted-foreground">{f.count} calls • avg {f.avgTokens} tokens</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Log Feed */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Recent AI Calls</CardTitle>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Functions</SelectItem>
              {functions.map((f) => (
                <SelectItem key={f as string} value={f as string} className="capitalize">{(f as string).replace(/-/g, ' ')}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No AI logs yet. Use AI features to generate logs.</p>
          ) : (
            <div className="space-y-2">
              {filtered.map((log: any) => (
                <div key={log.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div className="flex items-center gap-3">
                    <Badge variant={log.status === 'success' ? 'default' : 'destructive'} className="text-xs">
                      {log.status}
                    </Badge>
                    <div>
                      <p className="text-sm font-medium capitalize">{log.function_name.replace(/-/g, ' ')}</p>
                      <p className="text-xs text-muted-foreground">
                        {log.tokens_in}→{log.tokens_out} tokens • {((log.duration_ms || 0) / 1000).toFixed(1)}s
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">{timeAgo(log.created_at)}</p>
                    {log.error && <p className="text-xs text-destructive">{log.error}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
