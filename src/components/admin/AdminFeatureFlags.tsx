import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Flag, Loader2 } from 'lucide-react';
import { useAdminFeatureFlags, useAdminUpdateFeatureFlag } from '@/hooks/useAdmin';
import { toast } from 'sonner';

export default function AdminFeatureFlags() {
  const { data: flags, isLoading } = useAdminFeatureFlags();
  const updateFlag = useAdminUpdateFeatureFlag();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const allFlags = flags || [];

  const toggle = (id: string, currentEnabled: boolean) => {
    updateFlag.mutate(
      { id, enabled: !currentEnabled },
      {
        onSuccess: () => toast.success('Feature flag updated'),
        onError: () => toast.error('Failed to update flag'),
      }
    );
  };

  const categories = ['core', 'ai', 'exclusive', 'experimental'] as const;
  const categoryLabels: Record<string, string> = {
    core: 'Core Features',
    ai: 'AI Tools',
    exclusive: 'Exclusive Features',
    experimental: 'Experimental',
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Flag className="h-5 w-5" /> Feature Flags
        </h2>
        <p className="text-sm text-muted-foreground">Enable or disable features across the platform</p>
      </div>

      {categories.map((cat) => {
        const catFlags = allFlags.filter((f: any) => f.category === cat);
        if (catFlags.length === 0) return null;
        return (
          <Card key={cat}>
            <CardHeader>
              <CardTitle className="text-lg">{categoryLabels[cat]}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {catFlags.map((flag: any) => (
                <div key={flag.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={flag.enabled}
                      onCheckedChange={() => toggle(flag.id, flag.enabled)}
                      disabled={updateFlag.isPending}
                    />
                    <div>
                      <p className="text-sm font-medium">{flag.name}</p>
                      <p className="text-xs text-muted-foreground">{flag.description}</p>
                    </div>
                  </div>
                  <Badge variant={flag.enabled ? 'default' : 'secondary'}>
                    {flag.enabled ? 'On' : 'Off'}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
