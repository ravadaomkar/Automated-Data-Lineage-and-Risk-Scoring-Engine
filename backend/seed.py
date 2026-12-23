from app.database import Base, SessionLocal, engine
from app.main import build_sample_payload, ingest_one

if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        for _ in range(24):
            ingest_one(db, build_sample_payload())
        print("Seeded 24 transactions.")
    finally:
        db.close()
