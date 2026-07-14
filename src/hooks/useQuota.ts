import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface Quota {
  tier: string;
  ai_calls_used: number;
  ai_calls_limit: number;
  applications_used: number;
  applications_limit: number;
}

export function useQuota() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["quota", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Quota | null> => {
      const { data, error } = await supabase.rpc("get_user_quota" as any, {
        _user_id: user!.id,
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      return (row as Quota) ?? null;
    },
    refetchInterval: 60_000,
  });
}
