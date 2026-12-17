-- 0002_rls_policies.sql
-- Row Level Security policies and authorization helpers

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    AND EXISTS (
      SELECT 1
      FROM public.admin_users au
      WHERE au.user_id = auth.uid()
    );
$$;

CREATE OR REPLACE FUNCTION public.is_game_admin(p_game_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.is_admin()
    AND EXISTS (
      SELECT 1
      FROM public.games g
      WHERE g.id = p_game_id
        AND g.created_by = auth.uid()
    );
$$;

CREATE OR REPLACE FUNCTION public.is_game_participant(p_game_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.players p
      WHERE p.game_id = p_game_id
        AND p.auth_user_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_game_admin(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_game_participant(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_game_admin(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_game_participant(uuid) TO authenticated;

-- Enable RLS on all tables
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signature_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_results ENABLE ROW LEVEL SECURITY;

-- Force all mutations through SECURITY DEFINER RPC functions
REVOKE INSERT, UPDATE, DELETE ON
  public.admin_users,
  public.games,
  public.questions,
  public.players,
  public.signature_requests,
  public.signatures,
  public.game_results
FROM anon, authenticated;

GRANT SELECT ON public.admin_users TO authenticated;
GRANT SELECT ON public.games TO anon, authenticated;
GRANT SELECT ON public.questions TO authenticated;
GRANT SELECT ON public.players TO authenticated;
GRANT SELECT ON public.signature_requests TO authenticated;
GRANT SELECT ON public.signatures TO authenticated;
GRANT SELECT ON public.game_results TO anon, authenticated;

-- admin_users: admins can verify their own membership
CREATE POLICY admin_users_select_self
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- games: public once in lobby/running/ended; draft visible only to owning admin
CREATE POLICY games_select_public_or_admin
  ON public.games
  FOR SELECT
  TO anon, authenticated
  USING (
    status IN ('lobby', 'running', 'ended')
    OR public.is_game_admin(id)
  );

-- questions: visible to participants once running/ended, or to owning admin anytime
CREATE POLICY questions_select_participant_or_admin
  ON public.questions
  FOR SELECT
  TO authenticated
  USING (
    public.is_game_admin(game_id)
    OR (
      public.is_game_participant(game_id)
      AND EXISTS (
        SELECT 1
        FROM public.games g
        WHERE g.id = game_id
          AND g.status IN ('running', 'ended')
      )
    )
  );

-- players: STRICT PRIVACY — participants can only read their own row; admin sees all rows for their game
CREATE POLICY players_select_self_or_admin
  ON public.players
  FOR SELECT
  TO authenticated
  USING (
    auth_user_id = auth.uid()
    OR public.is_game_admin(game_id)
  );

-- signature_requests: visible only to owner, signer, or owning admin
CREATE POLICY signature_requests_select_involved_or_admin
  ON public.signature_requests
  FOR SELECT
  TO authenticated
  USING (
    public.is_game_admin(game_id)
    OR EXISTS (
      SELECT 1
      FROM public.players p
      WHERE p.auth_user_id = auth.uid()
        AND p.id IN (owner_player_id, signer_player_id)
    )
  );

-- signatures: visible only to card owner or owning admin
CREATE POLICY signatures_select_owner_or_admin
  ON public.signatures
  FOR SELECT
  TO authenticated
  USING (
    public.is_game_admin(game_id)
    OR EXISTS (
      SELECT 1
      FROM public.players p
      WHERE p.auth_user_id = auth.uid()
        AND p.id = owner_player_id
    )
  );

-- game_results: contains NO display_name; visible to participants, admin, or anyone after game ends
CREATE POLICY game_results_select_public_or_participant
  ON public.game_results
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_game_admin(game_id)
    OR public.is_game_participant(game_id)
    OR EXISTS (
      SELECT 1
      FROM public.games g
      WHERE g.id = game_id
        AND g.status = 'ended'
    )
  );
