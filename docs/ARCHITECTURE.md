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
- Python matching receives bounded, structured candidate sets and returns explainable recommendations. It does not write marketplace tables, reserve stock, or accept offers. Express accepts offers in a PostgreSQL transaction: it locks and revalidates the selected farmer listing, decrements stock, updates demand fulfillment, and records the transaction. In Docker, the AI service stays on the internal network; Express applies authentication, roles, and demand ownership checks.
- External integrations are disabled until credentials, compliance and operational processes are ready.
