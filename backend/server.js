import crypto from "crypto";
import express from "express";
import cors from "cors";
import { Pool } from "pg";
import "dotenv/config";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.connect((err, client, release) => {
  if (err) {
    return console.error("Error acquiring client:", err.stack);
  }
  console.log("Connected to PostgreSQL database");
  release();
});

const JOIN_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateJoinCode(length = 6) {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += JOIN_CODE_CHARS[crypto.randomInt(JOIN_CODE_CHARS.length)];
  }
  return code;
}

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    return res.json({ status: "ok", database: "connected" });
  } catch (err) {
    console.error("Database health check failed:", err);
    return res.status(500).json({ status: "error", database: "disconnected" });
  }
});

async function getSessionLobby(db, sessionId) {
  const sessionResult = await db.query(
    `SELECT id, join_code, status, max_rounds, current_round, current_team_id, created_at, started_at, ended_at
     FROM game_sessions
     WHERE id = $1`,
    [sessionId]
  );

  if (sessionResult.rows.length === 0) {
    return null;
  }

  const teamsResult = await db.query(
    `SELECT id, session_id, name, turn_order, position, captain_id
     FROM teams
     WHERE session_id = $1
     ORDER BY turn_order ASC`,
    [sessionId]
  );

  const participantsResult = await db.query(
    `SELECT id, team_id, display_name, joined_at
     FROM participants
     WHERE session_id = $1
     ORDER BY joined_at ASC`,
    [sessionId]
  );

  const participantsById = new Map();
  const playersByTeam = new Map();
  for (const participant of participantsResult.rows) {
    participantsById.set(participant.id, participant);
    if (!participant.team_id) continue;
    if (!playersByTeam.has(participant.team_id)) {
      playersByTeam.set(participant.team_id, []);
    }
    playersByTeam.get(participant.team_id).push(participant);
  }

  const teams = teamsResult.rows.map((team) => {
    const players = playersByTeam.get(team.id) ?? [];
    const leader =
      (team.captain_id && participantsById.get(team.captain_id)) ||
      players[0] ||
      null;
    const isJoined = Boolean(leader);

    return {
      ...team,
      captain_id: team.captain_id || leader?.id || null,
      leader,
      is_joined: isJoined,
      player_count: isJoined ? 1 : 0,
      players: leader ? [leader] : [],
    };
  });

  const joinedTeamsCount = teams.filter((team) => team.is_joined).length;

  return {
    session: sessionResult.rows[0],
    teams,
    total_players: participantsResult.rows.length,
    joined_teams_count: joinedTeamsCount,
  };
}

app.get("/api/games/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const lobby = await getSessionLobby(pool, id);
    if (!lobby) {
      return res.status(404).json({ error: "Sesi permainan tidak ditemukan." });
    }

    return res.json(lobby);
  } catch (err) {
    if (err.code === "22P02") {
      return res.status(400).json({ error: "Format ID sesi tidak valid." });
    }
    console.error("Error fetching game session:", err);
    return res.status(500).json({ error: "Gagal mengambil data sesi permainan." });
  }
});

app.post("/api/games/join", async (req, res) => {
  const rawCode = typeof req.body?.joinCode === "string" ? req.body.joinCode.trim().toUpperCase() : "";
  const rawName = typeof req.body?.displayName === "string" ? req.body.displayName.trim() : "";
  const displayName = rawName.length > 0 ? rawName : null;

  if (!rawCode) {
    return res.status(400).json({ error: "Kode room wajib diisi." });
  }

  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    const sessionResult = await client.query(
      `SELECT id, join_code, status
       FROM game_sessions
       WHERE UPPER(join_code) = $1`,
      [rawCode]
    );

    if (sessionResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Kode room tidak ditemukan." });
    }

    const session = sessionResult.rows[0];
    if (session.status !== "lobby") {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Permainan sudah dimulai atau berakhir." });
    }

    const participantId = crypto.randomUUID();
    const participantResult = await client.query(
      `INSERT INTO participants (id, session_id, display_name)
       VALUES ($1, $2, $3)
       RETURNING id, session_id, team_id, display_name, joined_at`,
      [participantId, session.id, displayName]
    );

    const lobby = await getSessionLobby(client, session.id);
    await client.query("COMMIT");

    return res.status(201).json({
      ...lobby,
      participant: participantResult.rows[0],
    });
  } catch (err) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }
    console.error("Error joining game session:", err);
    return res.status(500).json({ error: "Gagal bergabung ke room." });
  } finally {
    if (client) {
      client.release();
    }
  }
});

