-- 0004_advisor_hardening.sql
-- Address Supabase performance & security advisor findings:
-- 1. Wrap auth.uid() in (select auth.uid()) in RLS policies (auth_rls_initplan)
-- 2. Add covering indexes for foreign keys (unindexed_foreign_keys)
-- 3. Revoke default anon/authenticated EXECUTE grants on triggers, internal helpers, and authenticated-only RPCs

-- 1. RLS initplan optimization
DROP POLICY IF EXISTS admin_users_select_self ON public.admin_users;
CREATE POLICY admin_users_select_self
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS players_select_self_or_admin ON public.players;
CREATE POLICY players_select_self_or_admin
  ON public.players
  FOR SELECT
  TO authenticated
  USING (
    auth_user_id = (select auth.uid())
    OR public.is_game_admin(game_id)
  );

DROP POLICY IF EXISTS signature_requests_select_involved_or_admin ON public.signature_requests;
CREATE POLICY signature_requests_select_involved_or_admin
  ON public.signature_requests
  FOR SELECT
  TO authenticated
  USING (
    public.is_game_admin(game_id)
    OR EXISTS (
      SELECT 1
      FROM public.players p
      WHERE p.auth_user_id = (select auth.uid())
        AND p.id IN (owner_player_id, signer_player_id)
    )
  );

DROP POLICY IF EXISTS signatures_select_owner_or_admin ON public.signatures;
CREATE POLICY signatures_select_owner_or_admin
  ON public.signatures
  FOR SELECT
  TO authenticated
  USING (
    public.is_game_admin(game_id)
    OR EXISTS (
      SELECT 1
      FROM public.players p
      WHERE p.auth_user_id = (select auth.uid())
        AND p.id = owner_player_id
    )
  );

-- 2. Covering indexes for foreign keys
CREATE INDEX IF NOT EXISTS idx_game_results_player_id ON public.game_results(player_id);
CREATE INDEX IF NOT EXISTS idx_sig_req_question_id ON public.signature_requests(question_id);
CREATE INDEX IF NOT EXISTS idx_signatures_owner_player_id ON public.signatures(owner_player_id);
CREATE INDEX IF NOT EXISTS idx_signatures_question_id ON public.signatures(question_id);
CREATE INDEX IF NOT EXISTS idx_signatures_signer_player_id ON public.signatures(signer_player_id);

-- 3. Tighten explicit function EXECUTE grants (Supabase default privileges grant to anon/authenticated)
REVOKE ALL ON FUNCTION public.sync_game_participant_count() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_question_edit_after_start() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.count_completed_lines(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_player_code() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.is_game_participant(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_game(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_game_title(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.save_game_questions(uuid, text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.open_game_lobby(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.remove_player(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.start_game(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.end_game(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_game(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_signature_request(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.approve_signature_request(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reject_signature_request(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_signature_request(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_player_progress(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_admin_game_roster(uuid) FROM PUBLIC, anon;
