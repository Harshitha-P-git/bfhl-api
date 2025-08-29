import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json({ limit: "256kb", strict: true }));

// ---- validation schema ----
const reqSchema = z.object({
  data: z.array(z.union([z.string(), z.number(), z.boolean(), z.null()]))
});

// ---- helpers ----
const isNumericString = (s) => /^[+-]?\d+$/.test(s);
const isAlphaString   = (s) => /^[A-Za-z]+$/.test(s);
const isAllSpecial    = (s) => /^[^A-Za-z0-9]+$/.test(s);
const extractAlphaChars = (token) => token.match(/[A-Za-z]/g) ?? [];
const extractSpecialChars = (token) => token.match(/[^A-Za-z0-9]/g) ?? [];
const toAlternatingCaps = (chars) => {
  const rev = [...chars].reverse();
  return rev.map((ch, i) => (i % 2 === 0 ? ch.toUpperCase() : ch.toLowerCase())).join("");
};

// ---- routes ----
app.get("/", (_req, res) => {
  res.json({ ok: true, msg: "Use POST /bfhl" });
});

app.get("/healthz", (_req, res) => res.status(200).send("ok"));

app.post("/bfhl", (req, res) => {
  const parsed = reqSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      is_success: false,
      error: "Invalid payload. Expect { data: [...] }"
    });
  }

  const { data } = parsed.data;

  const envName = (process.env.FULL_NAME || "first_last").toLowerCase();
  const envDob  = process.env.DOB_DDMMYYYY || "01012000";
  const email   = process.env.EMAIL || "me@example.com";
  const roll    = process.env.ROLL_NUMBER || "ROLL123";

  const even_numbers = [];
  const odd_numbers = [];
  const alphabets = [];
  const special_characters = [];
  let sumBig = 0n;

  // collect all alphabetic characters from entire input
  const alphaCharsAll = [];

  for (const item of data) {
    const s = String(item);

    // for concat_string, take all alphabetic characters (even inside mixed tokens)
    alphaCharsAll.push(...extractAlphaChars(s));

    if (isNumericString(s)) {
      const lastDigit = Math.abs(parseInt(s[s.length - 1], 10));
      (lastDigit % 2 === 0 ? even_numbers : odd_numbers).push(s);
      try { sumBig += BigInt(s); } catch {}
    } else if (isAlphaString(s)) {
      alphabets.push(s.toUpperCase());
    } else {
      if (isAllSpecial(s)) {
        special_characters.push(s);               // keep token as-is if it’s purely special
      } else {
        special_characters.push(...extractSpecialChars(s)); // pull just special chars from mixed
      }
    }
  }

  const concat_string = toAlternatingCaps(alphaCharsAll);

  return res.status(200).json({
    is_success: true,
    user_id: `${envName}_${envDob}`,
    email,
    roll_number: roll,
    odd_numbers,
    even_numbers,
    alphabets,
    special_characters,
    sum: sumBig.toString(),
    concat_string
  });
});

// ---- start ----
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`bfhl api listening on :${port}`));
