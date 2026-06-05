from fastapi import FastAPI
from app.routes import router as ml_router

app = FastAPI()
app.include_router(ml_router, prefix="/api/ml", tags=["ml"])

@app.get("/")
def root():
    return {"status": "ML service running", "routes": ["/api/ml/analyze", "/api/ml/longitudinal-analysis"]}


@app.get("/health")
def health():
    return {"status": "ok"}
