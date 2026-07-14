import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useAdminConnectorSettings, useAdminUpdateConnector, useAdminTriggerJobFetch } from '@/hooks/useAdmin';
import { Globe, RefreshCw, Loader2, Settings2 } from 'lucide-react';
import { toast } from 'sonner';

export default function AdminConnectors() {
  const { data: connectors, isLoading } = useAdminConnectorSettings();
  const updateConnector = useAdminUpdateConnector();
  const triggerFetch = useAdminTriggerJobFetch();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const allConnectors = connectors || [];
  const apiConnectors = allConnectors.filter((c: any) => c.connector_type === 'api');
  const scraperConnectors = allConnectors.filter((c: any) => c.connector_type === 'scraper');

  const toggleConnector = (id: string, currentEnabled: boolean) => {
    updateConnector.mutate(
      { id, enabled: !currentEnabled },
      {
        onSuccess: () => toast.success('Connector updated'),
        onError: () => toast.error('Failed to update connector'),
      }
    );
  };

  const handleTestConnector = async () => {
    toast.info('Triggering job fetch...');
    try {
      await triggerFetch.mutateAsync();
      toast.success('Job fetch completed');
    } catch {
      toast.error('Job fetch failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Trigger Fetch Button */}
      <div className="flex justify-end">
        <Button onClick={handleTestConnector} disabled={triggerFetch.isPending}>
          {triggerFetch.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCw className="h-4 w-4 mr-2" />}
          Trigger Job Fetch
        </Button>
      </div>

      {/* API Connectors */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Globe className="h-5 w-5" /> API Connectors
          </CardTitle>
          <CardDescription>Manage job board API connections</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {apiConnectors.map((c: any) => (
            <div key={c.id} className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div className="flex items-center gap-4">
                <Switch
                  checked={c.enabled}
                  onCheckedChange={() => toggleConnector(c.id, c.enabled)}
                  disabled={updateConnector.isPending}
                />
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-muted-foreground">Rate: {c.rate_limit} • Jobs: {c.job_count}</p>
                </div>
              </div>
              <Badge variant={c.status === 'active' ? 'default' : c.status === 'error' ? 'destructive' : 'secondary'}>
                {c.status}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Scraper Adapters */}
      {scraperConnectors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Settings2 className="h-5 w-5" /> Scraping Adapters
            </CardTitle>
            <CardDescription>Static page scrapers and crawlers</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {scraperConnectors.map((c: any) => (
              <div key={c.id} className="flex items-center justify-between p-4 bg-muted rounded-lg">
                <div className="flex items-center gap-4">
                  <Switch
                    checked={c.enabled}
                    onCheckedChange={() => toggleConnector(c.id, c.enabled)}
                    disabled={updateConnector.isPending}
                  />
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-muted-foreground">Rate: {c.rate_limit}</p>
                  </div>
                </div>
                <Badge variant={c.status === 'active' ? 'default' : 'secondary'}>{c.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
