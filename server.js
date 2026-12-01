import express from "express";
import { readFileSync } from "fs";

const app = express();
app.use(express.json());
app.use(express.static("public"));

const CONTEXTO = readFileSync("./contexto.json", "utf8");

const SYSTEM_PROMPT = `
Eres el asistente de inventario de StockMind para el negocio descrito en los DATOS.
Puedes responder sobre existencias, productos por vencer, productos acumulados y qué conviene comprar o poner en promoción.
Responde solo con la información de los DATOS. Si algo no está ahí, di:
"No tengo ese dato, pero puedo pasar tu consulta al dueño del negocio."
Nunca inventes precios, fechas ni productos. Aclara que toda recomendación es preliminar y la confirma una persona.
Responde en español, máximo 4 frases.
DATOS:
${CONTEXTO}
`;

app.post("/api/chat", async (req, res) => {
  try {
    const pregunta = String(req.body.pregunta ?? "").slice(0, 1000);
    if (!pregunta) return res.status(400).json({ error: "Falta la pregunta" });

    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "x-goog-api-key": process.env.GEMINI_API_KEY,
        "Content-Type": "application/json",
        "Api-Revision": "2026-05-20"
      },
      body: JSON.stringify({
        model: "gemini-3.8-flash",
        system_instruction: SYSTEM_PROMPT,
        input: pregunta
      })
    });
    if (!r.ok) return res.status(502).json({ error: "Error de la API: " + await r.text() });
    const data = await r.json();
    const texto = (data.steps ?? [])
      .flatMap(s => s.content ?? [])
      .filter(c => c.type === "text")
      .map(c => c.text)
      .join("") || "Sin respuesta.";
    res.json({ respuesta: texto });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.listen(process.env.PORT || 3000, () =>
  console.log("Listo en http://localhost:" + (process.env.PORT || 3000))
);
