from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class TransactionRecord(Base):
    __tablename__ = "transactions"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    block_number: Mapped[int] = mapped_column(Integer, unique=True, index=True)
    display_time: Mapped[str] = mapped_column(String(16))
    amount: Mapped[float] = mapped_column(Float)
    rule: Mapped[str] = mapped_column(String(32), index=True)
    region: Mapped[str] = mapped_column(String(32), index=True)
    status: Mapped[str] = mapped_column(String(8), index=True)
    risk_score: Mapped[int] = mapped_column(Integer, default=0)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_system: Mapped[str] = mapped_column(String(64), default="api.ingest")
    duplicate_ref: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    prev_hash: Mapped[str] = mapped_column(String(128))
    tx_hash: Mapped[str] = mapped_column(String(128), unique=True)
    eval_ms: Mapped[float] = mapped_column(Float, default=0.0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)

    events: Mapped[list["LineageEventRecord"]] = relationship(
        back_populates="transaction",
        cascade="all, delete-orphan",
        order_by="LineageEventRecord.seq",
    )


class LineageEventRecord(Base):
    __tablename__ = "lineage_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    transaction_id: Mapped[str] = mapped_column(ForeignKey("transactions.id", ondelete="CASCADE"), index=True)
    seq: Mapped[int] = mapped_column(Integer)
    stage: Mapped[str] = mapped_column(String(64))
    duration_ms: Mapped[float] = mapped_column(Float)
    payload_hash: Mapped[str] = mapped_column(String(128))
    prev_event_hash: Mapped[str] = mapped_column(String(128))
    event_hash: Mapped[str] = mapped_column(String(128))
    details: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    transaction: Mapped[TransactionRecord] = relationship(back_populates="events")
