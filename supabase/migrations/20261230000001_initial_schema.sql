-- Phase 1: Initial schema with strict Row Level Security on every table.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Non-exposed schema for security-definer RLS helpers
CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC;
GRANT USAGE ON SCHEMA app_private TO authenticated;

-- 1. Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE CHECK (username IS NULL OR username ~ '^[a-z0-9_]{3,30}$'),
  display_name text NOT NULL DEFAULT '',
  avatar_path text,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Contacts
CREATE TABLE public.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('pending', 'accepted', 'blocked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, contact_id),
  CHECK (owner_id <> contact_id)
);

CREATE INDEX idx_contacts_owner ON public.contacts (owner_id, status);
CREATE INDEX idx_contacts_contact ON public.contacts (contact_id, status);

-- 3. Conversations
CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('direct', 'group')),
  title text,
  direct_pair_key text UNIQUE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (type = 'direct' AND direct_pair_key IS NOT NULL)
    OR (type = 'group' AND direct_pair_key IS NULL)
  )
);

-- 4. Conversation members
CREATE TABLE public.conversation_members (
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  last_read_at timestamptz NOT NULL DEFAULT now(),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX idx_conversation_members_user ON public.conversation_members (user_id, conversation_id);

-- 5. Messages
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('text', 'image', 'file', 'call')),
  body text,
  reply_to uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  client_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  edited_at timestamptz,
  deleted_at timestamptz
);

CREATE INDEX idx_messages_conversation_created_at
  ON public.messages (conversation_id, created_at DESC);

CREATE UNIQUE INDEX idx_messages_dedup
  ON public.messages (conversation_id, sender_id, client_id)
  WHERE client_id IS NOT NULL;

-- 6. Attachments
CREATE TABLE public.attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Calls
CREATE TABLE public.calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  room_name text NOT NULL UNIQUE,
  type text NOT NULL CHECK (type IN ('audio', 'video')),
  status text NOT NULL CHECK (status IN ('ringing', 'active', 'ended', 'missed', 'declined', 'cancelled')),
  started_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz,
  ended_at timestamptz
);

CREATE INDEX idx_calls_conversation ON public.calls (conversation_id, created_at DESC);

-- 8. Call participants
CREATE TABLE public.call_participants (
  call_id uuid NOT NULL REFERENCES public.calls(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('invited', 'joined', 'declined', 'missed', 'left')),
  joined_at timestamptz,
  left_at timestamptz,
  PRIMARY KEY (call_id, user_id)
);

-- 9. Meetings (guest links)
CREATE TABLE public.meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  host_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lobby_enabled boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 10. Push subscriptions
CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  device_label text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Security-definer helpers in app_private with fixed search_path
CREATE OR REPLACE FUNCTION app_private.is_conversation_member(conv_id uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members cm
    WHERE cm.conversation_id = conv_id
      AND cm.user_id = uid
  );
$$;

CREATE OR REPLACE FUNCTION app_private.is_conversation_owner(conv_id uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_members cm
    WHERE cm.conversation_id = conv_id
      AND cm.user_id = uid
      AND cm.role = 'owner'
  );
$$;

CREATE OR REPLACE FUNCTION app_private.is_blocked_between(user_a uuid, user_b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.contacts c
    WHERE c.status = 'blocked'
      AND (
        (c.owner_id = user_a AND c.contact_id = user_b)
        OR (c.owner_id = user_b AND c.contact_id = user_a)
      )
  );
$$;

CREATE OR REPLACE FUNCTION app_private.is_blocked_in_direct_conversation(conv_id uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversations conv
    JOIN public.conversation_members other_cm
      ON other_cm.conversation_id = conv.id
     AND other_cm.user_id <> uid
    WHERE conv.id = conv_id
      AND conv.type = 'direct'
      AND app_private.is_blocked_between(uid, other_cm.user_id)
  );
$$;

