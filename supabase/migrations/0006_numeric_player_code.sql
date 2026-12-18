-- 0006_numeric_player_code.sql
-- Switch Player IDs to random 4-digit numbers (1000..9999)

-- 1. Update player_code check constraint (NOT VALID preserves historical test game rows)
ALTER TABLE public.players
  DROP CONSTRAINT IF EXISTS players_player_code_check;

ALTER TABLE public.players
  ADD CONSTRAINT players_player_code_check
  CHECK (player_code ~ '^[0-9]{4}$') NOT VALID;

-- 2. Replace generate_player_code() with random 4-digit number (1000..9999)
CREATE OR REPLACE FUNCTION public.generate_player_code()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_bytes bytea := extensions.gen_random_bytes(4);
  v_num bigint;
BEGIN
  v_num := (
    ((get_byte(v_bytes, 0)::bigint & 127) << 24)
    | (get_byte(v_bytes, 1)::bigint << 16)
    | (get_byte(v_bytes, 2)::bigint << 8)
    | get_byte(v_bytes, 3)::bigint
  );
  RETURN (1000 + (v_num % 9000))::text;
END;
$$;

-- 3. Update create_signature_request validation to accept 4-digit numeric codes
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

  v_code := regexp_replace(trim(COALESCE(p_signer_code, '')), '\D', '', 'g');
  IF v_code !~ '^[0-9]{4}$' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INPUT', 'message', 'Enter a valid 4-digit Player ID.');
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

-- Re-assert strict privileges
REVOKE ALL ON FUNCTION public.generate_player_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_signature_request(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_signature_request(uuid, uuid, text) TO authenticated;
