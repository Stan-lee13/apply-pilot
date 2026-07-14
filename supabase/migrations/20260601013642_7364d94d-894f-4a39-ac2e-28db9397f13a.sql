-- Lower default auto-apply threshold so users get matches with fewer profile inputs
ALTER TABLE public.profiles ALTER COLUMN auto_apply_min_score SET DEFAULT 60;
UPDATE public.profiles SET auto_apply_min_score = 60 WHERE auto_apply_min_score = 75;