
-- 1. Insert admin role for stanleyvic13@gmail.com
INSERT INTO public.user_roles (user_id, role)
VALUES ('9bb7de65-eebb-4210-8075-aa4dd3604287', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- 2. Create the trigger that was never attached to auth.users
CREATE OR REPLACE TRIGGER on_auth_user_created_assign_admin
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_admin_on_signup();

-- 3. Create the trigger for profile creation (also missing)
CREATE OR REPLACE TRIGGER on_auth_user_created_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
