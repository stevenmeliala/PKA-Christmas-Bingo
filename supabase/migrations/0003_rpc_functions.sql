-- 0003_rpc_functions.sql
-- Secure PostgreSQL RPC functions for game lifecycle, signatures, progress, and leaderboard

-- Internal helper: count unique completed Bingo lines (0..10) from signatures
CREATE OR REPLACE FUNCTION public.count_completed_lines(
  p_game_id uuid,
  p_owner_player_id uuid
)
RETURNS smallint
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_positions smallint[];
  v_line smallint[];
  v_lines smallint[][] := ARRAY[
    ARRAY[0, 1, 2, 3]::smallint[],
    ARRAY[4, 5, 6, 7]::smallint[],
    ARRAY[8, 9, 10, 11]::smallint[],
    ARRAY[12, 13, 14, 15]::smallint[],
    ARRAY[0, 4, 8, 12]::smallint[],
    ARRAY[1, 5, 9, 13]::smallint[],
    ARRAY[2, 6, 10, 14]::smallint[],
    ARRAY[3, 7, 11, 15]::smallint[],
    ARRAY[0, 5, 10, 15]::smallint[],
    ARRAY[3, 6, 9, 12]::smallint[]
  ];
  v_count smallint := 0;
BEGIN
  SELECT COALESCE(array_agg(q.position ORDER BY q.position), ARRAY[]::smallint[])
  INTO v_positions
  FROM public.signatures s
  JOIN public.questions q ON q.id = s.question_id
  WHERE s.game_id = p_game_id
    AND s.owner_player_id = p_owner_player_id;

  FOREACH v_line SLICE 1 IN ARRAY v_lines LOOP
    IF v_positions @> v_line THEN
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.count_completed_lines(uuid, uuid) FROM PUBLIC;

-- Internal helper: generate a random 4-char unambiguous Player ID
CREATE OR REPLACE FUNCTION public.generate_player_code()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_len constant integer := 31;
  v_bytes bytea := extensions.gen_random_bytes(4);
  v_code text := '';
  v_i integer;
  v_idx integer;
BEGIN
  FOR v_i IN 0..3 LOOP
    v_idx := (get_byte(v_bytes, v_i) % v_len) + 1;
    v_code := v_code || substr(v_alphabet, v_idx, 1);
  END LOOP;
  RETURN v_code;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_player_code() FROM PUBLIC;

-- 1. create_game
CREATE OR REPLACE FUNCTION public.create_game(p_title text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_title text;
  v_game public.games%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Admin authentication required.');
  END IF;

  v_title := regexp_replace(trim(COALESCE(p_title, '')), '\s+', ' ', 'g');
  IF char_length(v_title) < 1 OR char_length(v_title) > 100 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'Game title must be between 1 and 100 characters.');
  END IF;

  INSERT INTO public.games (title, status, created_by)
  VALUES (v_title, 'draft', auth.uid())
  RETURNING * INTO v_game;

  RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_game));
END;
$$;

-- 2. update_game_title
CREATE OR REPLACE FUNCTION public.update_game_title(p_game_id uuid, p_title text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_title text;
  v_game public.games%ROWTYPE;
BEGIN
  IF NOT public.is_game_admin(p_game_id) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Only the game administrator can rename this game.');
  END IF;

  v_title := regexp_replace(trim(COALESCE(p_title, '')), '\s+', ' ', 'g');
  IF char_length(v_title) < 1 OR char_length(v_title) > 100 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'Game title must be between 1 and 100 characters.');
  END IF;

  SELECT * INTO v_game
  FROM public.games
  WHERE id = p_game_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_FOUND', 'message', 'Game not found.');
  END IF;

  IF v_game.status NOT IN ('draft', 'lobby') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_ALREADY_STARTED', 'message', 'Game title cannot be changed after starting.');
  END IF;

  UPDATE public.games
  SET title = v_title
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_game));
END;
$$;

