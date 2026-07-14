CREATE OR REPLACE FUNCTION public.get_user_quota(_user_id uuid)
 RETURNS TABLE(tier text, ai_calls_used integer, ai_calls_limit integer, applications_used integer, applications_limit integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    p.subscription_tier::text AS tier,
    (SELECT COUNT(*)::int FROM public.ai_logs WHERE user_id = _user_id AND created_at > now() - interval '1 day') AS ai_calls_used,
    pl.ai_calls_per_day AS ai_calls_limit,
    (SELECT COUNT(*)::int FROM public.applications
       WHERE user_id = _user_id
         AND created_at > now() - interval '1 day'
         AND status IN ('submitted','approved')) AS applications_used,
    pl.applications_per_day AS applications_limit
  FROM public.profiles p
  LEFT JOIN public.plans pl ON pl.id = p.subscription_tier::text
  WHERE p.user_id = _user_id;
$function$;