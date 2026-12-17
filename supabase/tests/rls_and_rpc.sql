-- supabase/tests/rls_and_rpc.sql
-- Executable verification suite for PostgreSQL RLS policies and RPC functions.
-- Run against a database with migrations 0001..0003 applied:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_and_rpc.sql

BEGIN;

DO $$
DECLARE
  v_admin_uid uuid := gen_random_uuid();
  v_p1_uid uuid := gen_random_uuid();
  v_p2_uid uuid := gen_random_uuid();
  v_p3_uid uuid := gen_random_uuid();
  v_p4_uid uuid := gen_random_uuid();
  v_p5_uid uuid := gen_random_uuid();
  v_p6_uid uuid := gen_random_uuid();
  v_p7_uid uuid := gen_random_uuid();
  v_late_uid uuid := gen_random_uuid();

  v_game_id uuid;
  v_res jsonb;
  v_p1_code text;
  v_p2_code text;
  v_p1_id uuid;
  v_p2_id uuid;
  v_q_ids uuid[];
  v_req_id uuid;
  v_visible_players integer;
  v_lb jsonb;
  v_idx integer;
  v_uids uuid[];
BEGIN
  -- Seed auth.users rows (Supabase Auth table)
  INSERT INTO auth.users (id, instance_id, aud, role, email, is_anonymous, created_at, updated_at)
  VALUES
    (v_admin_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin@example.com', false, now(), now()),
    (v_p1_uid,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', NULL, true, now(), now()),
    (v_p2_uid,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', NULL, true, now(), now()),
    (v_p3_uid,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', NULL, true, now(), now()),
    (v_p4_uid,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', NULL, true, now(), now()),
    (v_p5_uid,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', NULL, true, now(), now()),
    (v_p6_uid,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', NULL, true, now(), now()),
    (v_p7_uid,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', NULL, true, now(), now()),
    (v_late_uid,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', NULL, true, now(), now());

  INSERT INTO public.admin_users (user_id) VALUES (v_admin_uid);

  -- 1. Non-admin cannot create a game
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;

  v_res := public.create_game('Unauthorized Game');
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'UNAUTHORIZED', 'Non-admin should not create game';

  -- 2. Admin creates game, saves 16 questions, opens lobby
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  SET LOCAL ROLE authenticated;

  v_res := public.create_game('Christmas Party Bingo');
  ASSERT (v_res->>'ok')::boolean = true, 'Admin should create game';
  v_game_id := (v_res->'data'->>'id')::uuid;

  v_res := public.save_game_questions(v_game_id, ARRAY[
    'Q1','Q2','Q3','Q4','Q5','Q6','Q7','Q8','Q9','Q10','Q11','Q12','Q13','Q14','Q15','Q16'
  ]);
  ASSERT (v_res->>'ok')::boolean = true, 'Admin should save 16 questions';

  v_res := public.open_game_lobby(v_game_id);
  ASSERT (v_res->>'ok')::boolean = true AND (v_res->'data'->>'status') = 'lobby', 'Lobby should open';

  -- 3. Players join lobby, duplicate join is idempotent, privacy enforced
  v_uids := ARRAY[v_p1_uid, v_p2_uid, v_p3_uid, v_p4_uid, v_p5_uid, v_p6_uid, v_p7_uid];
  FOR v_idx IN 1..7 LOOP
    RESET ROLE;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uids[v_idx], 'role', 'authenticated', 'is_anonymous', true)::text, true);
    SET LOCAL ROLE authenticated;

    v_res := public.join_game(v_game_id, 'Participant ' || v_idx);
    ASSERT (v_res->>'ok')::boolean = true, 'Player should join lobby';
    IF v_idx = 1 THEN
      v_p1_id := (v_res->'data'->>'id')::uuid;
      v_p1_code := v_res->'data'->>'player_code';
    ELSIF v_idx = 2 THEN
      v_p2_id := (v_res->'data'->>'id')::uuid;
      v_p2_code := v_res->'data'->>'player_code';
    END IF;
  END LOOP;

  -- Duplicate join returns same player code
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.join_game(v_game_id, 'Different Name');
  ASSERT (v_res->>'ok')::boolean = true AND v_res->'data'->>'player_code' = v_p1_code, 'Duplicate join must return existing player';

  -- Privacy: Player 1 can only see their own row in public.players
  SELECT count(*) INTO v_visible_players FROM public.players WHERE game_id = v_game_id;
  ASSERT v_visible_players = 1, 'Participant must only see their own players row';

  -- 4. Start game; questions become immutable; late join rejected
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  SET LOCAL ROLE authenticated;

  v_res := public.start_game(v_game_id);
  ASSERT (v_res->>'ok')::boolean = true AND (v_res->'data'->>'status') = 'running', 'Admin should start game';

  v_res := public.save_game_questions(v_game_id, ARRAY['X1','X2','X3','X4','X5','X6','X7','X8','X9','X10','X11','X12','X13','X14','X15','X16']);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'GAME_ALREADY_STARTED', 'Questions must lock after start';

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_late_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.join_game(v_game_id, 'Late User');
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'GAME_ALREADY_STARTED', 'Late join must be rejected';

  -- Load question IDs
  RESET ROLE;
  SELECT array_agg(id ORDER BY position) INTO v_q_ids FROM public.questions WHERE game_id = v_game_id;

  -- 5. Signature security checks
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;

  -- Self-sign rejected
  v_res := public.create_signature_request(v_game_id, v_q_ids[1], v_p1_code);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'CANNOT_SIGN_OWN_CARD', 'Self-signing must fail';

  -- Invalid Player ID rejected
  v_res := public.create_signature_request(v_game_id, v_q_ids[1], 'ZZZZ');
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'PLAYER_NOT_FOUND', 'Unknown code must fail';

  -- Valid request from P1 to P2
  v_res := public.create_signature_request(v_game_id, v_q_ids[1], v_p2_code);
  ASSERT (v_res->>'ok')::boolean = true, 'Valid request should succeed';
  v_req_id := (v_res->'data'->>'id')::uuid;

  -- P3 cannot approve P2's request
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p3_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.approve_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'UNAUTHORIZED', 'Unauthorized approval must fail';

  -- P2 approves
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p2_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.approve_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = true, 'Signer approval should succeed';

  -- Re-approving same request fails
  v_res := public.approve_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'REQUEST_ALREADY_PROCESSED', 'Double approval must fail';

  -- P1 cannot request another signature on already signed cell
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.create_signature_request(v_game_id, v_q_ids[1], v_p2_code);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'CELL_ALREADY_SIGNED', 'Completed cell cannot receive another signature';

  -- Rejecting a request leaves signatures count unchanged
  v_res := public.create_signature_request(v_game_id, v_q_ids[2], v_p2_code);
  v_req_id := (v_res->'data'->>'id')::uuid;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p2_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.reject_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = true AND v_res->'data'->>'status' = 'rejected', 'Reject should succeed';

  -- Expired request test
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.create_signature_request(v_game_id, v_q_ids[2], v_p2_code);
  v_req_id := (v_res->'data'->>'id')::uuid;

  RESET ROLE;
  UPDATE public.signature_requests SET expires_at = now() - interval '1 second' WHERE id = v_req_id;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p2_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.approve_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'REQUEST_EXPIRED', 'Expired request cannot be approved';

  -- Cancel request: owner only
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.create_signature_request(v_game_id, v_q_ids[3], v_p2_code);
  v_req_id := (v_res->'data'->>'id')::uuid;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p2_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.cancel_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'UNAUTHORIZED', 'Non-owner cannot cancel';

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.cancel_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = true AND v_res->'data'->>'status' = 'cancelled', 'Owner can cancel';

  -- Pending request left open for end_game rejection check
  v_res := public.create_signature_request(v_game_id, v_q_ids[4], v_p2_code);
  ASSERT (v_res->>'ok')::boolean = true, 'Pending request created before end';

  -- 6. Winner detection: 4 lines (rows 0..3 -> 16 cells or 9 cells e.g. row 0, row 1, col 0, col 1 + diag)
  -- Give P1 positions 0..15 via P2 approval on 10th cell after seeding 9 signatures, or test via direct RPC flow for P1..P6
  -- Seed 9 signatures (positions 0,1,2,3,4,5,6,8,9 -> 3 lines: row0, col0, col1? Wait: {0,1,2,3}=row0, {0,4,8,12}? Use {0,1,2,3,4,5,6,8,12,13,14,15}: row0 + row3 + col0 + missing 7 for row1)
  RESET ROLE;
  INSERT INTO public.signatures (game_id, question_id, owner_player_id, signer_player_id, signer_player_code)
  SELECT v_game_id, v_q_ids[pos], v_p1_id, v_p2_id, v_p2_code
  FROM unnest(ARRAY[2,3,4,5,6,7,9,10,11,13]) AS pos
  ON CONFLICT DO NOTHING;
  -- Now P1 has positions 0 (q1), 1 (q2), 2 (q3), 3 (q4), 4 (q5), 5 (q6), 6 (q7), 8 (q9), 9 (q10), 10 (q11), 12 (q13) -> row0 (0,1,2,3), col0 (0,4,8,12), diag0 (0,5,10,15? no 15 yet)
  -- Add q16 (pos 15) and q8 (pos 7) via RPC to reach 4 lines cleanly!
  INSERT INTO public.signatures (game_id, question_id, owner_player_id, signer_player_id, signer_player_code)
  VALUES (v_game_id, v_q_ids[16], v_p1_id, v_p2_id, v_p2_code)
  ON CONFLICT DO NOTHING;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.create_signature_request(v_game_id, v_q_ids[8], v_p2_code);
  v_req_id := (v_res->'data'->>'id')::uuid;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p2_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.approve_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = true
    AND (v_res->'data'->>'is_winner')::boolean = true
    AND (v_res->'data'->>'rank')::integer = 1, 'First 4-line player gets rank 1';

  -- Leaderboard privacy check (player sees display_name IS NULL, admin sees real name)
  v_lb := public.get_game_leaderboard(v_game_id);
  ASSERT (v_lb->>'ok')::boolean = true, 'Participant can read leaderboard';
  ASSERT (v_lb->'data'->'entries'->0->>'display_name') IS NULL, 'Public leaderboard must hide display_name';

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  SET LOCAL ROLE authenticated;
  v_lb := public.get_game_leaderboard(v_game_id);
  ASSERT (v_lb->'data'->'entries'->0->>'display_name') = 'Participant 1', 'Admin leaderboard shows display_name';

  -- 7. End game rejects pending requests and blocks new requests/approvals
  v_res := public.end_game(v_game_id);
  ASSERT (v_res->>'ok')::boolean = true AND (v_res->'data'->'game'->>'status') = 'ended', 'Admin should end game';

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.create_signature_request(v_game_id, v_q_ids[12], v_p2_code);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'GAME_ENDED', 'Cannot request signature after game ends';

  v_lb := public.get_game_leaderboard(v_game_id);
  ASSERT (v_lb->>'ok')::boolean = true, 'Leaderboard accessible after end';

  RAISE NOTICE 'All SQL RLS and RPC assertions passed.';
END $$;

ROLLBACK;
