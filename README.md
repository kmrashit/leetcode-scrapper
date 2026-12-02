# Leetcode Standalone Service

Standalone Bun + Express + MongoDB service for fetching LeetCode problems, caching AI explanations in MongoDB, and searching stored DSA questions.

## Setup

```bash
bun install
cp .env.example .env
bun run dev
```

## Endpoints

- `GET /health`
- `GET /services/leetcode/explain?url=https://leetcode.com/problems/two-sum/&codelang=python`
- `GET /services/leetcode/search?searchKey=two+sum`