app.post("/api/games/:id/select-team", async (req, res) => {
  const { id: sessionId } = req.params;
  const { participantId, teamId } = req.body ?? {};

  if (!participantId || !teamId) {
    return res.status(400).json({ error: "participantId dan teamId wajib diisi." });
  }

  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    const sessionResult = await client.query(
      `SELECT id, status FROM game_sessions WHERE id = $1`,
      [sessionId]
    );

    if (sessionResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Sesi permainan tidak ditemukan." });
    }

    if (sessionResult.rows[0].status !== "lobby") {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Tim hanya bisa dipilih saat masih di lobby." });
    }

    const participantResult = await client.query(
      `SELECT id, team_id, display_name
       FROM participants
       WHERE id = $1 AND session_id = $2
       FOR UPDATE`,
      [participantId, sessionId]
    );

    if (participantResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Data team leader tidak ditemukan di sesi ini." });
    }

    const participant = participantResult.rows[0];

    const teamResult = await client.query(
      `SELECT id, name, captain_id
       FROM teams
       WHERE id = $1 AND session_id = $2
       FOR UPDATE`,
      [teamId, sessionId]
    );

    if (teamResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Tim tidak ditemukan." });
    }

    const team = teamResult.rows[0];

    // Enforce 1 person (team leader) per team
    const existingMemberResult = await client.query(
      `SELECT id FROM participants
       WHERE session_id = $1 AND team_id = $2 AND id <> $3
       LIMIT 1`,
      [sessionId, teamId, participantId]
    );

    if (
      (team.captain_id && team.captain_id !== participantId) ||
      existingMemberResult.rows.length > 0
    ) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Tim ini sudah dipilih oleh team leader lain." });
    }

    // Release previous team if this leader switches teams
    if (participant.team_id && participant.team_id !== teamId) {
      await client.query(
        `UPDATE teams
         SET captain_id = NULL
         WHERE id = $1 AND captain_id = $2`,
        [participant.team_id, participantId]
      );
    }

    const updatedParticipant = await client.query(
      `UPDATE participants
       SET team_id = $1, last_seen_at = now()
       WHERE id = $2
       RETURNING id, session_id, team_id, display_name, joined_at`,
      [teamId, participantId]
    );

    await client.query(
      `UPDATE teams
       SET captain_id = $1
       WHERE id = $2`,
      [participantId, teamId]
    );

    const lobby = await getSessionLobby(client, sessionId);
    await client.query("COMMIT");

    return res.json({
      ...lobby,
      participant: updatedParticipant.rows[0],
    });
  } catch (err) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }
    if (err.code === "22P02") {
      return res.status(400).json({ error: "Format ID tidak valid." });
    }
    console.error("Error selecting team:", err);
    return res.status(500).json({ error: "Gagal memilih tim." });
  } finally {
    if (client) {
      client.release();
    }
  }
});

app.post("/api/games", async (req, res) => {
  const { teamNames, maxRounds = null } = req.body ?? {};

  if (!Array.isArray(teamNames) || teamNames.length < 2 || teamNames.length > 10) {
    return res.status(400).json({
      error: "Jumlah tim harus antara 2 sampai 10.",
    });
  }

  const cleanedTeamNames = teamNames.map((name) =>
    typeof name === "string" ? name.trim() : ""
  );

  if (cleanedTeamNames.some((name) => name.length === 0)) {
    return res.status(400).json({
      error: "Semua nama tim wajib diisi.",
    });
  }

  const uniqueNames = new Set(cleanedTeamNames);
  if (uniqueNames.size !== cleanedTeamNames.length) {
    return res.status(400).json({
      error: "Nama tim tidak boleh duplikat.",
    });
  }

  if (
    maxRounds !== null &&
    (!Number.isInteger(maxRounds) || maxRounds <= 0)
  ) {
    return res.status(400).json({
      error: "maxRounds harus berupa angka bulat positif atau null.",
    });
  }

  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    const sessionId = crypto.randomUUID();
    const hostToken = crypto.randomBytes(32).toString("hex");

    let session = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const joinCode = generateJoinCode();
      try {
        await client.query("SAVEPOINT insert_session");
        const sessionResult = await client.query(
          `INSERT INTO game_sessions (id, join_code, max_rounds, host_token)
           VALUES ($1, $2, $3, $4)
           RETURNING id, join_code, status, max_rounds, current_round, host_token, created_at`,
          [sessionId, joinCode, maxRounds, hostToken]
        );
        await client.query("RELEASE SAVEPOINT insert_session");
        session = sessionResult.rows[0];
        break;
      } catch (err) {
        await client.query("ROLLBACK TO SAVEPOINT insert_session");
        if (err.code === "23505" && err.constraint?.includes("join_code")) {
          continue;
        }
        throw err;
      }
    }

    if (!session) {
      throw new Error("Gagal menghasilkan join_code unik.");
    }

    const teams = [];
    for (let i = 0; i < cleanedTeamNames.length; i++) {
      const teamId = crypto.randomUUID();
      const teamResult = await client.query(
        `INSERT INTO teams (id, session_id, name, turn_order)
         VALUES ($1, $2, $3, $4)
         RETURNING id, session_id, name, turn_order, position`,
        [teamId, session.id, cleanedTeamNames[i], i]
      );
      teams.push(teamResult.rows[0]);
    }

    await client.query("COMMIT");

    return res.status(201).json({
      session,
      teams,
    });
  } catch (err) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }
    console.error("Error creating game session:", err);
    return res.status(500).json({
      error: "Gagal membuat sesi permainan.",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