-- 3. save_game_questions
CREATE OR REPLACE FUNCTION public.save_game_questions(p_game_id uuid, p_questions text[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_game public.games%ROWTYPE;
  v_count integer;
  v_i integer;
  v_text text;
  v_saved jsonb;
BEGIN
  IF NOT public.is_game_admin(p_game_id) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Only the game administrator can edit questions.');
  END IF;

  SELECT * INTO v_game
  FROM public.games
  WHERE id = p_game_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_FOUND', 'message', 'Game not found.');
  END IF;

  IF v_game.status NOT IN ('draft', 'lobby') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_ALREADY_STARTED', 'message', 'Questions cannot be modified after the game starts.');
  END IF;

  v_count := COALESCE(array_length(p_questions, 1), 0);
  IF v_count > 16 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'A Bingo board has at most 16 questions.');
  END IF;

  IF v_game.status = 'lobby' AND v_count <> 16 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'A game in the lobby must keep all 16 questions.');
  END IF;

  FOR v_i IN 1..v_count LOOP
    v_text := regexp_replace(trim(COALESCE(p_questions[v_i], '')), '\s+', ' ', 'g');
    IF char_length(v_text) < 1 OR char_length(v_text) > 160 THEN
      RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', format('Question %s must be 1 to 160 characters.', v_i));
    END IF;
  END LOOP;

  DELETE FROM public.questions WHERE game_id = p_game_id;

  FOR v_i IN 1..v_count LOOP
    v_text := regexp_replace(trim(p_questions[v_i]), '\s+', ' ', 'g');
    INSERT INTO public.questions (game_id, question_text, position)
    VALUES (p_game_id, v_text, (v_i - 1)::smallint);
  END LOOP;

  SELECT COALESCE(jsonb_agg(to_jsonb(q) ORDER BY q.position), '[]'::jsonb)
  INTO v_saved
  FROM public.questions q
  WHERE q.game_id = p_game_id;

  RETURN jsonb_build_object('ok', true, 'data', v_saved);
END;
$$;

-- 4. open_game_lobby
CREATE OR REPLACE FUNCTION public.open_game_lobby(p_game_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_game public.games%ROWTYPE;
  v_question_count integer;
BEGIN
  IF NOT public.is_game_admin(p_game_id) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Only the game administrator can open the lobby.');
  END IF;

  SELECT * INTO v_game
  FROM public.games
  WHERE id = p_game_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_FOUND', 'message', 'Game not found.');
  END IF;

  IF v_game.status <> 'draft' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_STATE', 'message', 'Lobby can only be opened from draft state.');
  END IF;

  SELECT count(*) INTO v_question_count
  FROM public.questions
  WHERE game_id = p_game_id;

  IF v_question_count <> 16 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'Please save all 16 questions before opening the lobby.');
  END IF;

  UPDATE public.games
  SET status = 'lobby'
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_game));
END;
$$;

-- 5. remove_player
CREATE OR REPLACE FUNCTION public.remove_player(p_game_id uuid, p_player_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_game public.games%ROWTYPE;
  v_deleted uuid;
BEGIN
  IF NOT public.is_game_admin(p_game_id) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Only the game administrator can remove players.');
  END IF;

  SELECT * INTO v_game
  FROM public.games
  WHERE id = p_game_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_FOUND', 'message', 'Game not found.');
  END IF;

  IF v_game.status NOT IN ('draft', 'lobby') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_ALREADY_STARTED', 'message', 'Players can only be removed before the game starts.');
  END IF;

  DELETE FROM public.players
  WHERE id = p_player_id
    AND game_id = p_game_id
  RETURNING id INTO v_deleted;

  IF v_deleted IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'PLAYER_NOT_FOUND', 'message', 'Participant not found.');
  END IF;

  RETURN jsonb_build_object('ok', true, 'data', jsonb_build_object('removed_player_id', v_deleted));
END;
$$;

