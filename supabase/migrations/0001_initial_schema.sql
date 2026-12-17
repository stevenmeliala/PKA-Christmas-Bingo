-- 0001_initial_schema.sql
-- Normalized PostgreSQL schema for Real-Time Multiplayer Bingo

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. Admin users table (maps Supabase Auth users with admin privileges)
CREATE TABLE public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Games table
CREATE TABLE public.games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 100),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'lobby', 'running', 'ended')),
  participant_count integer NOT NULL DEFAULT 0 CHECK (participant_count >= 0),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  ended_at timestamptz
);

-- 3. Questions table (4x4 board -> 16 positions 0..15)
CREATE TABLE public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  question_text text NOT NULL CHECK (char_length(trim(question_text)) BETWEEN 1 AND 160),
  position smallint NOT NULL CHECK (position >= 0 AND position <= 15),
  UNIQUE (game_id, position)
);

-- 4. Players table (private display_name, public 4-char player_code)
CREATE TABLE public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  player_code text NOT NULL CHECK (player_code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$'),
  display_name text NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 2 AND 40),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (game_id, auth_user_id),
  UNIQUE (game_id, player_code)
);

-- 5. Signature requests table (60-second expiring requests between players)
CREATE TABLE public.signature_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  owner_player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  owner_player_code text NOT NULL,
  signer_player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  signer_player_code text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  responded_at timestamptz,
  CHECK (owner_player_id <> signer_player_id)
);

-- 6. Signatures table (single source of truth for completed Bingo cells)
CREATE TABLE public.signatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  owner_player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  signer_player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  signer_player_code text NOT NULL,
  signed_at timestamptz NOT NULL DEFAULT now(),
  CHECK (owner_player_id <> signer_player_id),
  UNIQUE (game_id, question_id, owner_player_id)
);

-- 7. Game results table (immutable server-side completion timestamps & top-5 ranks)
CREATE TABLE public.game_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  player_code text NOT NULL,
  completed_at timestamptz NOT NULL,
  completed_line_count smallint NOT NULL CHECK (completed_line_count >= 4 AND completed_line_count <= 10),
  rank smallint CHECK (rank IS NULL OR (rank >= 1 AND rank <= 5)),
  UNIQUE (game_id, player_id)
);

-- Indexes
CREATE INDEX idx_games_created_by ON public.games(created_by);
CREATE INDEX idx_questions_game_pos ON public.questions(game_id, position);
CREATE INDEX idx_players_game_auth ON public.players(game_id, auth_user_id);
CREATE INDEX idx_players_auth ON public.players(auth_user_id);
CREATE INDEX idx_sig_req_signer_pending ON public.signature_requests(signer_player_id, created_at DESC) WHERE status = 'pending';
CREATE INDEX idx_sig_req_owner_pending ON public.signature_requests(owner_player_id, created_at DESC) WHERE status = 'pending';
CREATE INDEX idx_sig_req_owner_recent ON public.signature_requests(owner_player_id, created_at DESC);
CREATE INDEX idx_sig_req_game_status ON public.signature_requests(game_id, status);
CREATE UNIQUE INDEX idx_sig_req_unique_pending ON public.signature_requests(game_id, question_id, owner_player_id, signer_player_id) WHERE status = 'pending';
CREATE INDEX idx_signatures_game_owner ON public.signatures(game_id, owner_player_id);
CREATE UNIQUE INDEX idx_game_results_unique_rank ON public.game_results(game_id, rank) WHERE rank IS NOT NULL;
CREATE INDEX idx_game_results_game_order ON public.game_results(game_id, completed_at ASC, id ASC);

-- Trigger: maintain participant_count on games so lobby counts stream via Realtime without exposing players table
CREATE OR REPLACE FUNCTION public.sync_game_participant_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.games
    SET participant_count = participant_count + 1
    WHERE id = NEW.game_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.games
    SET participant_count = GREATEST(0, participant_count - 1)
    WHERE id = OLD.game_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_players_sync_count
AFTER INSERT OR DELETE ON public.players
FOR EACH ROW
EXECUTE FUNCTION public.sync_game_participant_count();

-- Trigger: prevent modifying questions once a game has started (allows cascade delete when game row is deleted)
CREATE OR REPLACE FUNCTION public.prevent_question_edit_after_start()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_game_id uuid;
  v_status text;
BEGIN
  v_game_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.game_id ELSE NEW.game_id END;

  SELECT status INTO v_status
  FROM public.games
  WHERE id = v_game_id;

  IF NOT FOUND THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'Game not found';
  END IF;

  IF v_status NOT IN ('draft', 'lobby') THEN
    RAISE EXCEPTION 'Questions cannot be modified after the game has started';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_questions_immutable_after_start
BEFORE INSERT OR UPDATE OR DELETE ON public.questions
FOR EACH ROW
EXECUTE FUNCTION public.prevent_question_edit_after_start();

-- Realtime publication (never publish players or admin_users)
ALTER TABLE public.signature_requests REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE
  public.games,
  public.signature_requests,
  public.signatures,
  public.game_results;
