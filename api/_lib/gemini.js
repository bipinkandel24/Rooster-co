// Which Gemini models to use, in order. Both names come from the environment
// so a model can be changed in Vercel without touching the code.
const PRIMARY = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const FALLBACK = process.env.GEMINI_MODEL_FALLBACK || "gemini-3.6-flash";

export const GEMINI_MODELS = [...new Set([PRIMARY, FALLBACK])];

/** A refused key won't be fixed by trying another model. */
export const isKeyProblem = (status) => status === 401 || status === 403;
