import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useIsAdmin } from '@/hooks/useAdmin';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2 } from 'lucide-react';
import AdminOverview from '@/components/admin/AdminOverview';
import AdminUsers from '@/components/admin/AdminUsers';
import AdminJobs from '@/components/admin/AdminJobs';
import AdminApplications from '@/components/admin/AdminApplications';
import AdminResumes from '@/components/admin/AdminResumes';
import AdminConnectors from '@/components/admin/AdminConnectors';
import AdminAILogs from '@/components/admin/AdminAILogs';
import AdminFeatureFlags from '@/components/admin/AdminFeatureFlags';
import AdminErrorLogs from '@/components/admin/AdminErrorLogs';

export default function Admin() {
  const navigate = useNavigate();
  const { data: isAdmin, isLoading } = useIsAdmin();

  useEffect(() => {
    if (!isLoading && !isAdmin) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAdmin, isLoading, navigate]);

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </DashboardLayout>
    );
  }

  if (!isAdmin) return null;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Admin Control Panel</h1>
          <p className="text-muted-foreground mt-1">Full system control — jobs, users, AI, connectors, features</p>
        </div>

        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="flex flex-wrap h-auto gap-1">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="jobs">Jobs</TabsTrigger>
            <TabsTrigger value="applications">Applications</TabsTrigger>
            <TabsTrigger value="resumes">Resumes</TabsTrigger>
            <TabsTrigger value="connectors">Connectors</TabsTrigger>
            <TabsTrigger value="ai-logs">AI Logs</TabsTrigger>
            <TabsTrigger value="features">Features</TabsTrigger>
            <TabsTrigger value="errors">Errors</TabsTrigger>
          </TabsList>

          <TabsContent value="overview"><AdminOverview /></TabsContent>
          <TabsContent value="users"><AdminUsers /></TabsContent>
          <TabsContent value="jobs"><AdminJobs /></TabsContent>
          <TabsContent value="applications"><AdminApplications /></TabsContent>
          <TabsContent value="resumes"><AdminResumes /></TabsContent>
          <TabsContent value="connectors"><AdminConnectors /></TabsContent>
          <TabsContent value="ai-logs"><AdminAILogs /></TabsContent>
          <TabsContent value="features"><AdminFeatureFlags /></TabsContent>
          <TabsContent value="errors"><AdminErrorLogs /></TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