CREATE OR REPLACE FUNCTION app_private.can_view_profile(target_id uuid, viewer_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT target_id = viewer_id
    OR EXISTS (
      SELECT 1
      FROM public.contacts c
      WHERE (c.owner_id = viewer_id AND c.contact_id = target_id)
         OR (c.owner_id = target_id AND c.contact_id = viewer_id AND c.status <> 'blocked')
    )
    OR EXISTS (
      SELECT 1
      FROM public.conversation_members cm1
      JOIN public.conversation_members cm2
        ON cm1.conversation_id = cm2.conversation_id
      WHERE cm1.user_id = viewer_id
        AND cm2.user_id = target_id
    );
$$;

GRANT EXECUTE ON FUNCTION app_private.is_conversation_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_conversation_owner(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_blocked_between(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_blocked_in_direct_conversation(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.can_view_profile(uuid, uuid) TO authenticated;

-- Enable Row Level Security on every table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (app_private.can_view_profile(id, auth.uid()));

CREATE POLICY profiles_insert ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Contacts policies
CREATE POLICY contacts_select ON public.contacts
  FOR SELECT TO authenticated
  USING (
    owner_id = auth.uid()
    OR (contact_id = auth.uid() AND status <> 'blocked')
  );

CREATE POLICY contacts_insert ON public.contacts
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY contacts_update ON public.contacts
  FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR contact_id = auth.uid())
  WITH CHECK (owner_id = auth.uid() OR contact_id = auth.uid());

CREATE POLICY contacts_delete ON public.contacts
  FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

-- Conversations policies
CREATE POLICY conversations_select ON public.conversations
  FOR SELECT TO authenticated
  USING (
    created_by = auth.uid()
    OR app_private.is_conversation_member(id, auth.uid())
  );

CREATE POLICY conversations_insert ON public.conversations
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());

CREATE POLICY conversations_update ON public.conversations
  FOR UPDATE TO authenticated
  USING (app_private.is_conversation_owner(id, auth.uid()))
  WITH CHECK (app_private.is_conversation_owner(id, auth.uid()));

-- Conversation members policies
CREATE POLICY conversation_members_select ON public.conversation_members
  FOR SELECT TO authenticated
  USING (app_private.is_conversation_member(conversation_id, auth.uid()));

CREATE POLICY conversation_members_insert ON public.conversation_members
  FOR INSERT TO authenticated
  WITH CHECK (
    app_private.is_conversation_owner(conversation_id, auth.uid())
    OR (
      user_id = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.conversations c
        WHERE c.id = conversation_id AND c.created_by = auth.uid()
      )
    )
  );

CREATE POLICY conversation_members_update ON public.conversation_members
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR app_private.is_conversation_owner(conversation_id, auth.uid()))
  WITH CHECK (user_id = auth.uid() OR app_private.is_conversation_owner(conversation_id, auth.uid()));

CREATE POLICY conversation_members_delete ON public.conversation_members
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR app_private.is_conversation_owner(conversation_id, auth.uid()));

-- Messages policies (blocked users cannot message in direct conversations)
CREATE POLICY messages_select ON public.messages
  FOR SELECT TO authenticated
  USING (app_private.is_conversation_member(conversation_id, auth.uid()));

CREATE POLICY messages_insert ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND app_private.is_conversation_member(conversation_id, auth.uid())
    AND NOT app_private.is_blocked_in_direct_conversation(conversation_id, auth.uid())
  );

CREATE POLICY messages_update ON public.messages
  FOR UPDATE TO authenticated
  USING (sender_id = auth.uid())
  WITH CHECK (sender_id = auth.uid());

-- Attachments policies
CREATE POLICY attachments_select ON public.attachments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.messages m
      WHERE m.id = message_id
        AND app_private.is_conversation_member(m.conversation_id, auth.uid())
    )
  );

CREATE POLICY attachments_insert ON public.attachments
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.messages m
      WHERE m.id = message_id
        AND m.sender_id = auth.uid()
        AND app_private.is_conversation_member(m.conversation_id, auth.uid())
    )
  );

-- Calls policies
CREATE POLICY calls_select ON public.calls
  FOR SELECT TO authenticated
  USING (app_private.is_conversation_member(conversation_id, auth.uid()));

CREATE POLICY calls_insert ON public.calls
  FOR INSERT TO authenticated
  WITH CHECK (
    started_by = auth.uid()
    AND app_private.is_conversation_member(conversation_id, auth.uid())
    AND NOT app_private.is_blocked_in_direct_conversation(conversation_id, auth.uid())
  );

-- Call participants policies
CREATE POLICY call_participants_select ON public.call_participants
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.calls c
      WHERE c.id = call_id
        AND app_private.is_conversation_member(c.conversation_id, auth.uid())
    )
  );

-- Meetings policies (only host reads/manages their meetings directly; guests join via Edge Function)
CREATE POLICY meetings_select ON public.meetings
  FOR SELECT TO authenticated
  USING (host_id = auth.uid());

CREATE POLICY meetings_insert ON public.meetings
  FOR INSERT TO authenticated
  WITH CHECK (host_id = auth.uid());

CREATE POLICY meetings_update ON public.meetings
  FOR UPDATE TO authenticated
  USING (host_id = auth.uid())
  WITH CHECK (host_id = auth.uid());

CREATE POLICY meetings_delete ON public.meetings
  FOR DELETE TO authenticated
  USING (host_id = auth.uid());

-- Push subscriptions policies (strictly private to owner)
CREATE POLICY push_subscriptions_select ON public.push_subscriptions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY push_subscriptions_insert ON public.push_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY push_subscriptions_update ON public.push_subscriptions
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY push_subscriptions_delete ON public.push_subscriptions
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());
