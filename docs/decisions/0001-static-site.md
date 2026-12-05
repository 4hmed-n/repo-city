# ADR 0001: Static site, no backend
Status: accepted

Context: free hosting, no secrets to protect.
Decision: the browser calls the public GitHub API directly.
Consequence: 60 requests per hour per visitor IP; no private repos.
