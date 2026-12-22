"""
Pydantic models mirroring frontend src/data.ts types and API schemas.
"""

from typing import Optional, Literal, Union, Any
from pydantic import BaseModel, Field, ConfigDict

ModeKey = Literal["ordinary", "deluxe", "metro", "train", "share", "auto"]
Preference = Literal["cheapest", "fastest", "fewest", "walking"]

class MetaInfo(BaseModel):
    sample: bool = True
    estimates: bool = True
    sources: list[str] = Field(default_factory=lambda: ["CMRL", "MTC", "CMA TAZ", "Sample Timetable"])
    verified: bool = False
    disclaimer: str = "Sample data · Estimates"

class TravellerProfile(BaseModel):
    gender: Literal["male", "female"] = "male"
    busType: Literal["free", "paid"] = "paid"

class PlaceLocation(BaseModel):
    name: str
    lat: float
    lng: float

class Leg(BaseModel):
    mode: str
    fare: float
    from_stop: Optional[str] = None
    to_stop: Optional[str] = None
    route_num: Optional[str] = None
    time: Optional[int] = None
    women_free: Optional[bool] = False

class RouteOption(BaseModel):
    id: int
    legs: list[Leg]
    fare: float
    original_fare: Optional[float] = None
    time: int
    transfers: int
    walk: int
    badge: Optional[str] = None
    women_free: Optional[bool] = False
    saving_vs_paid: Optional[float] = None

class PlanRequest(BaseModel):
    from_loc: Union[str, dict[str, Any]] = Field(alias="from")
    to_loc: Union[str, dict[str, Any]] = Field(alias="to")
    budget: float = 50.0
    income: str = "13500"
    trips: int = 44
    preferences: list[str] = Field(default_factory=lambda: ["cheapest"])
    traveller: Optional[TravellerProfile] = None

    model_config = ConfigDict(populate_by_name=True)

class PlaceSearchResult(BaseModel):
    name: str
    type: str
    lat: float
    lng: float
    source: str

class TimelineStep(BaseModel):
    instruction: str
    mode: str
    time: int
    fare: float

class PlanResponse(BaseModel):
    options: list[RouteOption]
    withinBudget: dict[str, bool]
    burden: dict
    savings: dict
    timeline: dict[str, list[TimelineStep]]
    meta: MetaInfo

class StatsHomeResponse(BaseModel):
    avgBurden: float
    zonesAnalysed: int
    possibleMonthlySaving: int
    meta: MetaInfo

class Ward(BaseModel):
    id: int
    name: str
    burden: float
    spend: int
    reason: str
    factors: list[int]  # 4 percentages summing to 100
    unit: str = "zone"
    district: Optional[str] = None
    is_core: Optional[bool] = None

class WardsResponse(BaseModel):
    wards: list[Ward]
    top10: list[Ward]
    legend: dict[str, int]
    meta: MetaInfo

class Policy(BaseModel):
    transfer: float = 50.0
    cap: float = 50.0
    ordinary: float = 30.0
    frequency: float = 20.0
    feeder: bool = True

class PolicyImpact(BaseModel):
    label: str  # transferDiscount, dailyCap, ordinaryConvert, frequency, feeder
    value: float

class SimulationResult(BaseModel):
    savings: int
    expenseDecrease: int
    expense: int
    decrease: int
    people: int
    after: float
    reduction: float
    impacts: list[PolicyImpact]
    zoneBurdenAfter: Optional[dict[int, float]] = None
    meta: MetaInfo

class RemainingJourneyResponse(BaseModel):
    fare: float
    time: int
    meta: MetaInfo

class NearbyStop(BaseModel):
    id: int
    type: Literal["busStop", "metroStation", "suburbanStation"]
    mode: ModeKey
    distance: int
    minutes: int
    headway: str
    connection: str
    stepFree: bool
    name: str
    lat: Optional[float] = None
    lon: Optional[float] = None

class ApplyJourneyRequest(BaseModel):
    from_loc: str = Field(alias="from")
    to_loc: str = Field(alias="to")
    routeId: int = Field(default=1, alias="routeId")

    model_config = ConfigDict(populate_by_name=True)

class ApplyJourneyResponse(BaseModel):
    success: bool
    from_loc: str = Field(alias="from")
    to_loc: str = Field(alias="to")
    routeId: int
    totalFare: float
    spentFare: float
    remainingFare: float
    remainingTime: int
    meta: MetaInfo

    model_config = ConfigDict(populate_by_name=True)

class ChatContext(BaseModel):
    screen: Optional[str] = None
    from_loc: Optional[str] = Field(default=None, alias="from")
    to_loc: Optional[str] = Field(default=None, alias="to")
    wardId: Optional[int] = None
    location: Optional[str] = None

    model_config = ConfigDict(populate_by_name=True)

class ChatRequest(BaseModel):
    session_id: str = "default_session"
    message: str
    language: Literal["en", "ta"] = "en"
    context: Optional[ChatContext] = None

class MiniRouteCard(BaseModel):
    legs: list[Leg]
    fare: float
    time: int
    transfers: int

class ChatResponse(BaseModel):
    text: str
    card: Optional[str] = None # 'route' or 'ward'
    routeCard: Optional[MiniRouteCard] = None
    wardCard: Optional[Ward] = None
    showOnMap: Optional[bool] = None
    quickReplies: list[str] = Field(default_factory=list)
    meta: MetaInfo

class GrievanceCreate(BaseModel):
    category: str
    text: str
    location: Optional[str] = None

class GrievanceResponse(BaseModel):
    id: str
    status: str
    category: str
    text: str
    created_at: str
    location: Optional[str] = None
    meta: MetaInfo

class HealthResponse(BaseModel):
    status: str
    gemini: bool
    model: str
    gemini_model: str
    data: bool
    unverified_fares: bool
    unverified_fare_count: int
    message: str
