// Vercel serverless function. vercel.json rewrites every /api/* and /docs
// request here; the NestJS app itself is compiled to backend/dist by
// `npm run build` before Vercel bundles this function.
module.exports = require('../backend/dist/serverless').default;
