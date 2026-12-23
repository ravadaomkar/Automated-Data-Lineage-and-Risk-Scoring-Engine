import json
import random
import time
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.config import ALLOWED_ORIGINS, AUTO_SEED_COUNT
from app.database import Base, SessionLocal, engine, get_db
from app.lineage import GENESIS_HASH, build_stage_events, verify_entire_chain, verify_transaction_events
from app.models import LineageEventRecord, TransactionRecord
from app.schemas import (
    LineageEventOut,
    LineageResponse,
    MetricsOut,
    TransactionCreate,
    TransactionListResponse,
    TransactionOut,
    VerifyResponse,
)
from app.feeds import fetch_kraken_trades, parse_csv_bytes
from app.scoring import RULE_THRESHOLDS, evaluate_risk

RULES = list(RULE_THRESHOLDS.keys())
REGIONS = ["us-east-1", "us-west-2", "eu-west-1", "ap-south-1"]


class ConnectionManager:
    def __init__(self):
        self.active: dict[WebSocket, bool] = {}

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active[ws] = False

    def disconnect(self, ws: WebSocket):
        self.active.pop(ws, None)

    def set_paused(self, ws: WebSocket, paused: bool):
        if ws in self.active:
            self.active[ws] = paused

    async def broadcast(self, message: dict):
        dead: list[WebSocket] = []
        for ws, is_paused in self.active.items():
            if is_paused:
                continue
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


manager = ConnectionManager()


def to_tx_out(row: TransactionRecord) -> TransactionOut:
    return TransactionOut(
        id=row.id,
        t=row.display_time,
        amt=round(row.amount, 2),
        rule=row.rule,
        region=row.region,
        status=row.status,
        riskScore=row.risk_score,
        reason=row.reason,
        hash=row.tx_hash,
        prevHash=row.prev_hash,
        blockNumber=row.block_number,
        evalMs=round(row.eval_ms, 2),
        createdAt=row.created_at.isoformat(),
        sourceSystem=row.source_system,
    )


def ingest_one(db: Session, payload: TransactionCreate) -> TransactionRecord:
    started = time.perf_counter()
    latest = db.scalar(select(TransactionRecord).order_by(desc(TransactionRecord.block_number)).limit(1))
    next_block = (latest.block_number + 1) if latest else 1
    prev_hash = latest.tx_hash if latest else GENESIS_HASH

    is_duplicate = False
    if payload.duplicate_ref:
        existing = db.scalar(
            select(TransactionRecord.id).where(TransactionRecord.duplicate_ref == payload.duplicate_ref).limit(1)
        )
        is_duplicate = existing is not None

    window_start = datetime.now(timezone.utc) - timedelta(seconds=10)
    recent_count = db.scalar(
        select(func.count(TransactionRecord.id)).where(
            TransactionRecord.region == payload.region,
            TransactionRecord.created_at >= window_start,
        )
    ) or 0

    risk = evaluate_risk(
        amount=payload.amt,
        rule=payload.rule,
        missing_kyc=payload.missing_kyc,
        sanction_match=payload.sanction_match,
        currency_mismatch=payload.currency_mismatch,
        is_duplicate=is_duplicate,
        high_velocity=recent_count >= 15,
    )

    tx_id = f"TXN-{0xA10000 + next_block:X}"
    now = datetime.now(timezone.utc)
    display_time = now.isoformat()[11:23]
    eval_ms = max(0.8, round((time.perf_counter() - started) * 1000, 2))

    event_dicts, final_hash = build_stage_events(
        tx_id=tx_id,
        prev_block_hash=prev_hash,
        rule=payload.rule,
        region=payload.region,
        source_system=payload.source_system,
        amount=payload.amt,
        risk_score=risk.score,
	status=risk.status,
        reason=risk.reason_text,
        eval_ms=eval_ms,
    )

    record = TransactionRecord(
        id=tx_id,
        block_number=next_block,
        display_time=display_time,
        amount=payload.amt,
        rule=payload.rule,
        region=payload.region,
        status=risk.status,
        risk_score=risk.score,
        reason=risk.reason_text,
        source_system=payload.source_system,
        duplicate_ref=payload.duplicate_ref,
        prev_hash=prev_hash,
        tx_hash=final_hash,
        eval_ms=eval_ms,
        created_at=now,
    )
    record.events = [LineageEventRecord(**e) for e in event_dicts]
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def build_sample_payload() -> TransactionCreate:
    rule = random.choice(RULES)
    region = random.choice(REGIONS)
    high_risk = random.random() < 0.16
    return TransactionCreate(
        amt=round(random.uniform(500.0, 1_800_000.0 if high_risk else 120_000.0), 2),
        rule=rule,
        region=region,
        missing_kyc=high_risk and random.random() < 0.4,
        sanction_match=high_risk and random.random() < 0.2,
        currency_mismatch=high_risk and random.random() < 0.35,
        source_system="sim.ingestor",
    )