-- 6. start_game
CREATE OR REPLACE FUNCTION public.start_game(p_game_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_game public.games%ROWTYPE;
  v_question_count integer;
BEGIN
  IF NOT public.is_game_admin(p_game_id) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Only the game administrator can start the game.');
  END IF;

  SELECT * INTO v_game
  FROM public.games
  WHERE id = p_game_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_FOUND', 'message', 'Game not found.');
  END IF;

  IF v_game.status <> 'lobby' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_STATE', 'message', 'Game must be in lobby status to start.');
  END IF;

  SELECT count(*) INTO v_question_count
  FROM public.questions
  WHERE game_id = p_game_id;

  IF v_question_count <> 16 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'Exactly 16 questions are required before starting.');
  END IF;

  UPDATE public.games
  SET status = 'running',
      started_at = pg_catalog.clock_timestamp()
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_game));
END;
$$;

-- 7. end_game
CREATE OR REPLACE FUNCTION public.end_game(p_game_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_game public.games%ROWTYPE;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_leaderboard jsonb;
BEGIN
  IF NOT public.is_game_admin(p_game_id) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Only the game administrator can end the game.');
  END IF;

  SELECT * INTO v_game
  FROM public.games
  WHERE id = p_game_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_FOUND', 'message', 'Game not found.');
  END IF;

  IF v_game.status <> 'running' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_STATE', 'message', 'Only a running game can be ended.');
  END IF;

  UPDATE public.games
  SET status = 'ended',
      ended_at = v_now
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  -- Reject all pending signature requests atomically when the game ends
  UPDATE public.signature_requests
  SET status = 'rejected',
      responded_at = v_now
  WHERE game_id = p_game_id
    AND status = 'pending';

  SELECT COALESCE(jsonb_agg(row_data ORDER BY row_rank ASC, row_completed_at ASC), '[]'::jsonb)
  INTO v_leaderboard
  FROM (
    SELECT
      jsonb_build_object(
        'rank', gr.rank,
        'player_id', gr.player_id,
        'player_code', gr.player_code,
        'display_name', p.display_name,
        'completed_at', gr.completed_at,
        'completed_line_count', gr.completed_line_count
      ) AS row_data,
      gr.rank AS row_rank,
      gr.completed_at AS row_completed_at
    FROM public.game_results gr
    JOIN public.players p ON p.id = gr.player_id
    WHERE gr.game_id = p_game_id
      AND gr.rank IS NOT NULL
    ORDER BY gr.rank ASC, gr.completed_at ASC, gr.id ASC
    LIMIT 5
  ) sub;

  RETURN jsonb_build_object(
    'ok', true,
    'data', jsonb_build_object(
      'game', to_jsonb(v_game),
      'leaderboard', v_leaderboard
    )
  );
END;
$$;

-- 8. join_game
CREATE OR REPLACE FUNCTION public.join_game(p_game_id uuid, p_display_name text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_game public.games%ROWTYPE;
  v_player public.players%ROWTYPE;
  v_name text;
  v_code text;
  v_attempt integer;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Authentication session required.');
  END IF;

  IF public.is_admin() THEN
    RETURN jsonb_build_object('ok', false, 'code', 'ADMIN_CANNOT_JOIN', 'message', 'Admin accounts cannot join as participants. Use a separate browser session.');
  END IF;

  -- Idempotent reconnect check before blocking on game status
  SELECT * INTO v_player
  FROM public.players
  WHERE game_id = p_game_id
    AND auth_user_id = v_uid;

  IF FOUND THEN
    RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_player));
  END IF;

  SELECT * INTO v_game
  FROM public.games
  WHERE id = p_game_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_FOUND', 'message', 'Game not found.');
  END IF;

  IF v_game.status = 'draft' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_OPEN', 'message', 'This game is not open for registration yet.');
  ELSIF v_game.status = 'running' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_ALREADY_STARTED', 'message', 'Registration is closed because the game has already started.');
  ELSIF v_game.status = 'ended' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_ENDED', 'message', 'This game has already ended.');
  END IF;

  v_name := regexp_replace(trim(COALESCE(p_display_name, '')), '\s+', ' ', 'g');
  IF char_length(v_name) < 2 OR char_length(v_name) > 40 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'Display name must be between 2 and 40 characters.');
  END IF;

  FOR v_attempt IN 1..20 LOOP
    v_code := public.generate_player_code();
    BEGIN
      INSERT INTO public.players (game_id, auth_user_id, player_code, display_name)
      VALUES (p_game_id, v_uid, v_code, v_name)
      RETURNING * INTO v_player;

      RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_player));
    EXCEPTION
      WHEN unique_violation THEN
        -- Either auth_user_id raced (return existing) or player_code collided (retry)
        SELECT * INTO v_player
        FROM public.players
        WHERE game_id = p_game_id
          AND auth_user_id = v_uid;
        IF FOUND THEN
          RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_player));
        END IF;
    END;
  END LOOP;

  RETURN jsonb_build_object('ok', false, 'code', 'CODE_GENERATION_FAILED', 'message', 'Could not allocate a unique Player ID. Please try again.');
