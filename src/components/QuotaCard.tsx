import { Crown, Zap } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { useQuota } from "@/hooks/useQuota";
import { Link } from "react-router-dom";

export default function QuotaCard() {
  const { data: q, isLoading } = useQuota();
  if (isLoading || !q) return null;

  const aiPct = Math.min(100, Math.round((q.ai_calls_used / Math.max(q.ai_calls_limit, 1)) * 100));
  const appPct = Math.min(100, Math.round((q.applications_used / Math.max(q.applications_limit, 1)) * 100));
  const isPro = q.tier === "pro";

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Zap className="h-4 w-4" /> Daily Usage
          {isPro && <Crown className="h-4 w-4 text-amber-500" />}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span>AI calls</span>
            <span className="text-muted-foreground">{q.ai_calls_used}/{q.ai_calls_limit}</span>
          </div>
          <Progress value={aiPct} />
        </div>
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span>Applications</span>
            <span className="text-muted-foreground">{q.applications_used}/{q.applications_limit}</span>
          </div>
          <Progress value={appPct} />
        </div>
        {!isPro && (aiPct >= 80 || appPct >= 80) && (
          <Button asChild size="sm" className="w-full">
            <Link to="/settings">Upgrade to Pro</Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
