export const checkpointSQL = `WITH latest AS (
  SELECT id, created_at, snapshot
  FROM leonida.checkpoints
  WHERE snapshot->'campaign'->0->>'id' = 'main'
  ORDER BY created_at DESC, id DESC LIMIT 1
), campaign AS (
  SELECT id, created_at, snapshot, snapshot->'campaign'->0 AS c FROM latest
), balances AS (
  SELECT a->>'kind' AS kind, ROUND(100 * (
    (a->>'opening_balance')::numeric + COALESCE((
      SELECT SUM((t->>'amount')::numeric)
      FROM jsonb_array_elements(snapshot->'transactions') t
      WHERE t->>'account_id' = a->>'id' AND (
        t->>'event_id' IS NULL OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(snapshot->'events') e
          WHERE e->>'id' = t->>'event_id' AND e->>'visibility' = 'player'
        )
      )
    ), 0)
  ))::bigint AS cents
  FROM campaign CROSS JOIN LATERAL jsonb_array_elements(snapshot->'accounts') a
  WHERE a->>'character_id' = 'andre' AND a->>'visibility' = 'player'
)
SELECT jsonb_build_object(
  'id', id, 'createdAt', created_at, 'title', c->>'title',
  'day', (c->>'day')::int, 'chapter', (c->>'chapter')::int,
  'status', COALESCE(c->'settings'->>'status', 'active'), 'worldTime', c->>'world_time',
  'cashCents', (SELECT cents FROM balances WHERE kind = 'cash'),
  'bankCents', (SELECT cents FROM balances WHERE kind = 'bank'),
  'vehicle', (
    SELECT jsonb_build_object(
      'name', concat_ws(' ', a->'details'->>'make', a->'details'->>'model'),
      'mechanical', COALESCE(a->'details'->>'mechanical', 'Unrecorded'),
      'cosmetic', COALESCE(a->'details'->>'cosmetic', 'Unrecorded'),
      'tenure', a->>'tenure'
    )
    FROM jsonb_array_elements(snapshot->'assets') a
    WHERE a->>'character_id' = 'andre' AND a->>'kind' = 'vehicle' AND a->>'visibility' = 'player'
    ORDER BY CASE WHEN a->>'tenure' = 'owned' THEN 0 ELSE 1 END, a->>'id' LIMIT 1
  ),
  'relationship', COALESCE((
    SELECT COALESCE(r->'state'->>'status', r->'state'->>'stage')
    FROM jsonb_array_elements(snapshot->'relationships') r
    WHERE r->>'subject' = 'andre' AND r->>'target' = 'lucia' AND r->>'visibility' = 'player'
    ORDER BY r->>'id' LIMIT 1
  ), CASE WHEN c->'settings'->>'status' = 'prelaunch' THEN 'Strangers' ELSE 'Undisclosed' END),
  'rent', (
    SELECT jsonb_build_object(
      'amountCents', ROUND(100 * (o->>'amount')::numeric)::bigint,
      'status', o->>'status', 'due', o->>'due_at'
    )
    FROM jsonb_array_elements(snapshot->'obligations') o
    WHERE o->>'id' = 'rent-andre' AND o->>'visibility' = 'player' AND o->>'amount' IS NOT NULL
    LIMIT 1
  )
) AS checkpoint
FROM campaign;`;

export const auditPrompt = `Run a fresh read-only integration audit for Leonida: Two Lives. Use the connected Notion, Supabase, and GitHub tools. No external writes, restore, launch, or progression. Never fetch narrator pages or disclose narrator-only content.

Notion: find the Leonida: Two Lives campaign in the connected workspace. Review the player-facing Master Roleplay Instructions V2.0, Andre’s profile, Lucia’s player-facing profile and the relationship journal. Confirm canon precedence, agency, and the Chapter 3 spoiler boundary.
Supabase: resolve the connected project named leonida-rp. Run the SELECT below for the latest player-visible checkpoint projection. Compare relevant player-visible live state for drift without reading private records. Report differences for review, never reconcile by writing. If any required fields are absent, return checkpoint: null rather than guessing.
GitHub: fetch docs/integration-protocol-v2.md in the connected campaign repository named leonida-rp. Compare its rules with Notion and state any mismatch. If any campaign source is ambiguous, ask which one to read before proceeding.

Return a single JSON object for import into the browser journal. Use checkedAt as an ISO UTC timestamp for this run. The sources object must contain notion, supabase, and github. Each entry needs status ("verified", "mismatch", "unavailable", or "unchecked") and evidence (up to 420 characters with exact document, checkpoint, or commit references). Mark a source verified only after a successful current read and applicable consistency checks. Shape: {"kind":"leonida-audit-v1","checkedAt":"<ISO timestamp>","sources":{"notion":{"status":"...","evidence":"..."},"supabase":{"status":"...","evidence":"..."},"github":{"status":"...","evidence":"..."}},"checkpoint":<the exact SELECT projection or null>}. Return null for the checkpoint when Supabase is unavailable or reports a mismatch. Only show player-visible fields.

SQL:
${checkpointSQL}`;

export const auditSources = [
  { key: "notion", name: "Notion", function: "Canon & agency" },
  { key: "supabase", name: "Supabase", function: "Checkpoint & live state" },
  { key: "github", name: "GitHub", function: "Integration protocol" },
] as const;
