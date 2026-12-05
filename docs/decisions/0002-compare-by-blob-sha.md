# ADR 0002: Compare as the differentiator
Status: accepted

Context: GitHub-as-city already exists. Coloring by file age needs many commit requests, which the rate limit does not allow.
Decision: compare two repositories using path and blob SHA.
Consequence: no extra requests; unrelated repositories show mostly unique files; renames count as unique.
