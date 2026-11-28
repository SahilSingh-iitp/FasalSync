# Architecture

```mermaid
flowchart TD
  U[Farmer / Buyer / Admin] --> W[React + Vite Web]
  W -->|REST + JWT| S[Express API]
  S --> DB[(PostgreSQL)]
  S --> AI[FastAPI AI/ML]
  AI --> M[Matching and ranking]
  AI --> A[Listing assistant]
  AI --> D[Demand analytics]
  S -. future .-> P[Payment provider]
  S -. future .-> L[Logistics provider]
  S -. future .-> N[Email / SMS notifications]
```

## Trust boundaries
- Express is authoritative for identity, permissions, marketplace state and quantity allocation.
- PostgreSQL constraints and transactions protect critical state.
- Python AI services receive structured data and return recommendations. They do not write to marketplace tables.
- External integrations are disabled until credentials, compliance and operational processes are ready.
