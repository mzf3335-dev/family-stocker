// Family Stocker API — Cloudflare Worker + D1.
// Secrets (set with `wrangler secret put`, never in code):
//   OPENCODE_API_KEY  - OpenCode Zen/Go API key for photo recognition
//   OWNER_SECRET      - guards GET /api/owner/expiring for Lulu's daily check
// Vars (wrangler.toml): OPENCODE_MODEL, OPENCODE_BASE_URL, ALLOWED_ORIGIN
import {
  REMINDER_WINDOWS, DEFAULT_REMINDER_DAYS, DEFAULT_DAILY_TIME,
  isValidDateString, groupByReminderWindow, expiringWithin,
  sanitizeReminderDays, isValidTime,
  randomHex, hashPasscode, timingSafeEqual, hashToken, parseRecognition,
} from "./logic.js";

const SESSION_DAYS = 30;

function cors(env) {
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Owner-Secret",
  };
}
function json(env, data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...cors(env) },
  });
}
async function body(req) {
  try { return await req.json(); } catch { return {}; }
}
function todayHK() {
  // Asia/Hong_Kong date as yyyy-MM-dd
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hong_Kong" }).format(new Date());
}

async function getSetting(db, key) {
  const row = await db.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first();
  return row ? row.value : null;
}
async function setSetting(db, key, value) {
  await db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).bind(key, value).run();
}

async function createSession(db) {
  const token = randomHex(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  await db.prepare("INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)")
    .bind(await hashToken(token), expires).run();
  return token;
}
async function requireAuth(req, db) {
  const auth = req.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return false;
  const row = await db.prepare("SELECT expires_at FROM sessions WHERE token_hash = ?")
    .bind(await hashToken(token)).first();
  return !!row && row.expires_at > new Date().toISOString();
}

async function reminderSettings(db) {
  const days = await getSetting(db, "reminder_days");
  const time = await getSetting(db, "daily_time");
  return {
    reminder_days: days ? sanitizeReminderDays(JSON.parse(days)) : [...DEFAULT_REMINDER_DAYS],
    daily_time: time && isValidTime(time) ? time : DEFAULT_DAILY_TIME,
    windows: REMINDER_WINDOWS,
  };
}

let photoColsReady = null;
async function ensurePhotoColumns(db) {
  if (!photoColsReady) {
    photoColsReady = (async () => {
      try { await db.prepare("ALTER TABLE items ADD COLUMN photos TEXT").run(); } catch {}
      try { await db.prepare("ALTER TABLE items ADD COLUMN quantity INTEGER NOT NULL DEFAULT 1").run(); } catch {}
      try { await db.prepare("ALTER TABLE items ADD COLUMN date_type TEXT NOT NULL DEFAULT 'expiry'").run(); } catch {}
    })();
  }
  return photoColsReady;
}
function sanitizePhotos(input) {
  if (!Array.isArray(input)) return null;
  return input.filter((u) => typeof u === "string" && u.startsWith("data:image/") && u.length < 1500000).slice(0, 2);
}
async function listItems(db) {
  await ensurePhotoColumns(db);
  const { results } = await db.prepare(
    "SELECT id, name_zh, name_en, expiry, finished, photos, quantity, date_type, created_at, updated_at FROM items ORDER BY expiry ASC, id ASC"
  ).all();
  return results.map((r) => {
    let photos = [];
    try { photos = JSON.parse(r.photos || "[]"); } catch {}
    return { ...r, finished: !!r.finished, photos: Array.isArray(photos) ? photos : [] };
  });
}

function validateItem(input) {
  const name_zh = typeof input.name_zh === "string" ? input.name_zh.trim() : "";
  const name_en = typeof input.name_en === "string" ? input.name_en.trim() : "";
  const expiry = typeof input.expiry === "string" ? input.expiry.trim() : "";
  if (!name_zh && !name_en) return { error: "name_required" };
  if (!isValidDateString(expiry)) return { error: "expiry_invalid" };
  let quantity = parseInt(input.quantity, 10);
  if (!Number.isFinite(quantity) || quantity < 1) quantity = 1;
  if (quantity > 9999) quantity = 9999;
  const date_type = input.date_type === "best_before" ? "best_before" : "expiry";
  return { name_zh, name_en, expiry, quantity, date_type };
}

async function recognizeGemini(env, images, prompt) {
  const models = ["gemini-flash-latest", "gemini-3.5-flash", "gemini-2.5-flash"];
  const attempts = [];
  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ parts: [
            { text: prompt },
            ...images.map((url) => {
              const m = url.match(/^data:([^;]+);base64,(.*)$/s);
              return { inline_data: { mime_type: m ? m[1] : "image/jpeg", data: m ? m[2] : "" } };
            }),
          ] }],
          generationConfig: { temperature: 0, responseMimeType: "application/json" },
        }),
      },
    );
    if (!res.ok) { attempts.push(`${model}:${res.status}`); continue; }
    const data = await res.json().catch(() => null);
    const text = (data?.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || "").join("");
    const result = parseRecognition(text);
    if (result.name_zh || result.name_en || result.expiry) {
      return { result, detail: text.slice(0, 500), model_used: model };
    }
    attempts.push(`${model}:empty`);
  }
  return { error: "ai_failed", status: 502, detail: "gemini tried " + attempts.join(", ") };
}

