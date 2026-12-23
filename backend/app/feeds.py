import csv
import io
from typing import Any

import httpx

from app.schemas import TransactionCreate

VALID_RULES = {"SOX-402", "SOX-404", "AML-33", "MiFID-II", "FINRA-4511", "Basel-III", "IFRS-9"}
VALID_REGIONS = {"us-east-1", "us-west-2", "eu-west-1", "ap-south-1"}

KRAKEN_PAIRS = {
    "BTC-USD": ("XBTUSD", "AML-33", "us-east-1"),
    "ETH-USD": ("ETHUSD", "MiFID-II", "eu-west-1"),
    "SOL-USD": ("SOLUSD", "FINRA-4511", "us-west-2"),
}


def _to_bool(val: Any) -> bool:
    return str(val or "").strip().lower() in {"1", "true", "yes", "y", "t"}


def _pick(row: dict[str, str], keys: list[str], default: str = "") -> str:
    lowered = {k.strip().lower(): (v or "").strip() for k, v in row.items() if k}
    for k in keys:
        if k in lowered and lowered[k] != "":
            return lowered[k]
    return default


def parse_csv_bytes(raw: bytes, max_rows: int = 500) -> tuple[list[TransactionCreate], list[str], int]:
    text = raw.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    headers = list(reader.fieldnames or [])
    items: list[TransactionCreate] = []
    skipped = 0

    for row in reader:
        if len(items) >= max_rows:
            break
        amt_str = _pick(row, ["amt", "amount", "value", "total", "price", "usd", "notional"])
        amt_clean = amt_str.replace("$", "").replace(",", "").replace("₹", "").strip()
        try:
            amt = float(amt_clean)
            if amt <= 0:
                skipped += 1
                continue
        except ValueError:
            skipped += 1
            continue

        rule = _pick(row, ["rule", "rule_code", "policy"], "AML-33")
        if rule not in VALID_RULES:
            rule = "AML-33"

        region = _pick(row, ["region", "zone", "market"], "us-east-1")
        if region not in VALID_REGIONS:
            region = "us-east-1"

        dup_ref = _pick(row, ["duplicate_ref", "settlement_id", "ref", "tx_id", "id", "order_id"]) or None

        items.append(
            TransactionCreate(
                amt=round(amt, 2),
                rule=rule,
                region=region,
                missing_kyc=_to_bool(_pick(row, ["missing_kyc", "kyc_missing"])),
                sanction_match=_to_bool(_pick(row, ["sanction_match", "sanction", "watchlist"])),
                currency_mismatch=_to_bool(_pick(row, ["currency_mismatch", "fx_mismatch"])),
                duplicate_ref=dup_ref[:64] if dup_ref else None,
                source_system="csv.upload",
            )
        )

    return items, headers, skipped


async def fetch_kraken_trades(pair_key: str = "BTC-USD", count: int = 5) -> list[TransactionCreate]:
    kraken_pair, rule, region = KRAKEN_PAIRS.get(pair_key, KRAKEN_PAIRS["BTC-USD"])
    url = f"https://api.kraken.com/0/public/Trades?pair={kraken_pair}&count={max(1, min(count, 20))}"
    async with httpx.AsyncClient(timeout=8.0) as client:
        resp = await client.get(url)
        resp.raise_for_status()
        data = resp.json()

    result = data.get("result", {})
    trades = next((v for k, v in result.items() if k != "last" and isinstance(v, list)), [])
    payloads: list[TransactionCreate] = []

    for trade in trades[-count:]:
        price = float(trade[0])
        volume = float(trade[1])
        trade_id = str(trade[6]) if len(trade) > 6 else f"{price}-{volume}"
        notional = round(max(0.01, price * volume), 2)
        payloads.append(
            TransactionCreate(
                amt=notional,
                rule=rule,
                region=region,
                duplicate_ref=f"KRAKEN-{pair_key}-{trade_id}"[:64],
                source_system=f"kraken.{pair_key}",
            )
        )
    return payloads
