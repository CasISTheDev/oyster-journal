from datetime import datetime # for timestamp
from typing import Optional, Literal # for direction and result

from pydantic import BaseModel, Field, field_validator # Will validate the data

class TradeCreate(BaseModel): 
    """
    This model represents a trade creation request. Specifically
    the data the client sends to backend"
    """

    symbol: str
    direction: Literal["long", "short"]
    entry_price: float = Field(..., gt=0)
    exit_price: float = Field(..., gt=0)
    quantity: float = Field(1.0, gt=0, description="Position size for P&L: (exit − entry) × quantity")
    timestamp: datetime
    result: Optional[Literal["win", "loss", "break-even"]] = None
    notes: Optional[str] = None
    screenshot_url: Optional[str] = None  # Self explanatory
    setup: str | None = None
    account_type: Optional[Literal["demo", "live"]] = "live"

    @field_validator("account_type")
    @classmethod
    def account_type_must_be_demo_or_live(cls, v: str | None) -> str:
        if v is None or v == "live":
            return "live"
        if v == "demo":
            return "demo"
        raise ValueError("account_type must be 'demo' or 'live'")

    @field_validator("symbol")
    @classmethod
    def symbol_must_be_non_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Symbol must be non-empty")
        return v.strip()

    @field_validator("setup")
    @classmethod
    def setup_must_be_non_empty(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        if len(v) == 0:
            raise ValueError("Setup must be non-empty")
        if len(v) > 50:
            raise ValueError("Setup must be less than 50 characters")
        return v

class TradeUpdate(BaseModel):
    """
    Partial update model for a trade. All fields are optional.
    """
    symbol: Optional[str] = None
    direction: Optional[Literal["long", "short"]] = None
    entry_price: Optional[float] = Field(None, gt=0)
    exit_price: Optional[float] = Field(None, gt=0)
    quantity: Optional[float] = Field(None, gt=0)
    timestamp: Optional[datetime] = None
    result: Optional[Literal["win", "loss", "break-even"]] = None
    notes: Optional[str] = None
    screenshot_url: Optional[str] = None
    setup: Optional[str] = None
    account_type: Optional[Literal["demo", "live"]] = None

    @field_validator("account_type")
    @classmethod
    def account_type_must_be_demo_or_live(cls, v: str | None) -> str | None:
        if v is None:
            return v
        if v in ("demo", "live"):
            return v
        raise ValueError("account_type must be 'demo' or 'live'")

    @field_validator("symbol")
    @classmethod
    def symbol_must_be_non_empty(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        if not v.strip():
            raise ValueError("Symbol must be non-empty")
        return v.strip()

    @field_validator("setup")
    @classmethod
    def setup_must_be_non_empty(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        v = v.strip()
        if len(v) == 0:
            raise ValueError("Setup must be non-empty")
        if len(v) > 50:
            raise ValueError("Setup must be less than 50 characters")
        return v


class Trade(TradeCreate): #Inherits from TradeCreate
    """
    This model represents a trade record. Specifically
    the data the backend sends to the client.
    """
    id: str  # UUID
    setup: str | None = None
    account_type: str = "live"
    
class Stats(BaseModel):
    """
    This model represents the statistics of the trades.
    average_profit = total_pnl / total_trades (same units as entry/exit price).
    """
    total_trades: int
    win_rate: float
    wins: int
    losses: int
    average_profit: float
    total_pnl: float  # sum of per-trade P&L (so average_profit = total_pnl / total_trades)
    loss_rate: float
    break_even_rate: float