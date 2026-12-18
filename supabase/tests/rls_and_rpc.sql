-- supabase/tests/rls_and_rpc.sql
-- Executable verification suite for PostgreSQL RLS policies and RPC functions (3x3 / 3 lines / 1 signer per board).
-- Run against a database with migrations 0001..0005 applied:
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
  v_p8_uid uuid := gen_random_uuid();
  v_late_uid uuid := gen_random_uuid();

  v_game_id uuid;
  v_res jsonb;
  v_p1_code text;
  v_p2_code text;
  v_p3_code text;
  v_p8_code text;
  v_p_codes text[];
  v_p_ids uuid[];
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
    (v_p8_uid,    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', NULL, true, now(), now()),
    (v_late_uid,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', NULL, true, now(), now());

  INSERT INTO public.admin_users (user_id) VALUES (v_admin_uid);

  -- 1. Non-admin cannot create a game
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;

  v_res := public.create_game('Unauthorized Game');
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'UNAUTHORIZED', 'Non-admin should not create game';

  -- 2. Admin creates game, saves 9 questions, opens lobby
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  SET LOCAL ROLE authenticated;

  v_res := public.create_game('Christmas Party Bingo 3x3');
  ASSERT (v_res->>'ok')::boolean = true, 'Admin should create game';
  v_game_id := (v_res->'data'->>'id')::uuid;

  -- Saving 10 questions rejected
  v_res := public.save_game_questions(v_game_id, ARRAY['Q1','Q2','Q3','Q4','Q5','Q6','Q7','Q8','Q9','Q10']);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'INVALID_INPUT', '3x3 board rejects > 9 questions';

  v_res := public.save_game_questions(v_game_id, ARRAY[
    'Q1','Q2','Q3','Q4','Q5','Q6','Q7','Q8','Q9'
  ]);
  ASSERT (v_res->>'ok')::boolean = true, 'Admin should save 9 questions';

  v_res := public.open_game_lobby(v_game_id);
  ASSERT (v_res->>'ok')::boolean = true AND (v_res->'data'->>'status') = 'lobby', 'Lobby should open';

  -- 3. Players join lobby, duplicate join is idempotent, privacy enforced
  v_uids := ARRAY[v_p1_uid, v_p2_uid, v_p3_uid, v_p4_uid, v_p5_uid, v_p6_uid, v_p7_uid, v_p8_uid];
  v_p_codes := ARRAY[]::text[];
  v_p_ids := ARRAY[]::uuid[];

  FOR v_idx IN 1..8 LOOP
    RESET ROLE;
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_uids[v_idx], 'role', 'authenticated', 'is_anonymous', true)::text, true);
    SET LOCAL ROLE authenticated;

    v_res := public.join_game(v_game_id, 'Participant ' || v_idx);
    ASSERT (v_res->>'ok')::boolean = true, 'Player should join lobby';
    ASSERT (v_res->'data'->>'player_code') ~ '^[0-9]{4}$', 'Generated player_code must be a 4-digit number';
    v_p_ids := array_append(v_p_ids, (v_res->'data'->>'id')::uuid);
    v_p_codes := array_append(v_p_codes, v_res->'data'->>'player_code');
  END LOOP;

  v_p1_code := v_p_codes[1];
  v_p2_code := v_p_codes[2];
  v_p3_code := v_p_codes[3];
  v_p8_code := v_p_codes[8];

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

  v_res := public.save_game_questions(v_game_id, ARRAY['X1','X2','X3','X4','X5','X6','X7','X8','X9']);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'GAME_ALREADY_STARTED', 'Questions must lock after start';

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_late_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.join_game(v_game_id, 'Late User');
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'GAME_ALREADY_STARTED', 'Late join must be rejected';

  -- Load question IDs
  RESET ROLE;
  SELECT array_agg(id ORDER BY position) INTO v_q_ids FROM public.questions WHERE game_id = v_game_id;

  -- 5. Signature security & social rule checks
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;

  -- Self-sign rejected
  v_res := public.create_signature_request(v_game_id, v_q_ids[1], v_p1_code);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'CANNOT_SIGN_OWN_CARD', 'Self-signing must fail';

  -- Invalid Player ID format rejected (letters) and unknown 4-digit code rejected
  v_res := public.create_signature_request(v_game_id, v_q_ids[1], 'ABCD');
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'INVALID_INPUT', 'Non-numeric code must fail';

  v_res := public.create_signature_request(v_game_id, v_q_ids[1], '0000');
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'PLAYER_NOT_FOUND', 'Unknown code must fail';

  -- Valid request from P1 to P2 includes display names
  v_res := public.create_signature_request(v_game_id, v_q_ids[1], v_p2_code);
  ASSERT (v_res->>'ok')::boolean = true
    AND v_res->'data'->>'owner_display_name' = 'Participant 1'
    AND v_res->'data'->>'signer_display_name' = 'Participant 2', 'Valid request should store display names';
  v_req_id := (v_res->'data'->>'id')::uuid;

  -- P3 cannot approve P2's request
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p3_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.approve_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'UNAUTHORIZED', 'Unauthorized approval must fail';

  -- P2 approves q1 on P1's card
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p2_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.approve_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = true
    AND v_res->'data'->'signature'->>'signer_display_name' = 'Participant 2', 'Signer approval should record signer_display_name';

  -- Re-approving same request fails
  v_res := public.approve_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'REQUEST_ALREADY_PROCESSED', 'Double approval must fail';

  -- P1 cannot ask P2 to sign a SECOND square (SIGNER_ALREADY_USED)
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.create_signature_request(v_game_id, v_q_ids[2], v_p2_code);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'SIGNER_ALREADY_USED', 'Same person cannot sign a second square on the same board';

  -- P2 CAN still ask P1 to sign one square on P2's board
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p2_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.create_signature_request(v_game_id, v_q_ids[1], v_p1_code);
  ASSERT (v_res->>'ok')::boolean = true, 'Reverse direction signing must be allowed';

  -- P1 cannot request another signature on already signed cell q1 from P3
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.create_signature_request(v_game_id, v_q_ids[1], v_p3_code);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'CELL_ALREADY_SIGNED', 'Completed cell cannot receive another signature';

  -- Rejecting a request leaves signatures unchanged
  v_res := public.create_signature_request(v_game_id, v_q_ids[2], v_p3_code);
  v_req_id := (v_res->'data'->>'id')::uuid;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p3_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.reject_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = true AND v_res->'data'->>'status' = 'rejected', 'Reject should succeed';

  -- Expired request test
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.create_signature_request(v_game_id, v_q_ids[2], v_p3_code);
  v_req_id := (v_res->'data'->>'id')::uuid;

  RESET ROLE;
  UPDATE public.signature_requests SET expires_at = now() - interval '1 second' WHERE id = v_req_id;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p3_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.approve_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'REQUEST_EXPIRED', 'Expired request cannot be approved';

  -- Cancel request: owner only
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.create_signature_request(v_game_id, v_q_ids[2], v_p3_code);
  v_req_id := (v_res->'data'->>'id')::uuid;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p3_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.cancel_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'UNAUTHORIZED', 'Non-owner cannot cancel';

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.cancel_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = true AND v_res->'data'->>'status' = 'cancelled', 'Owner can cancel';

  -- 6. Winner detection: 3 lines using 7 distinct signers (P2..P8) on positions 0,1,2,3,5,6,8 -> row-0, col-0, col-2
  RESET ROLE;
  INSERT INTO public.signatures (game_id, question_id, owner_player_id, signer_player_id, signer_player_code, signer_display_name)
  VALUES
    (v_game_id, v_q_ids[2], v_p_ids[1], v_p_ids[3], v_p_codes[3], 'Participant 3'),
    (v_game_id, v_q_ids[3], v_p_ids[1], v_p_ids[4], v_p_codes[4], 'Participant 4'),
    (v_game_id, v_q_ids[4], v_p_ids[1], v_p_ids[5], v_p_codes[5], 'Participant 5'),
    (v_game_id, v_q_ids[6], v_p_ids[1], v_p_ids[6], v_p_codes[6], 'Participant 6'),
    (v_game_id, v_q_ids[7], v_p_ids[1], v_p_ids[7], v_p_codes[7], 'Participant 7');

  -- P8 approves the 7th signature (q9 = pos 8) via RPC to reach 3 lines
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.create_signature_request(v_game_id, v_q_ids[9], v_p8_code);
  v_req_id := (v_res->'data'->>'id')::uuid;

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p8_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.approve_signature_request(v_req_id);
  ASSERT (v_res->>'ok')::boolean = true
    AND (v_res->'data'->>'completed_line_count')::integer = 3
    AND (v_res->'data'->>'is_winner')::boolean = true
    AND (v_res->'data'->>'rank')::integer = 1, 'First 3-line player gets rank 1';

  -- Leaderboard privacy check (player sees display_name IS NULL, admin sees real name)
  v_lb := public.get_game_leaderboard(v_game_id);
  ASSERT (v_lb->>'ok')::boolean = true, 'Participant can read leaderboard';
  ASSERT (v_lb->'data'->'entries'->0->>'display_name') IS NULL, 'Public leaderboard must hide display_name';

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  SET LOCAL ROLE authenticated;
  v_lb := public.get_game_leaderboard(v_game_id);
  ASSERT (v_lb->'data'->'entries'->0->>'display_name') = 'Participant 1', 'Admin leaderboard shows display_name';

  -- 7. End game rejects pending requests and blocks new requests
  v_res := public.end_game(v_game_id);
  ASSERT (v_res->>'ok')::boolean = true AND (v_res->'data'->'game'->>'status') = 'ended', 'Admin should end game';

  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_p1_uid, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  SET LOCAL ROLE authenticated;
  v_res := public.create_signature_request(v_game_id, v_q_ids[5], v_p2_code);
  ASSERT (v_res->>'ok')::boolean = false AND v_res->>'code' = 'GAME_ENDED', 'Cannot request signature after game ends';

  v_lb := public.get_game_leaderboard(v_game_id);
  ASSERT (v_lb->>'ok')::boolean = true, 'Leaderboard accessible after end';

  RAISE NOTICE 'All 3x3 SQL RLS and RPC assertions passed.';
END $$;

ROLLBACK;