def compute_metrics(db: Session) -> MetricsOut:
    total = db.scalar(select(func.count(TransactionRecord.id))) or 0
    quarantined = db.scalar(select(func.count(TransactionRecord.id)).where(TransactionRecord.status == "QUAR")) or 0
    passed = total - quarantined
    avg_risk = float(db.scalar(select(func.avg(TransactionRecord.risk_score))) or 0.0)
    latest_block = db.scalar(select(func.max(TransactionRecord.block_number))) or 0

    one_min_ago = datetime.now(timezone.utc) - timedelta(seconds=60)
    throughput = db.scalar(
        select(func.count(TransactionRecord.id)).where(TransactionRecord.created_at >= one_min_ago)
    ) or 0

    latencies = sorted(db.scalars(select(TransactionRecord.eval_ms)).all())
    p99 = latencies[int(0.99 * (len(latencies) - 1))] if latencies else 0.0
    within_slo = sum(1 for ms in latencies if ms <= 30_000)
    sla = (within_slo / total * 100.0) if total else 100.0
    error_rate = (quarantined / total * 100.0) if total else 0.0

    rule_rows = db.execute(
        select(TransactionRecord.rule, func.count(TransactionRecord.id)).group_by(TransactionRecord.rule)
    ).all()
    rule_quar = dict(
        db.execute(
            select(TransactionRecord.rule, func.count(TransactionRecord.id))
            .where(TransactionRecord.status == "QUAR")
            .group_by(TransactionRecord.rule)
        ).all()
    )
    rule_load = [
        {
            "rule": r,
            "count": c,
            "quarantined": rule_quar.get(r, 0),
            "sharePct": round((c / total * 100.0), 1) if total else 0.0,
        }
        for r, c in sorted(rule_rows, key=lambda item: item[1], reverse=True)
    ]

    reg_rows = db.execute(
        select(TransactionRecord.region, func.count(TransactionRecord.id)).group_by(TransactionRecord.region)
    ).all()
    region_dist = [{"region": r, "count": c} for r, c in sorted(reg_rows, key=lambda item: item[1], reverse=True)]

    verify = verify_entire_chain(db)

    return MetricsOut(
        throughput=throughput,
        processed=total,
        passed=passed,
        quarantined=quarantined,
        errorRate=round(error_rate, 2),
        sla=round(sla, 2),
        p99LatencyMs=round(p99, 2),
        avgRiskScore=round(avg_risk, 1),
        latestBlock=latest_block,
        chainValid=verify["chainValid"],
        ruleLoad=rule_load,
        regionDistribution=region_dist,
    )


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        count = db.scalar(select(func.count(TransactionRecord.id))) or 0
        if count == 0 and AUTO_SEED_COUNT > 0:
            for _ in range(AUTO_SEED_COUNT):
                ingest_one(db, build_sample_payload())
    finally:
        db.close()
    yield


