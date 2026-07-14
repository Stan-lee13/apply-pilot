import DashboardLayout from '@/components/layout/DashboardLayout';
import { useProfile, useUpdateProfile } from '@/hooks/useProfile';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { 
  Settings as SettingsIcon, 
  Crown,
  CreditCard,
  Bell,
  Shield,
  Loader2
} from 'lucide-react';
import { AutomationSettings } from '@/components/AutomationSettings';

export default function Settings() {
  const { user } = useAuth();
  const { data: profile, isLoading } = useProfile();
  const { toast } = useToast();

  const handleUpgrade = () => {
    toast({
      title: 'Coming soon!',
      description: 'Pro subscriptions will be available soon at $1/month',
    });
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-3xl font-bold">Settings</h1>
          <p className="text-muted-foreground mt-1">
            Manage your account settings and preferences
          </p>
        </div>

        <AutomationSettings />

        {/* Subscription */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5" />
              Subscription
            </CardTitle>
            <CardDescription>
              Manage your subscription plan
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold capitalize">{profile?.subscription_tier || 'Free'} Plan</span>
                  {profile?.subscription_tier === 'pro' && (
                    <Badge className="bg-gradient-to-r from-yellow-500 to-amber-500">
                      <Crown className="h-3 w-3 mr-1" />
                      Pro
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {profile?.subscription_tier === 'pro'
                    ? 'Unlimited applications, no ads, priority processing'
                    : 'Limited job matches, ads enabled, basic features'}
                </p>
              </div>
              {profile?.subscription_tier !== 'pro' && (
                <Button onClick={handleUpgrade}>
                  Upgrade to Pro
                </Button>
              )}
            </div>

            {/* Feature Comparison */}
            <div className="grid gap-4 sm:grid-cols-2 mt-6">
              <div className="p-4 border rounded-lg">
                <h4 className="font-semibold mb-3">Free Plan</h4>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>• Limited job matches per day</li>
                  <li>• Limited queued applications</li>
                  <li>• Standard processing speed</li>
                  <li>• Ads visible</li>
                </ul>
              </div>
              <div className="p-4 border border-primary rounded-lg bg-primary/5">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-semibold">Pro Plan</h4>
                  <Badge variant="secondary">$1/month</Badge>
                </div>
                <ul className="space-y-2 text-sm">
                  <li className="text-green-600">✓ Unlimited job matches</li>
                  <li className="text-green-600">✓ Unlimited applications</li>
                  <li className="text-green-600">✓ Priority processing</li>
                  <li className="text-green-600">✓ Advanced tailoring</li>
                  <li className="text-green-600">✓ No ads</li>
                  <li className="text-green-600">✓ Email automation</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Account */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Account
            </CardTitle>
            <CardDescription>
              Your account information
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Email</label>
              <p className="text-muted-foreground">{user?.email}</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Account Created</label>
              <p className="text-muted-foreground">
                {user?.created_at ? new Date(user.created_at).toLocaleDateString() : 'Unknown'}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Browser Extension */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SettingsIcon className="h-5 w-5" />
              Browser Extension
            </CardTitle>
            <CardDescription>Save jobs from any site to your ApplyPilot pipeline.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              onClick={() => {
                fetch("/applypilot-extension.zip")
                  .then((r) => r.ok ? r.blob() : Promise.reject(new Error("Download failed")))
                  .then((blob) => {
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(blob);
                    a.download = "applypilot-extension.zip";
                    a.click();
                    URL.revokeObjectURL(a.href);
                  })
                  .catch((e) => toast({ title: "Download failed", description: e.message, variant: "destructive" }));
              }}
            >
              Download Chrome Extension
            </Button>
            <p className="text-xs text-muted-foreground mt-3">
              Unzip → open <code>chrome://extensions</code> → enable Developer mode → "Load unpacked".
            </p>
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notifications
            </CardTitle>
            <CardDescription>
              Configure your notification preferences
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-sm">
              Real-time in-app notifications are enabled. Email digests coming soon.
            </p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
