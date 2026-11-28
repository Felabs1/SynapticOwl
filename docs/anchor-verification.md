# Anchor Verification - 2026-11-28
- Merged main (Firecrawl V2, liveDocs, coverage, grants)
- FIRECRAWL_API_KEY configured in .env
- npm run ingest -- anchor-docs --limit 40 -> 12 pages -> 72 chunks
- POST /api/retrieve with x-owl-secret (AGENT_WEBHOOK_SECRET) -> returns Account Space doc
Note: New discovery logic ingests 12 pages / 72 chunks vs old 237 chunks.
