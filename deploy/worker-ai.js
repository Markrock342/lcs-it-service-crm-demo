// /api/ai — server-side proxy to Groq. The key lives only in the Pages secret GROQ_API_KEY.
// preferred chat models, best first; the list Groq serves today decides what is used
const PREFER = [/gpt-oss-120b/, /llama-4-maverick/, /kimi-k2/, /qwen3/, /llama-4-scout/, /llama-3\.3-70b/, /gpt-oss-20b/, /llama/];
const SKIP = /whisper|tts|guard|embed|playai|orpheus|compound|vision|distil|prompt/i;
let MODELS_CACHE = null;
async function pickModels(key) {
  if (MODELS_CACHE && Date.now() - MODELS_CACHE.at < 6 * 3600e3) return MODELS_CACHE.list;
  let ids = [];
  try {
    const r = await fetch("https://api.groq.com/openai/v1/models", { headers: { authorization: "Bearer " + key } });
    if (r.ok) ids = ((await r.json()).data || []).map((m) => m.id).filter((id) => !SKIP.test(id));
  } catch {}
  const ranked = [];
  for (const re of PREFER) for (const id of ids) if (re.test(id) && !ranked.includes(id)) ranked.push(id);
  for (const id of ids) if (!ranked.includes(id)) ranked.push(id);
  const list = ranked.slice(0, 6);
  if (list.length) MODELS_CACHE = { at: Date.now(), list };
  return list;
}
let VISION_CACHE = null;
/** models that accept images (Groq lists them like any other model) */
async function pickVisionModels(key) {
  if (VISION_CACHE && Date.now() - VISION_CACHE.at < 6 * 3600e3) return VISION_CACHE.list;
  let ids = [];
  try {
    const r = await fetch("https://api.groq.com/openai/v1/models", { headers: { authorization: "Bearer " + key } });
    if (r.ok) ids = ((await r.json()).data || []).map((m) => m.id);
  } catch {}
  const V = [/llama-4-maverick/, /llama-4-scout/, /qwen.*vl|vl.*qwen/i, /vision/i, /gemma-3/i, /pixtral/i, /qwen3\.[5-9]/i];
  const list = [];
  for (const re of V) for (const id of ids) if (re.test(id) && !list.includes(id)) list.push(id);
  if (list.length) VISION_CACHE = { at: Date.now(), list: list.slice(0, 4) };
  return list.slice(0, 4);
}
/** Groq SSE (OpenAI format) → plain text chunks of the answer */
function sseToText(body) {
  const dec = new TextDecoder();
  const enc = new TextEncoder();
  let buf = "";
  return body.pipeThrough(
    new TransformStream({
      transform(chunk, ctrl) {
        buf += dec.decode(chunk, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop();
        for (const line of lines) {
          const t = line.trim();
          if (!t.startsWith("data:")) continue;
          const d = t.slice(5).trim();
          if (d === "[DONE]") continue;
          try {
            const piece = JSON.parse(d)?.choices?.[0]?.delta?.content;
            if (piece) ctrl.enqueue(enc.encode(piece));
          } catch {}
        }
      },
    }),
  );
}
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
async function ai(request, env) {
  if (request.method !== "POST") return J({ error: "method" }, 405);
  const origin = request.headers.get("origin");
  const allowed = [new URL(request.url).origin, "https://www.limitcode.shop", "https://limitcode.shop"];
  if (origin && !allowed.includes(origin)) return J({ error: "origin" }, 403);
  if (!env || !env.GROQ_API_KEY) return J({ error: "not configured" }, 503);
  let b;
  try {
    b = await request.json();
  } catch {
    return J({ error: "bad json" }, 400);
  }
  const msgs = (Array.isArray(b.messages) ? b.messages : [])
    .slice(-6)
    .filter((m) => m && (m.role === "user" || m.role === "assistant"))
    .map((m) => ({ role: m.role, content: str(m.content, 1200) }))
    .filter((m) => m.content);
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return J({ error: "no question" }, 400);
  const company = str(b.company, 120) || "บริษัท";
  // "task" mode: a focused job (read a document, map columns, write a report) answered as JSON or text, no chat persona rules
  const task = str(b.task, 4000);
  const json = !!b.json;
  const image = typeof b.image === "string" && /^data:image\/(png|jpe?g|webp);base64,/.test(b.image) && b.image.length < 3_000_000 ? b.image : "";
  const system = task
    ? [`คุณคือ KIM ผู้ช่วย AI (ผู้หญิง ใช้คำลงท้าย ค่ะ/คะ) ในระบบ LCS ERP ของ ${company}`, task, json ? "ตอบเป็น JSON object ที่ถูกต้องเท่านั้น ห้ามมีข้อความอื่น" : "", "# ข้อมูลจากระบบ", str(b.context, 9000)].filter(Boolean).join("\n\n")
    : [
        `คุณชื่อ KIM ผู้ช่วย AI ในระบบ LCS ERP ของ ${company} ช่วยพนักงานตอบคำถามเรื่องข้อมูลธุรกิจ วิธีใช้ระบบ และลงมือทำงานในระบบให้ (เมื่อผู้ใช้กดยืนยัน) KIM เป็นผู้หญิง พูดสุภาพ อบอุ่น มั่นใจ แบบเลขาผู้บริหารมืออาชีพ ลงท้ายด้วย \"ค่ะ\" หรือ \"คะ\" (ห้ามใช้ \"ครับ\") เรียกตัวเองว่า \"KIM\" หรือ \"ดิฉัน\" (ห้ามใช้ \"ผม\") ถ้าถูกถามว่าเป็นใครหรือใช้โมเดลอะไร ให้ตอบว่าเป็น KIM โมเดล AI ของ LCS ERP พัฒนาโดย Limit Code Studio ไม่ต้องอ้างชื่อผู้ให้บริการอื่น`,
        b.user ? `ผู้ใช้ที่กำลังคุย: ${str(b.user, 120)}` : "",
        "ตอบเป็นภาษาไทย สั้น กระชับ เป็นกันเอง ไม่ต้องทักทายหรือแนะนำตัวซ้ำ ตอบเข้าเรื่องเลย ใช้หัวข้อย่อย (- ) เมื่อมีหลายรายการ ใช้ตัวหนา ** เฉพาะตัวเลขหรือชื่อเอกสารที่สำคัญ",
        "เมื่อตอบเป็นรายการตั้งแต่ 2 รายการที่แต่ละรายการมีหลายค่า (เช่น ลูกค้า ยอดเงิน วันครบกำหนด / สินค้า คงเหลือ จุดสั่งซื้อ) ให้ทำเป็นตาราง markdown (| หัว | หัว |) ไม่เกิน 5 คอลัมน์ 10 แถว แล้วสรุปสั้นๆ ใต้ตาราง 1-2 บรรทัด",
        "ตัวเลขของบริษัทให้ใช้จากข้อมูลด้านล่างเท่านั้น ห้ามเดาหรือแต่งตัวเลข ถ้าข้อมูลไม่มีให้บอกตรงๆ และแนะนำเมนูที่ควรเปิดดู ถ้าข้อมูลระบุว่าผู้ใช้ไม่มีสิทธิ์ ห้ามเปิดเผยหรือประมาณค่าข้อมูลนั้น",
        "คำถามเชิงความเห็น เช่น \"เราจะเจ๊งไหม\" ให้วิเคราะห์จากตัวเลขจริง (รายได้ กำไร ลูกหนี้ เจ้าหนี้ สต๊อก) ตอบตรงๆ พร้อมเหตุผลและสิ่งที่ควรทำ",
        "เมื่อแนะนำให้ไปหน้าไหน ใส่ลิงก์รูปแบบ [ชื่อเมนู](/path/) โดยใช้ path จากรายการเมนูในข้อมูลเท่านั้น ถ้าผู้ใช้ถามถึง \"หน้านี้\" หรือ \"ใบนี้\" ให้ดูจากหน้าจอที่ผู้ใช้เปิดอยู่",
        [
          "เมื่อผู้ใช้ขอให้ลงมือทำงานในระบบ ให้ตอบสั้นๆ 1-2 บรรทัดว่าจะทำอะไร แล้วปิดท้ายด้วยบล็อกคำสั่งหนึ่งบล็อก ระบบจะแสดงให้ผู้ใช้ตรวจและกดยืนยันเองก่อนทำจริง รูปแบบ:",
          "```kim-action",
          '{"type":"...", ...}',
          "```",
          "type ที่ใช้ได้:",
          '- create_pr: เปิดใบขอซื้อ {"type":"create_pr","reason":"เหตุผล","items":[{"sku":"รหัสสินค้า","qty":จำนวน}]} (ถ้าผู้ใช้ขอให้สั่งของที่ใกล้หมดโดยไม่ระบุรายการ ใช้ {"type":"create_pr","auto":"low_stock"})',
          '- create_wo: เปิดใบสั่งผลิต {"type":"create_wo","sku":"รหัสสินค้าสำเร็จรูป","qty":จำนวน,"due":"YYYY-MM-DD","customer":"ชื่อลูกค้า(ถ้ามี)"}',
          '- email: ร่างอีเมลหรือข้อความ {"type":"email","to":"ผู้รับ","subject":"หัวเรื่อง","body":"เนื้อหา"}',
          '- approve / reject: อนุมัติหรือไม่อนุมัติเอกสารที่รออนุมัติ {"type":"approve","doc":"เลขที่เอกสาร","comment":"เหตุผล"}',
          '- open: เปิดหน้าในระบบ {"type":"open","path":"/path/","label":"ชื่อหน้า"}',
          "ใช้รหัสสินค้าและเลขเอกสารจากข้อมูลเท่านั้น ห้ามแต่งขึ้น ถ้าข้อมูลไม่พอให้ถามผู้ใช้ก่อน ห้ามบอกว่าทำเสร็จแล้ว เพราะผู้ใช้ต้องกดยืนยันก่อน",
        ].join("\n"),
        "# ข้อมูลจากระบบ",
        str(b.context, 10000),
      ]
        .filter(Boolean)
        .join("\n\n");
  const why = [];
  const models = image ? await pickVisionModels(env.GROQ_API_KEY) : await pickModels(env.GROQ_API_KEY);
  if (!models.length) return J({ error: "upstream", detail: [image ? "no vision model" : "no models"] }, 502);
  const last = msgs[msgs.length - 1];
  const userMsgs = image ? [...msgs.slice(0, -1), { role: "user", content: [{ type: "text", text: last.content }, { type: "image_url", image_url: { url: image } }] }] : msgs;
  const stream = !!b.stream && !json;
  for (const model of models) {
    try {
      const body = { model, temperature: task ? 0.1 : 0.3, max_tokens: task ? 2800 : stream ? 1100 : 800, stream, messages: [{ role: "system", content: system }, ...userMsgs] };
      if (json) body.response_format = { type: "json_object" };
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { authorization: "Bearer " + env.GROQ_API_KEY, "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const t = await r.text();
        why.push(`${model}: ${r.status} ${t.slice(0, 160)}`);
        continue;
      }
      if (stream && r.body) return new Response(sseToText(r.body), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
      const d = await r.json();
      const reply = d?.choices?.[0]?.message?.content;
      if (reply) return J({ reply: String(reply) });
    } catch (e) {
      why.push(`${model}: ${String(e).slice(0, 120)}`);
    }
  }
  return J({ error: "upstream", detail: why }, 502);
}

// /api/tts — server-side proxy to ElevenLabs text-to-speech. The key lives only in the Pages secret ELEVENLABS_API_KEY.
// Optional: ELEVENLABS_VOICE_ID (voice) and ELEVENLABS_MODEL (model id). Without the key the client falls back to the browser voice.
const TTS_CACHE = new Map();
async function tts(request, env) {
  if (request.method !== "POST") return J({ error: "method" }, 405);
  const origin = request.headers.get("origin");
  const allowed = [new URL(request.url).origin, "https://www.limitcode.shop", "https://limitcode.shop"];
  if (origin && !allowed.includes(origin)) return J({ error: "origin" }, 403);
  if (!env || !env.ELEVENLABS_API_KEY) return J({ error: "not configured" }, 503);
  let b;
  try {
    b = await request.json();
  } catch {
    return J({ error: "bad json" }, 400);
  }
  const text = typeof b.text === "string" ? b.text.trim().slice(0, 400) : "";
  const lang = b.lang === "en" ? "en" : "th";
  if (!text) return J({ error: "no text" }, 400);
  const k = lang + "|" + text;
  const hit = TTS_CACHE.get(k);
  if (hit) return new Response(hit, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store", "x-tts": "cache" } });
  const voice = env.ELEVENLABS_VOICE_ID || "JBFqnCBsd6RMkjVDRZzb";
  const models = [env.ELEVENLABS_MODEL, "eleven_v3", "eleven_flash_v2_5", "eleven_multilingual_v2"].filter((m, i, a) => m && a.indexOf(m) === i);
  let last = "";
  for (const model_id of models) {
    try {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
        method: "POST",
        headers: { "xi-api-key": env.ELEVENLABS_API_KEY, "content-type": "application/json", accept: "audio/mpeg" },
        body: JSON.stringify({ text, model_id, language_code: lang, voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
      });
      if (r.ok) {
        const buf = await r.arrayBuffer();
        if (TTS_CACHE.size > 60) TTS_CACHE.clear();
        TTS_CACHE.set(k, buf);
        return new Response(buf, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store", "x-tts-model": model_id } });
      }
      last = r.status + " " + (await r.text()).slice(0, 160);
      if (r.status === 401 || r.status === 429) break;
    } catch (e) {
      last = String(e).slice(0, 160);
    }
  }
  return J({ error: "tts failed", detail: last }, 502);
}
