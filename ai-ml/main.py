from fastapi import FastAPI
from matching.routes import router as matching_router
from onboarding_assistant.routes import router as assistant_router
from demand_matching.routes import router as demand_router
from demand_analytics.routes import router as analytics_router

app = FastAPI(title="FasalSync AI Services", version="0.1.0")
app.include_router(matching_router, prefix="/matching", tags=["matching"])
app.include_router(assistant_router, prefix="/assistant", tags=["listing assistant"])
app.include_router(demand_router, prefix="/demand-matching", tags=["demand matching"])
app.include_router(analytics_router, prefix="/analytics", tags=["analytics"])

@app.get("/health")
def health():
    return {"status":"ok","service":"fasalsync-ai"}
