-- Phase 1: Profile auto-provisioning trigger, safe username lookup, and private storage buckets.

CREATE OR REPLACE FUNCTION app_private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  initial_name text;
BEGIN
  initial_name := COALESCE(
    NEW.raw_user_meta_data ->> 'full_name',
    NEW.raw_user_meta_data ->> 'name',
    ''
  );

  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, initial_name)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION app_private.handle_new_user();

-- Exact username lookup for adding contacts without exposing the full profiles table
CREATE OR REPLACE FUNCTION public.lookup_profile_by_username(target_username text)
RETURNS TABLE (
  id uuid,
  username text,
  display_name text,
  avatar_path text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id, p.username, p.display_name, p.avatar_path
  FROM public.profiles p
  WHERE p.username = lower(trim(target_username))
    AND p.id <> auth.uid()
    AND NOT app_private.is_blocked_between(p.id, auth.uid())
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.lookup_profile_by_username(text) TO authenticated;

-- Private storage buckets (10 MB limit, signed URLs only)
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES
  ('avatars', 'avatars', false, 10485760),
  ('chat-attachments', 'chat-attachments', false, 10485760)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit;

-- Avatars bucket policies: path format <user_id>/<filename>
CREATE POLICY avatars_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY avatars_update_own ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY avatars_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY avatars_select_authorized ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatars'
    AND app_private.can_view_profile(((storage.foldername(name))[1])::uuid, auth.uid())
  );

-- Chat attachments bucket policies: path format <conversation_id>/<filename>
CREATE POLICY chat_attachments_insert_member ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'chat-attachments'
    AND app_private.is_conversation_member(((storage.foldername(name))[1])::uuid, auth.uid())
  );

CREATE POLICY chat_attachments_select_member ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'chat-attachments'
    AND app_private.is_conversation_member(((storage.foldername(name))[1])::uuid, auth.uid())
  );