async function recognizeWorkersAI(env, images, prompt) {
  const models = [
    "@cf/google/gemma-4-26b-a4b-it",
    "@cf/qwen/qwen3.8-27b",
    "@cf/meta/llama-4-scout-17b-16e-instruct",
    "@cf/meta/llama-3.2-11b-vision-instruct",
  ];
  const attempts = [];
  const merged = { name_zh: null, name_en: null, expiry: null, date_type: "expiry" };
  let modelUsed = null;
  for (const model of models) {
    await Promise.all(images.map(async (url) => {
      if (merged.name_zh && merged.name_en && merged.expiry) return;
      const m = url.match(/^data:[^;]+;base64,(.*)$/s);
      const inputs = [
        { messages: [{ role: "user", content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url } },
          ] }], max_tokens: 300, temperature: 0,
          chat_template_kwargs: { enable_thinking: false } },
        { messages: [{ role: "user", content: prompt }],
          image: m ? m[1] : "", max_tokens: 512, temperature: 0 },
      ];
      for (const input of inputs) {
        try {
          const out = await env.AI.run(model, input);
          const text = typeof out?.response === "string" ? out.response
            : (out?.choices?.[0]?.message?.content
              || JSON.stringify(out?.response || out || ""));
          const result = parseRecognition(text);
          let got = false;
          for (const k of ["name_zh", "name_en", "expiry"]) {
            if (!merged[k] && result[k]) { merged[k] = result[k]; got = true; }
          }
          if (got) modelUsed = model;
          attempts.push(model.split("/").pop() + ": " + text.slice(0, 120));
          break;
        } catch (e) {
          const msg = String(e?.message || e);
          if (/agree/i.test(msg)) {
            try { await env.AI.run(model, { prompt: "agree" }); } catch {}
          }
          attempts.push(model.split("/").pop() + " err: " + msg.slice(0, 80));
        }
      }
    }));
    if (merged.name_zh && merged.expiry) break;
  }
  if (merged.name_zh || merged.name_en || merged.expiry) {
    return { result: merged, detail: attempts.join(" | ").slice(0, 800), model_used: modelUsed };
  }
  return { error: "ai_failed", status: 502, detail: "workers-ai: " + attempts.join(" | ").slice(0, 800) };
}