END;
$$;

-- 9. create_signature_request
CREATE OR REPLACE FUNCTION public.create_signature_request(
  p_game_id uuid,
  p_question_id uuid,
  p_signer_code text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_code text;
  v_game public.games%ROWTYPE;
  v_owner public.players%ROWTYPE;
  v_signer public.players%ROWTYPE;
  v_question public.questions%ROWTYPE;
  v_recent_count integer;
  v_active_count integer;
  v_req public.signature_requests%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Authentication required.');
  END IF;

  v_code := upper(trim(COALESCE(p_signer_code, '')));
  IF v_code !~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'Enter a valid 4-character Player ID.');
  END IF;

  SELECT * INTO v_game
  FROM public.games
  WHERE id = p_game_id
  FOR SHARE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_FOUND', 'message', 'Game not found.');
  END IF;

  IF v_game.status = 'ended' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_ENDED', 'message', 'The game has already ended.');
  ELSIF v_game.status <> 'running' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_RUNNING', 'message', 'The game is not currently running.');
  END IF;

  SELECT * INTO v_owner
  FROM public.players
  WHERE game_id = p_game_id
    AND auth_user_id = v_uid;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'You are not registered in this game.');
  END IF;

  SELECT * INTO v_question
  FROM public.questions
  WHERE id = p_question_id
    AND game_id = p_game_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'QUESTION_NOT_FOUND', 'message', 'Question does not belong to this game.');
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.signatures s
    WHERE s.game_id = p_game_id
      AND s.question_id = p_question_id
      AND s.owner_player_id = v_owner.id
  ) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'CELL_ALREADY_SIGNED', 'message', 'This Bingo cell is already completed.');
  END IF;

  SELECT * INTO v_signer
  FROM public.players
  WHERE game_id = p_game_id
    AND player_code = v_code;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'PLAYER_NOT_FOUND', 'message', 'No participant with that Player ID was found in this game.');
  END IF;

  IF v_signer.id = v_owner.id THEN
    RETURN jsonb_build_object('ok', false, 'code', 'CANNOT_SIGN_OWN_CARD', 'message', 'You cannot sign your own Bingo cell.');
  END IF;

  -- Expire any stale pending requests from this owner before checking active/duplicate constraints
  UPDATE public.signature_requests
  SET status = 'expired',
      responded_at = v_now
  WHERE owner_player_id = v_owner.id
    AND status = 'pending'
    AND expires_at <= v_now;

  -- Rate limits: max 10 requests in last 60s, max 5 concurrent active pending requests
  SELECT count(*) INTO v_recent_count
  FROM public.signature_requests
  WHERE owner_player_id = v_owner.id
    AND created_at > v_now - interval '60 seconds';

  IF v_recent_count >= 10 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'RATE_LIMITED', 'message', 'Too many signature requests sent. Please wait a moment.');
  END IF;

  SELECT count(*) INTO v_active_count
  FROM public.signature_requests
  WHERE owner_player_id = v_owner.id
    AND status = 'pending'
    AND expires_at > v_now;

  IF v_active_count >= 5 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'RATE_LIMITED', 'message', 'You already have 5 pending requests. Cancel one or wait for a response.');
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.signature_requests
    WHERE game_id = p_game_id
      AND question_id = p_question_id
      AND owner_player_id = v_owner.id
      AND signer_player_id = v_signer.id
      AND status = 'pending'
      AND expires_at > v_now
  ) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'DUPLICATE_REQUEST', 'message', 'A pending request to this player for this square already exists.');
  END IF;

  INSERT INTO public.signature_requests (
    game_id,
    question_id,
    owner_player_id,
    owner_player_code,
    signer_player_id,
    signer_player_code,
    status,
    created_at,
    expires_at
  )
  VALUES (
    p_game_id,
    p_question_id,
    v_owner.id,
    v_owner.player_code,
    v_signer.id,
    v_signer.player_code,
    'pending',
    v_now,
    v_now + interval '60 seconds'
  )
  RETURNING * INTO v_req;

  RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_req));
