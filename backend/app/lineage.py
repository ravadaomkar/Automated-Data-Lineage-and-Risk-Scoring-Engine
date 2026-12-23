import hashlib
import json
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import LineageEventRecord, TransactionRecord

GENESIS_HASH = "sha256:" + ("0" * 64)


def sha256_json(payload: dict) -> str:
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"))
    return f"sha256:{hashlib.sha256(canonical.encode('utf-8')).hexdigest()}"


def build_stage_events(
    *,
    tx_id: str,
    prev_block_hash: str,
    rule: str,
    region: str,
    source_system: str,
    amount: float,
    risk_score: int,
    status: str,
    reason: str | None,
    eval_ms: float,
) -> tuple[list[dict], str]:
    now = datetime.now(timezone.utc)
    final_stage = "quarantine.routed" if status == "QUAR" else "ledger.append"
    stages = [
        ("ingest.received", round(eval_ms * 0.2, 2), f"source={source_system}, region={region}"),
        ("schema.validated", round(eval_ms * 0.15, 2), f"amount=${amount:,.2f}"),
        (f"rule.{rule}.eval", round(eval_ms * 0.35, 2), f"risk={risk_score}, status={status}"),
        ("lineage.commit", round(eval_ms * 0.15, 2), f"prev={prev_block_hash[:18]}"),
        (final_stage, round(eval_ms * 0.15, 2), reason or "all checks passed"),
    ]

    prev_event_hash = prev_block_hash
    events: list[dict] = []
    for seq, (stage, duration_ms, details) in enumerate(stages, start=1):
        payload_hash = sha256_json(
            {"tx_id": tx_id, "seq": seq, "stage": stage, "details": details}
        )
        event_hash = sha256_json(
            {
                "tx_id": tx_id,
                "seq": seq,
                "stage": stage,
                "prev_event_hash": prev_event_hash,
                "payload_hash": payload_hash,
            }
        )
        events.append(
            {
                "seq": seq,
                "stage": stage,
                "duration_ms": duration_ms,
                "payload_hash": payload_hash,
                "prev_event_hash": prev_event_hash,
                "event_hash": event_hash,
                "details": details,
                "created_at": now,
            }
        )
        prev_event_hash = event_hash

    return events, prev_event_hash


def verify_transaction_events(tx: TransactionRecord) -> bool:
    prev = tx.prev_hash
    for event in sorted(tx.events, key=lambda e: e.seq):
        if event.prev_event_hash != prev:
            return False
        expected_payload = sha256_json(
            {"tx_id": tx.id, "seq": event.seq, "stage": event.stage, "details": event.details}
        )
        if event.payload_hash != expected_payload:
            return False
        expected_hash = sha256_json(
            {
                "tx_id": tx.id,
                "seq": event.seq,
                "stage": event.stage,
                "prev_event_hash": event.prev_event_hash,
                "payload_hash": event.payload_hash,
            }
        )
        if event.event_hash != expected_hash:
            return False
        prev = event.event_hash
    return tx.tx_hash == prev


def verify_entire_chain(db: Session) -> dict:
    rows = db.scalars(select(TransactionRecord).order_by(TransactionRecord.block_number.asc())).all()
    prev = GENESIS_HASH
    checked_events = 0

    for tx in rows:
        if tx.prev_hash != prev:
            return {
                "chainValid": False,
                "checkedTransactions": len(rows),
                "checkedEvents": checked_events,
                "headHash": prev,
                "brokenAt": tx.id,
            }
        if not verify_transaction_events(tx):
            return {
                "chainValid": False,
                "checkedTransactions": len(rows),
                "checkedEvents": checked_events,
                "headHash": prev,
                "brokenAt": tx.id,
            }
        checked_events += len(tx.events)
        prev = tx.tx_hash

    return {
        "chainValid": True,
        "checkedTransactions": len(rows),
        "checkedEvents": checked_events,
        "headHash": prev,
        "brokenAt": None,
    }
