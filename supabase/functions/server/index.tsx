import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "npm:@supabase/supabase-js";
import * as kv from "./kv_store.tsx";

const app = new Hono();

app.use("*", logger(console.log));
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const adminClient = () => createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
const anonClient = () => createClient(SUPABASE_URL, ANON_KEY);

async function getAuthUser(token: string) {
  const { data: { user }, error } = await anonClient().auth.getUser(token);
  if (error || !user) return null;
  return user;
}

// ─── Schedule helpers (all times evaluated in IST, the campus timezone) ─────────
function istNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  let hour = get("hour");
  if (hour === "24") hour = "00"; // some runtimes report midnight as 24
  return {
    day: get("weekday"), // e.g. "Monday"
    date: `${get("year")}-${get("month")}-${get("day")}`, // YYYY-MM-DD
    minutes: parseInt(hour, 10) * 60 + parseInt(get("minute"), 10),
  };
}

function toMinutes(hhmm: string): number | null {
  const [h, m] = (hhmm || "").split(":").map(Number);
  if (Number.isNaN(h)) return null;
  return h * 60 + (Number.isNaN(m) ? 0 : m);
}

function to12h(hhmm: string): string {
  const [hStr, m] = (hhmm || "").split(":");
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m ?? "00"} ${period}`;
}

// Returns the class currently in session per the timetable, or null.
function currentClass(timetable: Array<Record<string, string>>, now: { day: string; minutes: number }) {
  for (const e of timetable) {
    if (e.day !== now.day) continue;
    const start = toMinutes(e.startTime);
    const end = toMinutes(e.endTime);
    if (start === null || end === null) continue;
    if (now.minutes >= start && now.minutes < end) return e;
  }
  return null;
}

// Computes what students should see for a faculty member right now.
async function computeEffectiveStatus(email: string, meta: Record<string, string>, profile: Record<string, string>) {
  const now = istNow();

  if (profile.leaveDate === now.date) {
    return { status: "on-leave", location: "", availableUntil: "", statusNote: "On leave today" };
  }

  const ttStr = await kv.get(`timetable:${email}`);
  const timetable = ttStr ? JSON.parse(ttStr) : [];
  const cls = currentClass(timetable, now);
  if (cls) {
    return {
      status: "busy",
      location: cls.room || meta.officeRoom || profile.officeRoom || "",
      availableUntil: cls.endTime ? to12h(cls.endTime) : "",
      statusNote: cls.subject ? `Teaching ${cls.subject}` : "In class",
    };
  }

  return { status: "available", location: meta.officeRoom || profile.officeRoom || "", availableUntil: "", statusNote: "" };
}

// Remove any previously-seeded mock faculty so students only see real registrations.
// (Earlier versions seeded demo faculty into the KV store on first startup.)
async function removeMockFaculty() {
  const indexStr = await kv.get("faculty:index");
  if (!indexStr) return;

  const index: string[] = JSON.parse(indexStr);
  const keep: string[] = [];
  for (const email of index) {
    const str = await kv.get(`faculty:profile:${email}`);
    if (!str) continue;
    const profile = JSON.parse(str);
    if (profile.isMock) {
      await kv.del(`faculty:profile:${email}`);
    } else {
      keep.push(email);
    }
  }

  if (keep.length !== index.length) {
    await kv.set("faculty:index", JSON.stringify(keep));
    console.log(`Removed ${index.length - keep.length} mock faculty entries`);
  }
}

removeMockFaculty().catch(console.error);

// ─── Health ───────────────────────────────────────────────────────────────────
app.get("/make-server-8e27595f/health", (c) => c.json({ status: "ok" }));

// ─── Student Register ─────────────────────────────────────────────────────────
app.post("/make-server-8e27595f/auth/student/register", async (c) => {
  try {
    const { name, email, rollNo, course, year, password } = await c.req.json();

    if (!email?.endsWith("@vipstc.edu.in")) {
      return c.json({ error: "Must use a @vipstc.edu.in email address" }, 400);
    }
    if (!name || name.trim().length < 2) return c.json({ error: "Valid full name required" }, 400);
    if (!password || password.length < 6) return c.json({ error: "Password must be at least 6 characters" }, 400);

    const { data, error } = await adminClient().auth.admin.createUser({
      email,
      password,
      user_metadata: { name, role: "student", rollNo, course, year },
      email_confirm: true,
    });

    if (error) return c.json({ error: `Registration failed: ${error.message}` }, 400);

    await kv.set(`student:profile:${email}`, JSON.stringify({ name, email, rollNo, course, year, role: "student" }));

    const { data: signInData, error: signInError } = await anonClient().auth.signInWithPassword({ email, password });
    if (signInError) return c.json({ error: `Account created but auto-login failed: ${signInError.message}` }, 400);

    return c.json({ success: true, token: signInData.session.access_token, user: { name, email, role: "student" } });
  } catch (err) {
    console.log("Student register error:", err);
    return c.json({ error: `Server error during student registration: ${err}` }, 500);
  }
});

// ─── Student Login ────────────────────────────────────────────────────────────
app.post("/make-server-8e27595f/auth/student/login", async (c) => {
  try {
    const { email, password } = await c.req.json();

    const { data, error } = await anonClient().auth.signInWithPassword({ email, password });
    if (error) return c.json({ error: `Login failed: ${error.message}` }, 401);

    const meta = data.user.user_metadata;
    if (meta.role !== "student") return c.json({ error: "This email is registered as a faculty account. Use Faculty Login." }, 403);

    return c.json({ success: true, token: data.session.access_token, user: { name: meta.name, email, role: "student" } });
  } catch (err) {
    console.log("Student login error:", err);
    return c.json({ error: `Server error during student login: ${err}` }, 500);
  }
});

// ─── Faculty Register ─────────────────────────────────────────────────────────
app.post("/make-server-8e27595f/auth/faculty/register", async (c) => {
  try {
    const { name, email, employeeId, department, designation, phone, officeRoom, password } = await c.req.json();

    if (!email?.endsWith("@vipstc.edu.in")) return c.json({ error: "Must use a @vipstc.edu.in email address" }, 400);
    if (!password || password.length < 6) return c.json({ error: "Password must be at least 6 characters" }, 400);

    const { error } = await adminClient().auth.admin.createUser({
      email,
      password,
      user_metadata: { name, role: "faculty", employeeId, department, designation, phone, officeRoom },
      email_confirm: true,
    });

    if (error) return c.json({ error: `Registration failed: ${error.message}` }, 400);

    const profile = { name, email, employeeId, department, designation, phone, officeRoom, role: "faculty", status: "available", location: officeRoom, availableUntil: "", statusNote: "" };
    await kv.set(`faculty:profile:${email}`, JSON.stringify(profile));

    const indexStr = await kv.get("faculty:index");
    const index: string[] = indexStr ? JSON.parse(indexStr) : [];
    if (!index.includes(email)) {
      index.push(email);
      await kv.set("faculty:index", JSON.stringify(index));
    }

    const { data: signInData, error: signInError } = await anonClient().auth.signInWithPassword({ email, password });
    if (signInError) return c.json({ error: `Account created but auto-login failed: ${signInError.message}` }, 400);

    return c.json({ success: true, token: signInData.session.access_token, user: profile });
  } catch (err) {
    console.log("Faculty register error:", err);
    return c.json({ error: `Server error during faculty registration: ${err}` }, 500);
  }
});

// ─── Faculty Login ────────────────────────────────────────────────────────────
app.post("/make-server-8e27595f/auth/faculty/login", async (c) => {
  try {
    const { email, password } = await c.req.json();

    const { data, error } = await anonClient().auth.signInWithPassword({ email, password });
    if (error) return c.json({ error: `Login failed: ${error.message}` }, 401);

    const meta = data.user.user_metadata;
    if (meta.role !== "faculty") return c.json({ error: "This email is registered as a student account. Use Student Login." }, 403);

    const profileStr = await kv.get(`faculty:profile:${email}`);
    let profile = profileStr ? JSON.parse(profileStr) : null;

    // Ensure faculty has a KV profile + index entry so students can see them.
    // This backfills accounts created manually in Supabase or before indexing existed.
    if (!profile) {
      profile = {
        name: meta.name,
        email,
        employeeId: meta.employeeId ?? "",
        department: meta.department ?? "",
        designation: meta.designation ?? "",
        phone: meta.phone ?? "",
        officeRoom: meta.officeRoom ?? "",
        role: "faculty",
        status: "available",
        location: meta.officeRoom ?? "",
        availableUntil: "",
        statusNote: "",
      };
      await kv.set(`faculty:profile:${email}`, JSON.stringify(profile));
    }

    const indexStr = await kv.get("faculty:index");
    const index: string[] = indexStr ? JSON.parse(indexStr) : [];
    if (!index.includes(email)) {
      index.push(email);
      await kv.set("faculty:index", JSON.stringify(index));
    }

    return c.json({
      success: true,
      token: data.session.access_token,
      user: { name: meta.name, email, role: "faculty", department: meta.department, designation: meta.designation, employeeId: meta.employeeId, phone: meta.phone, officeRoom: meta.officeRoom, ...profile },
    });
  } catch (err) {
    console.log("Faculty login error:", err);
    return c.json({ error: `Server error during faculty login: ${err}` }, 500);
  }
});

// ─── Get All Faculty ──────────────────────────────────────────────────────────
app.get("/make-server-8e27595f/faculty", async (c) => {
  try {
    // Source of truth is Supabase Auth: registration/login happen directly against
    // Supabase, so we enumerate all auth users and keep those with role "faculty".
    // KV profiles only hold live status info, which we merge in when present.
    const admin = adminClient();
    const faculty: Record<string, unknown>[] = [];

    let page = 1;
    const perPage = 1000;
    // Paginate through all users so no faculty is missed.
    while (true) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
      if (error) return c.json({ error: `Failed to list auth users: ${error.message}` }, 500);

      const users = data?.users ?? [];
      for (const u of users) {
        const meta = (u.user_metadata ?? {}) as Record<string, string>;
        if (meta.role !== "faculty" || !u.email) continue;

        const profileStr = await kv.get(`faculty:profile:${u.email}`);
        const profile = profileStr ? JSON.parse(profileStr) : {};

        // Status is derived live from leave + timetable, not from a stored value.
        const effective = await computeEffectiveStatus(u.email, meta, profile);

        faculty.push({
          name: meta.name ?? u.email.split("@")[0],
          email: u.email,
          role: "faculty",
          department: meta.department ?? "Not set",
          designation: meta.designation ?? "Faculty",
          employeeId: meta.employeeId ?? "",
          phone: meta.phone ?? "",
          officeRoom: meta.officeRoom ?? "",
          status: effective.status,
          location: effective.location,
          availableUntil: effective.availableUntil,
          statusNote: effective.statusNote,
          leaveDate: profile.leaveDate ?? "",
          updatedAt: profile.updatedAt,
        });
      }

      if (users.length < perPage) break;
      page++;
    }

    return c.json({ faculty });
  } catch (err) {
    console.log("Get faculty error:", err);
    return c.json({ error: `Failed to fetch faculty list: ${err}` }, 500);
  }
});

// ─── Update Faculty Status ────────────────────────────────────────────────────
app.put("/make-server-8e27595f/faculty/status", async (c) => {
  try {
    const token = c.req.header("Authorization")?.split(" ")[1];
    if (!token) return c.json({ error: "Unauthorized: no token provided" }, 401);

    const user = await getAuthUser(token);
    if (!user || user.user_metadata.role !== "faculty") return c.json({ error: "Unauthorized: faculty token required" }, 401);

    const { status, location, availableUntil, statusNote } = await c.req.json();
    const email = user.email!;

    const profileStr = await kv.get(`faculty:profile:${email}`);
    // Faculty register/login directly against Supabase Auth, so a KV profile may
    // not exist yet. Seed it from the auth user's metadata on first status update.
    const meta = user.user_metadata as Record<string, string>;
    const profile = profileStr
      ? JSON.parse(profileStr)
      : {
          name: meta.name ?? email.split("@")[0],
          email,
          role: "faculty",
          department: meta.department ?? "",
          designation: meta.designation ?? "",
          employeeId: meta.employeeId ?? "",
          phone: meta.phone ?? "",
          officeRoom: meta.officeRoom ?? "",
        };
    const updated = { ...profile, status, location, availableUntil, statusNote, updatedAt: new Date().toISOString() };
    await kv.set(`faculty:profile:${email}`, JSON.stringify(updated));

    // Auto-mark pending notification requests as notified when faculty goes available
    let notifiedCount = 0;
    if (status === "available") {
      const notifIdxStr = await kv.get(`faculty:notifications:${email}`);
      const notifIds: string[] = notifIdxStr ? JSON.parse(notifIdxStr) : [];
      for (const nid of notifIds) {
        const notifStr = await kv.get(`notification:${nid}`);
        if (!notifStr) continue;
        const notif = JSON.parse(notifStr);
        if (notif.status === "pending") {
          notif.status = "notified";
          notif.notifiedAt = new Date().toISOString();
          await kv.set(`notification:${nid}`, JSON.stringify(notif));
          notifiedCount++;
        }
      }
    }

    return c.json({ success: true, profile: updated, notifiedCount });
  } catch (err) {
    console.log("Update faculty status error:", err);
    return c.json({ error: `Failed to update status: ${err}` }, 500);
  }
});

// ─── Toggle "On Leave Today" ──────────────────────────────────────────────────
app.put("/make-server-8e27595f/faculty/leave", async (c) => {
  try {
    const token = c.req.header("Authorization")?.split(" ")[1];
    if (!token) return c.json({ error: "Unauthorized: no token provided" }, 401);

    const user = await getAuthUser(token);
    if (!user || user.user_metadata.role !== "faculty") return c.json({ error: "Unauthorized: faculty token required" }, 401);

    const { onLeave } = await c.req.json();
    const email = user.email!;
    const meta = user.user_metadata as Record<string, string>;

    const profileStr = await kv.get(`faculty:profile:${email}`);
    const profile = profileStr
      ? JSON.parse(profileStr)
      : {
          name: meta.name ?? email.split("@")[0],
          email,
          role: "faculty",
          department: meta.department ?? "",
          designation: meta.designation ?? "",
          employeeId: meta.employeeId ?? "",
          phone: meta.phone ?? "",
          officeRoom: meta.officeRoom ?? "",
        };

    const today = istNow().date;
    if (onLeave) {
      profile.leaveDate = today;
    } else {
      delete profile.leaveDate;
    }
    await kv.set(`faculty:profile:${email}`, JSON.stringify(profile));

    // Returning from leave makes the faculty reachable again — alert waiting students.
    let notifiedCount = 0;
    if (!onLeave) {
      const notifIdxStr = await kv.get(`faculty:notifications:${email}`);
      const notifIds: string[] = notifIdxStr ? JSON.parse(notifIdxStr) : [];
      for (const nid of notifIds) {
        const notifStr = await kv.get(`notification:${nid}`);
        if (!notifStr) continue;
        const notif = JSON.parse(notifStr);
        if (notif.status === "pending") {
          notif.status = "notified";
          notif.notifiedAt = new Date().toISOString();
          await kv.set(`notification:${nid}`, JSON.stringify(notif));
          notifiedCount++;
        }
      }
    }

    return c.json({ success: true, profile, leaveDate: onLeave ? today : null, notifiedCount });
  } catch (err) {
    console.log("Set leave error:", err);
    return c.json({ error: `Failed to update leave status: ${err}` }, 500);
  }
});

// ─── Get Faculty Timetable ────────────────────────────────────────────────────
app.get("/make-server-8e27595f/faculty/timetable", async (c) => {
  try {
    const token = c.req.header("Authorization")?.split(" ")[1];
    if (!token) return c.json({ error: "Unauthorized" }, 401);
    const user = await getAuthUser(token);
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const timetableStr = await kv.get(`timetable:${user.email}`);
    return c.json({ timetable: timetableStr ? JSON.parse(timetableStr) : [] });
  } catch (err) {
    console.log("Get timetable error:", err);
    return c.json({ error: `Failed to fetch timetable: ${err}` }, 500);
  }
});

// ─── Save Faculty Timetable ───────────────────────────────────────────────────
app.put("/make-server-8e27595f/faculty/timetable", async (c) => {
  try {
    const token = c.req.header("Authorization")?.split(" ")[1];
    if (!token) return c.json({ error: "Unauthorized" }, 401);
    const user = await getAuthUser(token);
    if (!user || user.user_metadata.role !== "faculty") return c.json({ error: "Unauthorized" }, 401);

    const { timetable } = await c.req.json();
    await kv.set(`timetable:${user.email}`, JSON.stringify(timetable));
    return c.json({ success: true });
  } catch (err) {
    console.log("Save timetable error:", err);
    return c.json({ error: `Failed to save timetable: ${err}` }, 500);
  }
});

// ─── Analyze Timetable Photo with Gemini ──────────────────────────────────────
app.post("/make-server-8e27595f/faculty/timetable/analyze", async (c) => {
  try {
    const token = c.req.header("Authorization")?.split(" ")[1];
    if (!token) return c.json({ error: "Unauthorized" }, 401);
    const user = await getAuthUser(token);
    if (!user || user.user_metadata.role !== "faculty") return c.json({ error: "Unauthorized: faculty token required" }, 401);

    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) return c.json({ error: "Gemini API key is not configured on the server" }, 500);

    const { image } = await c.req.json();
    if (!image || typeof image !== "string") return c.json({ error: "No image provided" }, 400);

    // Image arrives as a data URL: "data:image/png;base64,XXXX". Split off the parts.
    const match = image.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
    if (!match) return c.json({ error: "Image must be a base64 data URL" }, 400);
    const mimeType = match[1];
    const base64Data = match[2];

    const prompt =
      "You are reading a college faculty timetable from an image. Extract every scheduled class/lecture you can find. " +
      "Return ONLY the classes the faculty has to teach. For each class provide: day (one of Monday, Tuesday, Wednesday, " +
      "Thursday, Friday, Saturday), startTime and endTime in 24-hour HH:MM format, subject (the course/subject name, empty " +
      "string if unclear), and room (the room/lab, empty string if not shown). If a class spans multiple periods, merge it " +
      "into a single entry. Ignore breaks, lunch, and free periods.";

    const requestBody = JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType, data: base64Data } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            classes: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  day: { type: "STRING" },
                  startTime: { type: "STRING" },
                  endTime: { type: "STRING" },
                  subject: { type: "STRING" },
                  room: { type: "STRING" },
                },
                required: ["day", "startTime", "endTime"],
              },
            },
          },
          required: ["classes"],
        },
      },
    });

    // Gemini occasionally returns transient 429/503s — retry a couple of times with backoff.
    let geminiRes: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: requestBody },
      );
      if (geminiRes.ok || (geminiRes.status !== 429 && geminiRes.status !== 503)) break;
      if (attempt < 2) await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }

    if (!geminiRes || !geminiRes.ok) {
      const errText = geminiRes ? await geminiRes.text() : "no response";
      console.log("Gemini API error:", geminiRes?.status, errText);

      // Surface a clean, actionable message instead of the raw Google JSON.
      if (geminiRes?.status === 429) {
        const zeroQuota = errText.includes("limit: 0");
        return c.json({
          error: zeroQuota
            ? "Your Gemini API key has no available quota (limit: 0). Create a free key at aistudio.google.com/apikey, or enable billing on the key's Google Cloud project, then re-upload it."
            : "Gemini rate limit reached. Please wait a minute and try again.",
        }, 429);
      }
      if (geminiRes?.status === 400 && errText.includes("API key not valid")) {
        return c.json({ error: "The configured Gemini API key is invalid. Please re-upload a valid key." }, 400);
      }

      // Surface Gemini's own message so the real cause is visible, not just a status code.
      let detail = errText;
      try {
        detail = JSON.parse(errText)?.error?.message ?? errText;
      } catch (_) { /* keep raw text */ }
      return c.json({ error: `Gemini request failed (${geminiRes?.status}): ${detail}` }, 502);
    }

    const geminiData = await geminiRes.json();
    const text = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      console.log("Gemini returned no text:", JSON.stringify(geminiData));
      return c.json({ error: "Gemini did not return any timetable data" }, 502);
    }

    let parsed: { classes?: Array<Record<string, string>> };
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      console.log("Failed to parse Gemini JSON:", text);
      return c.json({ error: `Could not parse timetable from Gemini response: ${e}` }, 502);
    }

    const validDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const timetable = (parsed.classes ?? [])
      .filter((c) => validDays.includes(c.day) && c.startTime && c.endTime)
      .map((c, i) => ({
        id: Date.now() + i,
        day: c.day,
        startTime: c.startTime,
        endTime: c.endTime,
        subject: c.subject ?? "",
        room: c.room ?? "",
      }));

    return c.json({ timetable, count: timetable.length });
  } catch (err) {
    console.log("Analyze timetable error:", err);
    return c.json({ error: `Failed to analyze timetable photo: ${err}` }, 500);
  }
});

// ─── Create Notification Request ──────────────────────────────────────────────
app.post("/make-server-8e27595f/notifications", async (c) => {
  try {
    const token = c.req.header("Authorization")?.split(" ")[1];
    if (!token) return c.json({ error: "Unauthorized" }, 401);
    const user = await getAuthUser(token);
    if (!user || user.user_metadata.role !== "student") return c.json({ error: "Unauthorized: student token required" }, 401);

    const { facultyEmail, facultyName, phone } = await c.req.json();
    const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    const notification = {
      id,
      studentEmail: user.email,
      studentName: user.user_metadata.name,
      facultyEmail,
      facultyName,
      phone: phone || "",
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    await kv.set(`notification:${id}`, JSON.stringify(notification));

    const sIdxStr = await kv.get(`student:notifications:${user.email}`);
    const sIdx: string[] = sIdxStr ? JSON.parse(sIdxStr) : [];
    sIdx.push(id);
    await kv.set(`student:notifications:${user.email}`, JSON.stringify(sIdx));

    const fIdxStr = await kv.get(`faculty:notifications:${facultyEmail}`);
    const fIdx: string[] = fIdxStr ? JSON.parse(fIdxStr) : [];
    fIdx.push(id);
    await kv.set(`faculty:notifications:${facultyEmail}`, JSON.stringify(fIdx));

    return c.json({ success: true, notification });
  } catch (err) {
    console.log("Create notification error:", err);
    return c.json({ error: `Failed to create notification request: ${err}` }, 500);
  }
});

// ─── Get Student Notifications ────────────────────────────────────────────────
app.get("/make-server-8e27595f/notifications/student", async (c) => {
  try {
    const token = c.req.header("Authorization")?.split(" ")[1];
    if (!token) return c.json({ error: "Unauthorized" }, 401);
    const user = await getAuthUser(token);
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const idxStr = await kv.get(`student:notifications:${user.email}`);
    const ids: string[] = idxStr ? JSON.parse(idxStr) : [];
    const notifications = (await Promise.all(ids.map(async (id) => {
      const str = await kv.get(`notification:${id}`);
      return str ? JSON.parse(str) : null;
    }))).filter(Boolean);

    return c.json({ notifications });
  } catch (err) {
    console.log("Get student notifications error:", err);
    return c.json({ error: `Failed to fetch notifications: ${err}` }, 500);
  }
});

// ─── Cancel Notification ──────────────────────────────────────────────────────
app.delete("/make-server-8e27595f/notifications/:id", async (c) => {
  try {
    const token = c.req.header("Authorization")?.split(" ")[1];
    if (!token) return c.json({ error: "Unauthorized" }, 401);
    const user = await getAuthUser(token);
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const id = c.req.param("id");
    await kv.del(`notification:${id}`);

    const idxStr = await kv.get(`student:notifications:${user.email}`);
    const ids: string[] = idxStr ? JSON.parse(idxStr) : [];
    await kv.set(`student:notifications:${user.email}`, JSON.stringify(ids.filter((i) => i !== id)));

    return c.json({ success: true });
  } catch (err) {
    console.log("Cancel notification error:", err);
    return c.json({ error: `Failed to cancel notification: ${err}` }, 500);
  }
});

// ─── Get Faculty Pending Notifications ───────────────────────────────────────
app.get("/make-server-8e27595f/notifications/faculty", async (c) => {
  try {
    const token = c.req.header("Authorization")?.split(" ")[1];
    if (!token) return c.json({ error: "Unauthorized" }, 401);
    const user = await getAuthUser(token);
    if (!user || user.user_metadata.role !== "faculty") return c.json({ error: "Unauthorized" }, 401);

    const idxStr = await kv.get(`faculty:notifications:${user.email}`);
    const ids: string[] = idxStr ? JSON.parse(idxStr) : [];
    const notifications = (await Promise.all(ids.map(async (id) => {
      const str = await kv.get(`notification:${id}`);
      return str ? JSON.parse(str) : null;
    }))).filter((n) => n && n.status === "pending");

    return c.json({ notifications });
  } catch (err) {
    console.log("Get faculty notifications error:", err);
    return c.json({ error: `Failed to fetch faculty notifications: ${err}` }, 500);
  }
});

// ─── Mark Notification as Notified ───────────────────────────────────────────
app.put("/make-server-8e27595f/notifications/:id/notified", async (c) => {
  try {
    const token = c.req.header("Authorization")?.split(" ")[1];
    if (!token) return c.json({ error: "Unauthorized" }, 401);
    const user = await getAuthUser(token);
    if (!user || user.user_metadata.role !== "faculty") return c.json({ error: "Unauthorized" }, 401);

    const id = c.req.param("id");
    const notifStr = await kv.get(`notification:${id}`);
    if (!notifStr) return c.json({ error: "Notification not found" }, 404);

    const notif = JSON.parse(notifStr);
    notif.status = "notified";
    notif.notifiedAt = new Date().toISOString();
    await kv.set(`notification:${id}`, JSON.stringify(notif));

    return c.json({ success: true });
  } catch (err) {
    console.log("Mark notified error:", err);
    return c.json({ error: `Failed to mark as notified: ${err}` }, 500);
  }
});

Deno.serve(app.fetch);