END;
$$;

-- 10. approve_signature_request
CREATE OR REPLACE FUNCTION public.approve_signature_request(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_game_id uuid;
  v_game public.games%ROWTYPE;
  v_req public.signature_requests%ROWTYPE;
  v_signer public.players%ROWTYPE;
  v_sig public.signatures%ROWTYPE;
  v_line_count smallint;
  v_existing_result public.game_results%ROWTYPE;
  v_ranked_count integer;
  v_rank smallint;
  v_owner_code text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Authentication required.');
  END IF;

  SELECT game_id INTO v_game_id
  FROM public.signature_requests
  WHERE id = p_request_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'REQUEST_NOT_FOUND', 'message', 'Signature request not found.');
  END IF;

  -- Consistent lock ordering: always lock games before signature_requests
  SELECT * INTO v_game
  FROM public.games
  WHERE id = v_game_id
  FOR UPDATE;

  SELECT * INTO v_req
  FROM public.signature_requests
  WHERE id = p_request_id
  FOR UPDATE;

  SELECT * INTO v_signer
  FROM public.players
  WHERE id = v_req.signer_player_id;

  IF NOT FOUND OR v_signer.auth_user_id <> v_uid THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'You are not authorized to approve this request.');
  END IF;

  IF v_game.status = 'ended' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_ENDED', 'message', 'This game has ended. Pending requests can no longer be approved.');
  ELSIF v_game.status <> 'running' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_RUNNING', 'message', 'The game is not running.');
  END IF;

  IF v_req.status <> 'pending' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'REQUEST_ALREADY_PROCESSED', 'message', format('This request has already been %s.', v_req.status));
  END IF;

  IF v_now > v_req.expires_at THEN
    UPDATE public.signature_requests
    SET status = 'expired',
        responded_at = v_now
    WHERE id = v_req.id;
    RETURN jsonb_build_object('ok', false, 'code', 'REQUEST_EXPIRED', 'message', 'This signature request has expired.');
  END IF;

  IF v_req.owner_player_id = v_req.signer_player_id THEN
    RETURN jsonb_build_object('ok', false, 'code', 'CANNOT_SIGN_OWN_CARD', 'message', 'You cannot sign your own Bingo cell.');
  END IF;

  INSERT INTO public.signatures (
    game_id,
    question_id,
    owner_player_id,
    signer_player_id,
    signer_player_code,
    signed_at
  )
  VALUES (
    v_req.game_id,
    v_req.question_id,
    v_req.owner_player_id,
    v_req.signer_player_id,
    v_req.signer_player_code,
    v_now
  )
  ON CONFLICT (game_id, question_id, owner_player_id) DO NOTHING
  RETURNING * INTO v_sig;

  IF v_sig.id IS NULL THEN
    UPDATE public.signature_requests
    SET status = 'cancelled',
        responded_at = v_now
    WHERE id = v_req.id;
    RETURN jsonb_build_object('ok', false, 'code', 'CELL_ALREADY_SIGNED', 'message', 'This square was already signed.');
  END IF;

  UPDATE public.signature_requests
  SET status = 'approved',
      responded_at = v_now
  WHERE id = v_req.id;

  -- Cancel any other pending requests for the same owner's cell
  UPDATE public.signature_requests
  SET status = 'cancelled',
      responded_at = v_now
  WHERE game_id = v_req.game_id
    AND question_id = v_req.question_id
    AND owner_player_id = v_req.owner_player_id
    AND status = 'pending'
    AND id <> v_req.id;

  v_line_count := public.count_completed_lines(v_req.game_id, v_req.owner_player_id);

  IF v_line_count >= 4 THEN
    SELECT * INTO v_existing_result
    FROM public.game_results
    WHERE game_id = v_req.game_id
      AND player_id = v_req.owner_player_id
    FOR UPDATE;

    IF FOUND THEN
      -- Preserve immutable completed_at and rank; only update line count if higher
      UPDATE public.game_results
      SET completed_line_count = GREATEST(completed_line_count, v_line_count)
      WHERE id = v_existing_result.id;
      v_rank := v_existing_result.rank;
    ELSE
      SELECT count(*) INTO v_ranked_count
      FROM public.game_results
      WHERE game_id = v_req.game_id
        AND rank IS NOT NULL;

      IF v_ranked_count < 5 THEN
        v_rank := (v_ranked_count + 1)::smallint;
      ELSE
        v_rank := NULL;
      END IF;

      SELECT player_code INTO v_owner_code
      FROM public.players
      WHERE id = v_req.owner_player_id;

      INSERT INTO public.game_results (
        game_id,
        player_id,
        player_code,
        completed_at,
        completed_line_count,
        rank
      )
      VALUES (
        v_req.game_id,
        v_req.owner_player_id,
        v_owner_code,
        v_now,
        v_line_count,
        v_rank
      );
    END IF;
  ELSE
    v_rank := NULL;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'data', jsonb_build_object(
      'signature', to_jsonb(v_sig),
      'completed_line_count', v_line_count,
      'rank', v_rank,
      'is_winner', v_line_count >= 4
    )
  );
