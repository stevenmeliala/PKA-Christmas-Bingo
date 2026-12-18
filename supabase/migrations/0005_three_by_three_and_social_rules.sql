-- 0005_three_by_three_and_social_rules.sql
-- Update game rules:
-- 1. 3x3 grid (9 questions, positions 0..8)
-- 2. 3 completed lines to win (out of 8 possible lines)
-- 3. Each signer can only sign ONE square on a given participant's card
-- 4. Store display names on signature_requests & signatures for name-based UI

-- 1. Schema adjustments (NOT VALID preserves existing ended historical game rows)
ALTER TABLE public.questions
  DROP CONSTRAINT IF EXISTS questions_position_check;

ALTER TABLE public.questions
  ADD CONSTRAINT questions_position_check
  CHECK (position >= 0 AND position <= 8) NOT VALID;

ALTER TABLE public.game_results
  DROP CONSTRAINT IF EXISTS game_results_completed_line_count_check;

ALTER TABLE public.game_results
  ADD CONSTRAINT game_results_completed_line_count_check
  CHECK (completed_line_count >= 3 AND completed_line_count <= 8) NOT VALID;

ALTER TABLE public.signature_requests
  ADD COLUMN IF NOT EXISTS owner_display_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS signer_display_name text NOT NULL DEFAULT '';

UPDATE public.signature_requests sr
SET
  owner_display_name = COALESCE(owner_p.display_name, ''),
  signer_display_name = COALESCE(signer_p.display_name, '')
FROM public.players owner_p,
     public.players signer_p
WHERE sr.owner_player_id = owner_p.id
  AND sr.signer_player_id = signer_p.id
  AND (sr.owner_display_name = '' OR sr.signer_display_name = '');

ALTER TABLE public.signatures
  ADD COLUMN IF NOT EXISTS signer_display_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS enforce_unique_signer boolean NOT NULL DEFAULT true;

UPDATE public.signatures s
SET
  signer_display_name = COALESCE(p.display_name, ''),
  enforce_unique_signer = false
FROM public.players p
WHERE s.signer_player_id = p.id;

-- Ensure any remaining pre-migration rows also have enforce_unique_signer = false
UPDATE public.signatures
SET enforce_unique_signer = false
WHERE enforce_unique_signer = true;

CREATE UNIQUE INDEX IF NOT EXISTS idx_signatures_unique_signer_per_card
  ON public.signatures (game_id, owner_player_id, signer_player_id)
  WHERE enforce_unique_signer = true;

-- 2. Update count_completed_lines for 3x3 (8 possible lines)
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
    ARRAY[0, 1, 2]::smallint[],
    ARRAY[3, 4, 5]::smallint[],
    ARRAY[6, 7, 8]::smallint[],
    ARRAY[0, 3, 6]::smallint[],
    ARRAY[1, 4, 7]::smallint[],
    ARRAY[2, 5, 8]::smallint[],
    ARRAY[0, 4, 8]::smallint[],
    ARRAY[2, 4, 6]::smallint[]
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

-- 3. Update save_game_questions for 9 questions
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
  IF v_count > 9 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'A 3x3 Bingo board has at most 9 questions.');
  END IF;

  IF v_game.status = 'lobby' AND v_count <> 9 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'A game in the lobby must keep all 9 questions.');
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

-- 4. Update open_game_lobby for 9 questions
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

  IF v_question_count <> 9 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'Please save all 9 questions before opening the lobby.');
  END IF;

  UPDATE public.games
  SET status = 'lobby'
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_game));
END;
$$;

-- 5. Update start_game for 9 questions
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

  IF v_question_count <> 9 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'Exactly 9 questions are required before starting.');
  END IF;

  UPDATE public.games
  SET status = 'running',
      started_at = pg_catalog.clock_timestamp()
  WHERE id = p_game_id
  RETURNING * INTO v_game;

  RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_game));
END;
$$;

