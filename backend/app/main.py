from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import ensure_directories
from app.database import Base, engine
from app.routers import assets, compression, generation, health, reconstruction
from app.services.mesh_catalog import ensure_sample_meshes


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_directories()
    Base.metadata.create_all(bind=engine)
    ensure_sample_meshes()
    yield


app = FastAPI(
    title="3D Studio AI API",
    description="3D Shape Generation, 3D Gaussian Splatting Reconstruction, and Model Compression API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(generation.router)
app.include_router(reconstruction.router)
app.include_router(compression.router)
app.include_router(assets.router)