END;
$$;

-- 11. reject_signature_request
CREATE OR REPLACE FUNCTION public.reject_signature_request(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_game_id uuid;
  v_req public.signature_requests%ROWTYPE;
  v_signer public.players%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Authentication required.');
  END IF;

  SELECT game_id INTO v_game_id
  FROM public.signature_requests
  WHERE id = p_request_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'REQUEST_NOT_FOUND', 'message', 'Signature request not found.');
  END IF;

  PERFORM 1 FROM public.games WHERE id = v_game_id FOR UPDATE;

  SELECT * INTO v_req
  FROM public.signature_requests
  WHERE id = p_request_id
  FOR UPDATE;

  SELECT * INTO v_signer
  FROM public.players
  WHERE id = v_req.signer_player_id;

  IF NOT FOUND OR v_signer.auth_user_id <> v_uid THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'You are not authorized to reject this request.');
  END IF;

  IF v_req.status <> 'pending' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'REQUEST_ALREADY_PROCESSED', 'message', format('This request has already been %s.', v_req.status));
  END IF;

  IF v_now > v_req.expires_at THEN
    UPDATE public.signature_requests
    SET status = 'expired',
        responded_at = v_now
    WHERE id = v_req.id;
    RETURN jsonb_build_object('ok', false, 'code', 'REQUEST_EXPIRED', 'message', 'This signature request has already expired.');
  END IF;

  UPDATE public.signature_requests
  SET status = 'rejected',
      responded_at = v_now
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_req));
END;
$$;

