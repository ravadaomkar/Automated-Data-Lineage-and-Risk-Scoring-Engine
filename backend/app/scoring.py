from dataclasses import dataclass

RULE_THRESHOLDS: dict[str, float] = {
    "SOX-402": 1_000_000.0,
    "SOX-404": 2_000_000.0,
    "AML-33": 250_000.0,
    "MiFID-II": 150_000.0,
    "FINRA-4511": 400_000.0,
    "Basel-III": 750_000.0,
    "IFRS-9": 300_000.0,
}

QUARANTINE_THRESHOLD = 60


@dataclass
class RiskResult:
    score: int
    status: str
    reasons: list[str]

    @property
    def reason_text(self) -> str | None:
        return "; ".join(self.reasons) if self.reasons else None


def evaluate_risk(
    *,
    amount: float,
    rule: str,
    missing_kyc: bool = False,
    sanction_match: bool = False,
    currency_mismatch: bool = False,
    is_duplicate: bool = False,
    high_velocity: bool = False,
) -> RiskResult:
    score = 0
    reasons: list[str] = []

    threshold = RULE_THRESHOLDS.get(rule, 500_000.0)
    if amount > threshold:
        score += 45
        reasons.append(f"amount exceeds {rule} threshold (${threshold:,.0f})")
    elif amount > threshold * 0.7:
        score += 15

    if missing_kyc:
        score += 65
        reasons.append("counterparty KYC missing")
    if sanction_match:
        score += 85
        reasons.append("sanction list match")
    if currency_mismatch:
        score += 55
        reasons.append("currency mismatch")
    if is_duplicate:
        score += 60
        reasons.append("duplicate settlement id")
    if high_velocity:
        score += 20
        reasons.append("velocity spike detected")

    bounded = min(100, score)
    status = "QUAR" if bounded >= QUARANTINE_THRESHOLD else "PASS"
    return RiskResult(score=bounded, status=status, reasons=reasons)