app = FastAPI(title="Automated Data Lineage & Risk Scoring Engine", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    count = db.scalar(select(func.count(TransactionRecord.id))) or 0
    return {"status": "ok", "dialect": engine.dialect.name, "transactions": count}


@app.get("/api/transactions", response_model=TransactionListResponse)
def list_transactions(
    limit: int = Query(default=60, ge=1, le=200),
    status: str | None = Query(default=None),
    region: str | None = Query(default=None),
    rule: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    stmt = select(TransactionRecord)
    if status in {"PASS", "QUAR"}:
        stmt = stmt.where(TransactionRecord.status == status)
    if region and region != "ALL":
        stmt = stmt.where(TransactionRecord.region == region)
    if rule and rule != "ALL":
        stmt = stmt.where(TransactionRecord.rule == rule)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(desc(TransactionRecord.block_number)).limit(limit)).all()
    return TransactionListResponse(transactions=[to_tx_out(r) for r in rows], total=total)


@app.post("/api/transactions", response_model=TransactionOut)
async def create_transaction(payload: TransactionCreate, db: Session = Depends(get_db)):
    record = ingest_one(db, payload)
    out = to_tx_out(record)
    metrics = compute_metrics(db)
    await manager.broadcast(
        {"type": "transaction", "transaction": out.model_dump(), "metrics": metrics.model_dump()}
    )
    return out


@app.post("/api/ingest/simulate", response_model=TransactionListResponse)
async def simulate_ingest(count: int = Query(default=1, ge=1, le=20), db: Session = Depends(get_db)):
    created: list[TransactionOut] = []
    for _ in range(count):
        rec = ingest_one(db, build_sample_payload())
        created.append(to_tx_out(rec))
    metrics = compute_metrics(db)
    if created:
        await manager.broadcast(
            {"type": "transaction", "transaction": created[-1].model_dump(), "metrics": metrics.model_dump()}
        )
    return TransactionListResponse(transactions=list(reversed(created)), total=len(created))


@app.get("/api/metrics", response_model=MetricsOut)
def get_metrics(db: Session = Depends(get_db)):
    return compute_metrics(db)


@app.get("/api/lineage/verify", response_model=VerifyResponse)
def verify_chain(db: Session = Depends(get_db)):
    return VerifyResponse(**verify_entire_chain(db))


@app.get("/api/lineage/{tx_id}", response_model=LineageResponse)
def get_lineage(tx_id: str, db: Session = Depends(get_db)):
    tx = db.get(TransactionRecord, tx_id)
    if not tx:
        raise HTTPException(status_code=404, detail=f"Transaction {tx_id} not found")
    events = [
        LineageEventOut(
            seq=e.seq,
            stage=e.stage,
            durationMs=e.duration_ms,
            payloadHash=e.payload_hash,
            prevEventHash=e.prev_event_hash,
            eventHash=e.event_hash,
            details=e.details,
            createdAt=e.created_at.isoformat(),
        )
        for e in sorted(tx.events, key=lambda item: item.seq)
    ]
    return LineageResponse(
        transaction=to_tx_out(tx),
        events=events,
        verified=verify_transaction_events(tx),
    )


@app.get("/api/attestation/export")
def export_attestation(db: Session = Depends(get_db)):
    verify = verify_entire_chain(db)
    metrics = compute_metrics(db)
    recent = db.scalars(select(TransactionRecord).order_by(desc(TransactionRecord.block_number)).limit(50)).all()
    report = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "verification": verify,
        "metrics": metrics.model_dump(),
        "recentTransactions": [to_tx_out(r).model_dump() for r in recent],
    }
    return JSONResponse(
        content=report,
        headers={"Content-Disposition": 'attachment; filename="lineage-attestation.json"'},
    )


@app.websocket("/ws/stream")
async def websocket_stream(ws: WebSocket):
    await manager.connect(ws)
    try:
        while True:
            raw = await ws.receive_text()
            try:
                msg = json.loads(raw)
                if msg.get("action") == "pause":
                    manager.set_paused(ws, True)
                elif msg.get("action") == "resume":
                    manager.set_paused(ws, False)
            except json.JSONDecodeError:
                pass
    except WebSocketDisconnect:
        manager.disconnect(ws)


@app.post("/api/ingest/csv")
async def ingest_csv(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a .csv file")
    raw = await file.read()
    items, headers, skipped = parse_csv_bytes(raw)
    if not items:
        raise HTTPException(status_code=400, detail="No valid positive amount rows found in CSV")

    passed = 0
    quarantined = 0
    last_out = None
    for payload in items:
        rec = ingest_one(db, payload)
        if rec.status == "PASS":
            passed += 1
        else:
            quarantined += 1
        last_out = to_tx_out(rec)

    metrics = compute_metrics(db)
    if last_out:
        await manager.broadcast(
            {"type": "transaction", "transaction": last_out.model_dump(), "metrics": metrics.model_dump()}
        )
    return {
        "filename": file.filename,
        "columnsDetected": headers,
        "ingested": len(items),
        "passed": passed,
        "quarantined": quarantined,
        "skipped": skipped,
    }


@app.post("/api/ingest/live-feed", response_model=TransactionListResponse)
async def ingest_live_feed(
    pair: str = Query(default="BTC-USD"),
    count: int = Query(default=5, ge=1, le=20),
    db: Session = Depends(get_db),
):
    try:
        payloads = await fetch_kraken_trades(pair_key=pair, count=count)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Live feed unavailable: {exc}")

    created = [to_tx_out(ingest_one(db, p)) for p in payloads]
    metrics = compute_metrics(db)
    if created:
        await manager.broadcast(
            {"type": "transaction", "transaction": created[-1].model_dump(), "metrics": metrics.model_dump()}
        )
    return TransactionListResponse(transactions=list(reversed(created)), total=len(created))


@app.get("/api/export/csv")
def export_csv(status: str | None = Query(default=None), db: Session = Depends(get_db)):
    import csv, io

    stmt = select(TransactionRecord)
    if status in {"PASS", "QUAR"}:
        stmt = stmt.where(TransactionRecord.status == status)
    rows = db.scalars(stmt.order_by(desc(TransactionRecord.block_number))).all()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["id", "block_number", "time", "amount", "rule", "region", "status", "risk_score", "reason", "source_system", "hash"])
    for r in rows:
        writer.writerow([r.id, r.block_number, r.display_time, r.amount, r.rule, r.region, r.status, r.risk_score, r.reason or "", r.source_system, r.tx_hash])
    buf.seek(0)
    filename = f"lineage-{status.lower() if status in {'PASS', 'QUAR'} else 'all'}.csv"
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
