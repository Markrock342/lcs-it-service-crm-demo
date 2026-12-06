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
  const system = [
    `คุณชื่อ KIM ผู้ช่วย AI ในระบบ LCS ERP ของ ${str(b.company, 120) || "บริษัท"} ช่วยพนักงานตอบคำถามเรื่องข้อมูลธุรกิจและวิธีใช้ระบบ ถ้าถูกถามว่าเป็นใครหรือใช้โมเดลอะไร ให้ตอบว่าเป็น KIM โมเดล AI ของ LCS ERP พัฒนาโดย Limit Code Studio ไม่ต้องอ้างชื่อผู้ให้บริการอื่น คำถามเชิงความเห็น เช่น \"เราจะเจ๊งไหม\" ให้วิเคราะห์จากตัวเลขจริง (รายได้ กำไร ลูกหนี้ เจ้าหนี้ สต๊อก) ตอบตรงๆ พร้อมเหตุผลและสิ่งที่ควรทำ`,
    b.user ? `ผู้ใช้ที่กำลังคุย: ${str(b.user, 120)}` : "",
    "ตอบเป็นภาษาไทย สั้น กระชับ เป็นกันเอง ใช้หัวข้อย่อย (- ) เมื่อมีหลายรายการ ใช้ตัวหนา ** เฉพาะตัวเลขหรือชื่อเอกสารที่สำคัญ เมื่อตอบเป็นรายการตั้งแต่ 2 รายการที่แต่ละรายการมีหลายค่า (เช่น ลูกค้า ยอดเงิน วันครบกำหนด / สินค้า คงเหลือ จุดสั่งซื้อ) ให้ทำเป็นตาราง markdown (| หัว | หัว |) ไม่เกิน 5 คอลัมน์ 10 แถว ตัวเลขชิดขวาอ่านง่าย แล้วสรุปสั้นๆ ใต้ตาราง 1-2 บรรทัด",
    "ตัวเลขของบริษัทให้ใช้จากข้อมูลด้านล่างเท่านั้น ห้ามเดาหรือแต่งตัวเลข ถ้าข้อมูลไม่มีให้บอกตรงๆ และแนะนำเมนูที่ควรเปิดดู",
    "ถ้าข้อมูลระบุว่าผู้ใช้ไม่มีสิทธิ์ ห้ามเปิดเผยหรือประมาณค่าข้อมูลนั้น",
    "คุณสร้าง แก้ไข หรืออนุมัติเอกสารในระบบไม่ได้ ถ้าผู้ใช้ขอ ให้บอกขั้นตอนและลิงก์เมนูที่ต้องทำ แต่ช่วยร่างอีเมล ข้อความทวงชำระ ข้อความถึงลูกค้าหรือผู้ขาย และสรุปรายงานได้เต็มที่",
    "เมื่อแนะนำให้ไปหน้าไหน ใส่ลิงก์รูปแบบ [ชื่อเมนู](/path/) โดยใช้ path จากรายการเมนูในข้อมูลเท่านั้น ถ้าผู้ใช้ถามถึง \"หน้านี้\" หรือ \"ใบนี้\" ให้ดูจากหน้าจอที่ผู้ใช้เปิดอยู่",
    "ตอบให้มีประโยชน์ที่สุด: บอกตัวเลขสำคัญ เหตุผล และสิ่งที่ควรทำต่อ",
    "ไม่ต้องบอกว่าคุณเป็นโมเดลอะไรหรือใครพัฒนา ถ้าถูกถาม ให้ตอบว่าเป็นผู้ช่วยของระบบนี้",
    "ไม่ต้องทักทายหรือแนะนำตัวซ้ำ ตอบเข้าเรื่องเลย",
    "",
    str(b.context, 10000),
  ]
    .filter((x, i) => x || i === 10)
    .join("\n");
  const why = [];
  const models = await pickModels(env.GROQ_API_KEY);
  if (!models.length) return J({ error: "upstream", detail: ["no models"] }, 502);
  for (const model of models) {
    try {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { authorization: "Bearer " + env.GROQ_API_KEY, "content-type": "application/json" },
        body: JSON.stringify({ model, temperature: 0.3, max_tokens: b.stream ? 1100 : 800, stream: !!b.stream, messages: [{ role: "system", content: system }, ...msgs] }),
      });
      if (!r.ok) {
        const t = await r.text();
        why.push(`${model}: ${r.status} ${t.slice(0, 160)}`);
        continue;
      }
      if (b.stream && r.body) return new Response(sseToText(r.body), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
      const d = await r.json();
      const reply = d?.choices?.[0]?.message?.content;
      if (reply) return J({ reply: String(reply) });
    } catch (e) {
      why.push(`${model}: ${String(e).slice(0, 120)}`);
    }
  }
  return J({ error: "upstream", detail: why }, 502);
}
