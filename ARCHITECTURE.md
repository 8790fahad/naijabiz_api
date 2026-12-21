# NaijaBiz Intelligence — Architecture

## Separation from FlowBooks

This platform is a **standalone** pair of applications (`naijabiz_api`, `naijabiz_ui`). FlowBooks accounting/KYC code is not modified.

## Stack

- **API:** Node.js, Express, Sequelize, MySQL, JWT, Winston
- **Jobs:** BullMQ + Redis when available; durable DB-backed in-process runner otherwise
- **UI:** React, Vite, TypeScript, Tailwind, Recharts, Axios, Leaflet (OSM)

## Source adapters (permitted collection only)

Each adapter implements: `discoverBusinesses`, `extractBusinessDetails`, `normalizeBusinessData`, `validateBusinessData`, `getSourceMetadata`.

| Adapter | Access | Notes |
|---|---|---|
| OpenStreetMap Overpass | Public API | Primary nationwide discovery |
| Google Places | Official API key | Disabled until `GOOGLE_PLACES_API_KEY` is set |
| Licensed dataset import | Admin upload | CSV/JSON files the operator is licensed to use |
| Website enrichment | HTTP + robots.txt | Axios/Cheerio; skips auth walls, CAPTCHA, disallowed paths |

The engine **does not** bypass CAPTCHA, login, paywalls, or robots.txt.

## Collection flow

1. Admin clicks **Start Nationwide Extraction**.
2. A parent `CollectionJob` is created; one `CollectionTask` per state × OSM tag group (and tiles for dense states).
3. Workers query Overpass with rate limits, normalize, score quality, insert in batches with source attribution.
4. Duplicate *candidates* are stored for review (no auto-merge of uncertain matches).
5. Records with websites may be queued for robots.txt-respecting enrichment.
6. Dashboard stats are SQL aggregations over real tables.

Nationwide extraction reports **source coverage and progress**, never a claim that every Nigerian business has been collected.

## Schema (core)

Users / Roles / Permissions / Sessions → RBAC  
NigerianStates / LocalGovernmentAreas → geography  
Industries / BusinessCategories → classification  
BusinessSources → licence, robots, rate limits, health  
Businesses + Contacts + SocialLinks + FieldProvenance → records  
CollectionJobs / CollectionJobLogs / CollectionTasks → jobs  
BusinessVerifications → evidence trail  
DuplicateCandidates → review/merge  
ExportJobs → async Excel/CSV/JSON  
AuditLogs / CorrectionRequests → NDPA-oriented accountability