async function recognize(env, images) {
  if (!env.AI && !env.GEMINI_API_KEY && !env.OPENCODE_API_KEY) return { error: "ai_not_configured", status: 503 };
  if (!Array.isArray(images) || images.length < 1 || images.length > 2) {
    return { error: "images_invalid", status: 400 };
  }
  for (const img of images) {
    if (typeof img !== "string" || !img.startsWith("data:image/") || img.length > 4_000_000) {
      return { error: "images_invalid", status: 400 };
    }
  }
  const base = (env.OPENCODE_BASE_URL || "https://opencode.ai/zen/v1").replace(/\/$/, "");
  const primary = env.OPENCODE_MODEL || "deepseek-v4.1-flash-free";
  // Free models share a usage limit; fall back to other free vision models.
  const models = [...new Set([primary,
    "deepseek-v4.1-flash-free", "mimo-v2.6-flash-free",
    "nemotron-3.5-super-vl-free", "mimo-v2.5-free", "qwen3.6-plus-free",
    "minimax-m3-free", "deepseek-v4-flash-free", "flint-v1.1-free",
    "hy4-flash-free", "iceman-free", "big-pickle",
    "nemotron-3-ultra-free", "north-mini-code-free",
  ])];
  const prompt =
    "Look at the product packaging photo(s). Reply with ONLY a JSON object, no other text: " +
    '{"name_zh": string|null, "name_en": string|null, "expiry": "yyyy-MM-dd"|null}. ' +
    "name_zh is the product name in Traditional Chinese if printed, name_en in English if printed. " +
    "expiry is the expiry/best-before date printed on the package, converted to yyyy-MM-dd. " +
    "The expiry year must be 2026 or later. Two-digit years: 26 means 2026, 27 means 2027. Japanese format YY.MM.DD is common, e.g. 27.01.16 means 2027-01-16, NOT 2016-01-27. If one interpretation gives a year before 2026 and another gives 2026 or later, choose the later one. " +
    "Expiry year must be 2026 or later. Two-digit year 26=2026, 27=2027. Japanese YY.MM.DD is common: 27.01.16 means 2027-01-16, NOT 2016-01-27. If one reading gives before 2026 and another gives 2026+, choose the later. " +
    "Date order rules: if first number >12 it is the day (dd/mm/yyyy). If second number >12 it is the day (mm/dd/yyyy). If BOTH numbers <=12, decide by context: when two dates are printed (production + expiry) and the FIRST numbers are the same while second numbers differ (e.g. 11 07 2025 and 11 01 2027), the first number is the MONTH (mm dd yyyy), so expiry is 2027-11-01. Malaysian/Singapore products often print mm dd yyyy. Japanese YY.MM.DD as above. " +
    "If a field is not clearly readable, use null. Never guess or invent a name or date.";
  if (env.AI) {
    const r = await recognizeWorkersAI(env, images, prompt);
    if (!r.error) return r;
    if (!env.GEMINI_API_KEY && !env.OPENCODE_API_KEY) return r;
  }
  if (env.GEMINI_API_KEY) return recognizeGemini(env, images, prompt);
  const attempts = [];
  for (const model of models) {
  // OpenCode free models are metered per API key and the official client
  // sends them with the literal "public" credential; try that first for
  // free models, then the account key.
  const credentials = model.endsWith("-free") || model === "big-pickle"
    ? ["public", env.OPENCODE_API_KEY] : [env.OPENCODE_API_KEY];
  for (const credential of credentials) {
  const res = await fetch(base + "/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + credential,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 8000,
      reasoning_effort: "max",
      messages: [{
        role: "user",
        content: [
          { type: "text", text: prompt },
          ...images.map((url) => ({ type: "image_url", image_url: { url } })),
        ],
      }],
    }),
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    attempts.push(`${model}/${credential === "public" ? "public" : "key"}:${res.status}`);
    continue;
  }
  const data = await res.json().catch(() => null);
  const msg = data?.choices?.[0]?.message || {};
  const text = msg.content || msg.reasoning_content || "";
  const result = parseRecognition(text);
  if (result.name_zh || result.name_en || result.expiry) {
    return { result, detail: text.slice(0, 500), model_used: model };
  }
  attempts.push(`${model}/${credential === "public" ? "public" : "key"}:empty`);
  }
  }
  return { error: "ai_failed", status: 502, detail: "tried " + attempts.join(", ") };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;
    const db = env.DB;
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(env) });

    try {
      // --- Owner-only daily check (no family session needed) ---
      if (path === "/api/owner/expiring" && req.method === "GET") {
        const secret = req.headers.get("X-Owner-Secret") || "";
        if (!env.OWNER_SECRET || !timingSafeEqual(secret, env.OWNER_SECRET)) {
          return json(env, { error: "unauthorized" }, 401);
        }
        const items = await listItems(db);
        const settings = await reminderSettings(db);
        const today = todayHK();
        return json(env, {
          today,
          settings,
          expiring: expiringWithin(items, today, 21),
          groups: groupByReminderWindow(items, today, settings.reminder_days),
        });
      }

      // --- Owner-only recognition test (diagnostics, no family session) ---
      if (path === "/api/owner/recognize-test" && req.method === "POST") {
        const secret = req.headers.get("X-Owner-Secret") || "";
        if (!env.OWNER_SECRET || !timingSafeEqual(secret, env.OWNER_SECRET)) {
          return json(env, { error: "unauthorized" }, 401);
        }
        const { images } = await body(req);
        const out = await recognize(env, images);
        return json(env, { model: env.OPENCODE_MODEL || null, ...out }, out.error ? out.status : 200);
      }

      // --- Setup / unlock ---
      if (path === "/api/status" && req.method === "GET") {
        return json(env, { setup: !!(await getSetting(db, "passcode_hash")) });
      }
      if (path === "/api/setup" && req.method === "POST") {
        if (await getSetting(db, "passcode_hash")) return json(env, { error: "already_setup" }, 409);
        const { passcode } = await body(req);
        if (typeof passcode !== "string" || passcode.length < 4) {
          return json(env, { error: "passcode_too_short" }, 400);
        }
        const salt = randomHex(16);
        await setSetting(db, "passcode_salt", salt);
        await setSetting(db, "passcode_hash", await hashPasscode(passcode, salt));
        return json(env, { token: await createSession(db) });
      }
      if (path === "/api/unlock" && req.method === "POST") {
        const hash = await getSetting(db, "passcode_hash");
        const salt = await getSetting(db, "passcode_salt");
        if (!hash || !salt) return json(env, { error: "not_setup" }, 409);
        const { passcode } = await body(req);
        const attempt = await hashPasscode(String(passcode || ""), salt);
        if (!timingSafeEqual(attempt, hash)) return json(env, { error: "wrong_passcode" }, 401);
        return json(env, { token: await createSession(db) });
      }
      // NOTE: no in-app passcode-change endpoint by design. The owner changes
      // it only via the backend (see README: reset passcode in D1).

      // --- Everything below needs a family session ---
      if (!(await requireAuth(req, db))) return json(env, { error: "unauthorized" }, 401);

      if (path === "/api/items" && req.method === "GET") {
        return json(env, { items: await listItems(db), today: todayHK() });
      }
      if (path === "/api/items" && req.method === "POST") {
        const input = await body(req);
        const v = validateItem(input);
        if (v.error) return json(env, { error: v.error }, 400);
        await ensurePhotoColumns(db);
        const now = new Date().toISOString();
        const r = await db.prepare(
          "INSERT INTO items (name_zh, name_en, expiry, finished, photos, quantity, date_type, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?)"
        ).bind(v.name_zh, v.name_en, v.expiry, JSON.stringify(sanitizePhotos(input.photos) || []), v.quantity, v.date_type, now, now).run();
        return json(env, { id: r.meta.last_row_id }, 201);
      }
      const itemMatch = path.match(/^\/api\/items\/(\d+)(\/finished)?$/);
      if (itemMatch) {
        const id = Number(itemMatch[1]);
        if (itemMatch[2] && req.method === "POST") {
          const { finished } = await body(req);
          await db.prepare("UPDATE items SET finished = ?, updated_at = ? WHERE id = ?")
            .bind(finished ? 1 : 0, new Date().toISOString(), id).run();
          return json(env, { ok: true });
        }
        if (req.method === "PUT") {
          const input = await body(req);
          const v = validateItem(input);
          if (v.error) return json(env, { error: v.error }, 400);
          await ensurePhotoColumns(db);
          const photos = sanitizePhotos(input.photos);
          if (photos) {
            await db.prepare(
              "UPDATE items SET name_zh = ?, name_en = ?, expiry = ?, photos = ?, quantity = ?, date_type = ?, updated_at = ? WHERE id = ?"
            ).bind(v.name_zh, v.name_en, v.expiry, JSON.stringify(photos), v.quantity, v.date_type, new Date().toISOString(), id).run();
          } else {
            await db.prepare(
              "UPDATE items SET name_zh = ?, name_en = ?, expiry = ?, quantity = ?, date_type = ?, updated_at = ? WHERE id = ?"
            ).bind(v.name_zh, v.name_en, v.expiry, v.quantity, v.date_type, new Date().toISOString(), id).run();
          }
          return json(env, { ok: true });
        }
        if (req.method === "DELETE") {
          await db.prepare("DELETE FROM items WHERE id = ?").bind(id).run();
          return json(env, { ok: true });
        }
      }

      if (path === "/api/settings" && req.method === "GET") {
        const base = await reminderSettings(db);
        const usage = JSON.parse((await getSetting(db, "recog_usage")) || "{}");
        const utcToday = new Date().toISOString().slice(0, 10);
        return json(env, { ...base, ai_usage: {
          date: utcToday,
          recognitions_today: usage.date === utcToday ? (usage.count || 0) : 0,
          free_neurons_per_day: 10000,
          resets: "00:00 UTC (08:00 HKT)",
        }});
      }
      if (path === "/api/settings" && req.method === "PUT") {
        const input = await body(req);
        const days = sanitizeReminderDays(input.reminder_days);
        const time = isValidTime(input.daily_time) ? input.daily_time : DEFAULT_DAILY_TIME;
        await setSetting(db, "reminder_days", JSON.stringify(days));
        await setSetting(db, "daily_time", time);
        return json(env, { reminder_days: days, daily_time: time, windows: REMINDER_WINDOWS });
      }

      if (path === "/api/reminders" && req.method === "GET") {
        const items = await listItems(db);
        const settings = await reminderSettings(db);
        const today = todayHK();
        return json(env, {
          today, settings,
          groups: groupByReminderWindow(items, today, settings.reminder_days),
        });
      }

      if (path === "/api/recognize" && req.method === "POST") {
        const { images } = await body(req);
        try {
          const usage = JSON.parse((await getSetting(db, "recog_usage")) || "{}");
          const utcToday = new Date().toISOString().slice(0, 10);
          const count = (usage.date === utcToday ? (usage.count || 0) : 0) + 1;
          await setSetting(db, "recog_usage", JSON.stringify({ date: utcToday, count }));
        } catch {}
        const out = await recognize(env, images);
        if (out.error) return json(env, { error: out.error, detail: out.detail || null }, out.status);
        return json(env, out.result);
      }

      return json(env, { error: "not_found" }, 404);
    } catch (err) {
      return json(env, { error: "server_error" }, 500);
    }
  },
};