-- 12. cancel_signature_request
CREATE OR REPLACE FUNCTION public.cancel_signature_request(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_game_id uuid;
  v_req public.signature_requests%ROWTYPE;
  v_owner public.players%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Authentication required.');
  END IF;

  SELECT game_id INTO v_game_id
  FROM public.signature_requests
  WHERE id = p_request_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'REQUEST_NOT_FOUND', 'message', 'Signature request not found.');
  END IF;

  PERFORM 1 FROM public.games WHERE id = v_game_id FOR UPDATE;

  SELECT * INTO v_req
  FROM public.signature_requests
  WHERE id = p_request_id
  FOR UPDATE;

  SELECT * INTO v_owner
  FROM public.players
  WHERE id = v_req.owner_player_id;

  IF NOT FOUND OR v_owner.auth_user_id <> v_uid THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'You are not authorized to cancel this request.');
  END IF;

  IF v_req.status <> 'pending' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'REQUEST_ALREADY_PROCESSED', 'message', format('This request has already been %s.', v_req.status));
  END IF;

  IF v_now > v_req.expires_at THEN
    UPDATE public.signature_requests
    SET status = 'expired',
        responded_at = v_now
    WHERE id = v_req.id;
    RETURN jsonb_build_object('ok', false, 'code', 'REQUEST_EXPIRED', 'message', 'This signature request has already expired.');
  END IF;

  UPDATE public.signature_requests
  SET status = 'cancelled',
      responded_at = v_now
  WHERE id = v_req.id
  RETURNING * INTO v_req;

  RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_req));
END;
$$;

-- 13. get_player_progress
CREATE OR REPLACE FUNCTION public.get_player_progress(p_game_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_game public.games%ROWTYPE;
  v_player public.players%ROWTYPE;
  v_questions jsonb := '[]'::jsonb;
  v_signatures jsonb := '[]'::jsonb;
  v_requests jsonb := '[]'::jsonb;
  v_result jsonb := 'null'::jsonb;
  v_line_count smallint := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Authentication required.');
  END IF;

  SELECT * INTO v_game
  FROM public.games
  WHERE id = p_game_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_FOUND', 'message', 'Game not found.');
  END IF;

  SELECT * INTO v_player
  FROM public.players
  WHERE game_id = p_game_id
    AND auth_user_id = v_uid;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'PLAYER_NOT_FOUND', 'message', 'Registration not found for this game.');
  END IF;

  -- Mark expired pending requests involving this player so UI state stays accurate
  UPDATE public.signature_requests
  SET status = 'expired',
      responded_at = v_now
  WHERE game_id = p_game_id
    AND (owner_player_id = v_player.id OR signer_player_id = v_player.id)
    AND status = 'pending'
    AND expires_at <= v_now;

  IF v_game.status IN ('running', 'ended') THEN
    SELECT COALESCE(jsonb_agg(to_jsonb(q) ORDER BY q.position), '[]'::jsonb)
    INTO v_questions
    FROM public.questions q
    WHERE q.game_id = p_game_id;
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(s) ORDER BY s.signed_at ASC), '[]'::jsonb)
  INTO v_signatures
  FROM public.signatures s
  WHERE s.game_id = p_game_id
    AND s.owner_player_id = v_player.id;

  SELECT COALESCE(jsonb_agg(to_jsonb(sr) ORDER BY sr.created_at DESC), '[]'::jsonb)
  INTO v_requests
  FROM public.signature_requests sr
  WHERE sr.game_id = p_game_id
    AND (sr.owner_player_id = v_player.id OR sr.signer_player_id = v_player.id);

  SELECT to_jsonb(gr)
  INTO v_result
  FROM public.game_results gr
  WHERE gr.game_id = p_game_id
    AND gr.player_id = v_player.id;

  v_line_count := public.count_completed_lines(p_game_id, v_player.id);

  RETURN jsonb_build_object(
    'ok', true,
    'data', jsonb_build_object(
      'game', to_jsonb(v_game),
      'player', to_jsonb(v_player),
      'questions', v_questions,
      'signatures', v_signatures,
      'requests', v_requests,
      'result', v_result,
      'completed_line_count', v_line_count,
      'server_time', v_now
    )
  );
END;
$$;

