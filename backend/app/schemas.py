from typing import Literal
from pydantic import BaseModel, Field

RuleLiteral = Literal["SOX-402", "SOX-404", "AML-33", "MiFID-II", "FINRA-4511", "Basel-III", "IFRS-9"]
RegionLiteral = Literal["us-east-1", "us-west-2", "eu-west-1", "ap-south-1"]
StatusLiteral = Literal["PASS", "QUAR"]


class TransactionCreate(BaseModel):
    amt: float = Field(gt=0)
    rule: RuleLiteral
    region: RegionLiteral
    missing_kyc: bool = False
    sanction_match: bool = False
    currency_mismatch: bool = False
    duplicate_ref: str | None = Field(default=None, max_length=64)
    source_system: str = Field(default="manual.console", max_length=64)


class TransactionOut(BaseModel):
    id: str
    t: str
    amt: float
    rule: str
    region: str
    status: StatusLiteral
    riskScore: int
    reason: str | None = None
    hash: str
    prevHash: str
    blockNumber: int
    evalMs: float
    sourceSystem: str = "api.ingest"
    createdAt: str


class TransactionListResponse(BaseModel):
    transactions: list[TransactionOut]
    total: int


class RuleLoadItem(BaseModel):
    rule: str
    count: int
    quarantined: int
    sharePct: float


class RegionCountItem(BaseModel):
    region: str
    count: int


class MetricsOut(BaseModel):
    throughput: int
    processed: int
    passed: int
    quarantined: int
    errorRate: float
    sla: float
    p99LatencyMs: float
    avgRiskScore: float
    latestBlock: int
    chainValid: bool
    ruleLoad: list[RuleLoadItem]
    regionDistribution: list[RegionCountItem]


class LineageEventOut(BaseModel):
    seq: int
    stage: str
    durationMs: float
    payloadHash: str
    prevEventHash: str
    eventHash: str
    details: str
    createdAt: str


class LineageResponse(BaseModel):
    transaction: TransactionOut
    events: list[LineageEventOut]
    verified: bool


class VerifyResponse(BaseModel):
    chainValid: bool
    checkedTransactions: int
    checkedEvents: int
    headHash: str
    brokenAt: str | None = None