-- 6. Update create_signature_request: 1 signer per owner card + store display names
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

  IF EXISTS (
    SELECT 1
    FROM public.signatures s
    WHERE s.game_id = p_game_id
      AND s.owner_player_id = v_owner.id
      AND s.signer_player_id = v_signer.id
  ) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SIGNER_ALREADY_USED', 'message', 'This person has already signed a square on your board. Ask someone else!');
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
    owner_display_name,
    signer_player_id,
    signer_player_code,
    signer_display_name,
    status,
    created_at,
    expires_at
  )
  VALUES (
    p_game_id,
    p_question_id,
    v_owner.id,
    v_owner.player_code,
    v_owner.display_name,
    v_signer.id,
    v_signer.player_code,
    v_signer.display_name,
    'pending',
    v_now,
    v_now + interval '60 seconds'
  )
  RETURNING * INTO v_req;

  RETURN jsonb_build_object('ok', true, 'data', to_jsonb(v_req));
END;
$$;

-- 7. Update approve_signature_request: 1 signer per owner card + 3 lines to win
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
  v_signer_name text;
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

  IF EXISTS (
    SELECT 1
    FROM public.signatures s
    WHERE s.game_id = v_req.game_id
      AND s.owner_player_id = v_req.owner_player_id
      AND s.signer_player_id = v_req.signer_player_id
  ) THEN
    UPDATE public.signature_requests
    SET status = 'cancelled',
        responded_at = v_now
    WHERE id = v_req.id;
    RETURN jsonb_build_object('ok', false, 'code', 'SIGNER_ALREADY_USED', 'message', 'You have already signed a square on this person''s board.');
  END IF;

  v_signer_name := COALESCE(NULLIF(v_req.signer_display_name, ''), v_signer.display_name);

  INSERT INTO public.signatures (
    game_id,
    question_id,
    owner_player_id,
    signer_player_id,
    signer_player_code,
    signer_display_name,
    signed_at,
    enforce_unique_signer
  )
  VALUES (
    v_req.game_id,
    v_req.question_id,
    v_req.owner_player_id,
    v_req.signer_player_id,
    v_req.signer_player_code,
    v_signer_name,
    v_now,
    true
  )
  ON CONFLICT DO NOTHING
  RETURNING * INTO v_sig;

  IF v_sig.id IS NULL THEN
    UPDATE public.signature_requests
    SET status = 'cancelled',
        responded_at = v_now
    WHERE id = v_req.id;
    IF EXISTS (
      SELECT 1
      FROM public.signatures s
      WHERE s.game_id = v_req.game_id
        AND s.owner_player_id = v_req.owner_player_id
        AND s.signer_player_id = v_req.signer_player_id
    ) THEN
      RETURN jsonb_build_object('ok', false, 'code', 'SIGNER_ALREADY_USED', 'message', 'You have already signed a square on this person''s board.');
    END IF;
    RETURN jsonb_build_object('ok', false, 'code', 'CELL_ALREADY_SIGNED', 'message', 'This square was already signed.');
  END IF;

  UPDATE public.signature_requests
  SET status = 'approved',
      responded_at = v_now
  WHERE id = v_req.id;

  -- Cancel any other pending requests for the same owner's cell OR from this same signer on this owner's card
  UPDATE public.signature_requests
  SET status = 'cancelled',
      responded_at = v_now
  WHERE game_id = v_req.game_id
    AND owner_player_id = v_req.owner_player_id
    AND status = 'pending'
    AND id <> v_req.id
    AND (
      question_id = v_req.question_id
      OR signer_player_id = v_req.signer_player_id
    );

  v_line_count := public.count_completed_lines(v_req.game_id, v_req.owner_player_id);

  IF v_line_count >= 3 THEN
    SELECT * INTO v_existing_result
    FROM public.game_results
    WHERE game_id = v_req.game_id
      AND player_id = v_req.owner_player_id
    FOR UPDATE;

    IF FOUND THEN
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
      'is_winner', v_line_count >= 3
    )
  );
END;
$$;

-- Re-assert strict privileges
REVOKE ALL ON FUNCTION public.count_completed_lines(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.save_game_questions(uuid, text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.open_game_lobby(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.start_game(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_signature_request(uuid, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.approve_signature_request(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.save_game_questions(uuid, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.open_game_lobby(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_game(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_signature_request(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_signature_request(uuid) TO authenticated;