-- 14. get_game_leaderboard
CREATE OR REPLACE FUNCTION public.get_game_leaderboard(p_game_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_game public.games%ROWTYPE;
  v_is_admin boolean := public.is_game_admin(p_game_id);
  v_is_participant boolean := public.is_game_participant(p_game_id);
  v_entries jsonb := '[]'::jsonb;
  v_total_qualifiers integer := 0;
BEGIN
  SELECT * INTO v_game
  FROM public.games
  WHERE id = p_game_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'GAME_NOT_FOUND', 'message', 'Game not found.');
  END IF;

  IF NOT v_is_admin AND NOT v_is_participant AND v_game.status <> 'ended' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Leaderboard is available to participants or after the game ends.');
  END IF;

  SELECT count(*) INTO v_total_qualifiers
  FROM public.game_results
  WHERE game_id = p_game_id;

  SELECT COALESCE(jsonb_agg(entry ORDER BY entry_rank ASC, entry_completed_at ASC), '[]'::jsonb)
  INTO v_entries
  FROM (
    SELECT
      jsonb_build_object(
        'rank', gr.rank,
        'player_id', gr.player_id,
        'player_code', gr.player_code,
        'display_name', CASE WHEN v_is_admin THEN p.display_name ELSE NULL END,
        'completed_at', gr.completed_at,
        'completed_line_count', gr.completed_line_count
      ) AS entry,
      gr.rank AS entry_rank,
      gr.completed_at AS entry_completed_at
    FROM public.game_results gr
    JOIN public.players p ON p.id = gr.player_id
    WHERE gr.game_id = p_game_id
      AND gr.rank IS NOT NULL
    ORDER BY gr.rank ASC, gr.completed_at ASC, gr.id ASC
    LIMIT 5
  ) sub;

  RETURN jsonb_build_object(
    'ok', true,
    'data', jsonb_build_object(
      'entries', v_entries,
      'total_qualifiers', v_total_qualifiers
    )
  );
END;
$$;

-- 15. get_admin_game_roster (private admin view of all participants & live progress)
CREATE OR REPLACE FUNCTION public.get_admin_game_roster(p_game_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_roster jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.is_game_admin(p_game_id) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHORIZED', 'message', 'Only the game administrator can view the participant roster.');
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'player_code', p.player_code,
        'display_name', p.display_name,
        'joined_at', p.joined_at,
        'completed_cells', COALESCE(sig_counts.cnt, 0),
        'completed_lines', public.count_completed_lines(p_game_id, p.id),
        'rank', gr.rank,
        'completed_at', gr.completed_at
      )
      ORDER BY
        gr.rank ASC NULLS LAST,
        public.count_completed_lines(p_game_id, p.id) DESC,
        COALESCE(sig_counts.cnt, 0) DESC,
        p.joined_at ASC
    ),
    '[]'::jsonb
  )
  INTO v_roster
  FROM public.players p
  LEFT JOIN (
    SELECT owner_player_id, count(*)::integer AS cnt
    FROM public.signatures
    WHERE game_id = p_game_id
    GROUP BY owner_player_id
  ) sig_counts ON sig_counts.owner_player_id = p.id
  LEFT JOIN public.game_results gr
    ON gr.game_id = p_game_id
   AND gr.player_id = p.id
  WHERE p.game_id = p_game_id;

  RETURN jsonb_build_object('ok', true, 'data', v_roster);
END;
$$;

-- Explicit function privileges
REVOKE ALL ON FUNCTION public.create_game(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_game_title(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_game_questions(uuid, text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.open_game_lobby(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.remove_player(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.start_game(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.end_game(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.join_game(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_signature_request(uuid, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_signature_request(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reject_signature_request(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_signature_request(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_player_progress(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_game_leaderboard(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_admin_game_roster(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_game(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_game_title(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_game_questions(uuid, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.open_game_lobby(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_player(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_game(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.end_game(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_game(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_signature_request(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_signature_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_signature_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_signature_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_player_progress(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_game_leaderboard(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_game_roster(uuid) TO authenticated;
