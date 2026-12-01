from __future__ import annotations

from datetime import datetime
from typing import Literal, Optional

from pydantic import AliasChoices, BaseModel, Field, field_validator


class HealthResponse(BaseModel):
    status: str
    database: str
    detail: Optional[str] = None


class VerifyPinRequest(BaseModel):
    pin: str = Field(..., min_length=1)


class VerifyPinResponse(BaseModel):
    valid: bool
    role: Literal["admin", "cashier"]


class ProductOut(BaseModel):
    product_id: int
    product_name: str
    category: str
    price: int
    short_desc: str
    image_url: Optional[str] = None
    is_active: bool = True


ProductItem = ProductOut


class CreateProductRequest(BaseModel):
    product_name: str = Field(..., min_length=1, max_length=120)
    category: Literal["Kopi", "Non-Kopi", "Roti", "Pastry", "Camilan"]
    price: int = Field(..., ge=0)
    short_desc: str = Field(..., min_length=1, max_length=500)
    image_url: Optional[str] = Field(default=None, max_length=500_000)

    @field_validator("product_name", "short_desc")
    @classmethod
    def strip_required_text(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field tidak boleh kosong")
        return cleaned

    @field_validator("image_url")
    @classmethod
    def normalize_image_url(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None


class UpdateProductRequest(BaseModel):
    product_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    category: Optional[Literal["Kopi", "Non-Kopi", "Roti", "Pastry", "Camilan"]] = None
    price: Optional[int] = Field(default=None, ge=0)
    short_desc: Optional[str] = Field(default=None, min_length=1, max_length=500)
    image_url: Optional[str] = Field(default=None, max_length=500_000)
    is_active: Optional[bool] = None

    @field_validator("product_name", "short_desc")
    @classmethod
    def strip_optional_text(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field tidak boleh kosong")
        return cleaned

    @field_validator("image_url")
    @classmethod
    def normalize_optional_image_url(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None


class DeleteProductResponse(BaseModel):
    product_id: int
    deleted: bool
    soft_deleted: bool
    is_active: bool
    message: str


class RecommendationItemOut(BaseModel):
    rec_id: int
    time_slot: str
    day_type: str
    rank_order: int
    product_id: int
    product_name: str
    category: str
    price: int
    short_desc: str
    image_url: Optional[str] = None
    decay_score: float
    promo_tagline: str
    updated_at: datetime


RecommendationItem = RecommendationItemOut


class RecommendationsResponse(BaseModel):
    time_slot: str
    day_type: str
    current_hour_wib: int
    current_time_wib: str
    is_simulated: bool
    recommendations: list[RecommendationItemOut]


class OrderItemIn(BaseModel):
    product_id: int = Field(..., gt=0)
    qty: int = Field(..., gt=0)


class CreateOrderRequest(BaseModel):
    customer_name: str = Field(..., min_length=1, max_length=100)
    table_number: str = Field(
        default="Takeaway",
        max_length=50,
        validation_alias=AliasChoices("table_number", "table_note"),
    )
    payment_method: Literal["QRIS", "CASH"]
    items: list[OrderItemIn] = Field(..., min_length=1)
    paid_immediately: bool = False
    amount_paid: Optional[float] = Field(default=None, ge=0)

    @field_validator("customer_name")
    @classmethod
    def strip_customer_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("customer_name tidak boleh kosong")
        return cleaned

    @field_validator("table_number")
    @classmethod
    def strip_table_number(cls, v: str) -> str:
        cleaned = v.strip()
        return cleaned or "Takeaway"


class OrderItemOut(BaseModel):
    product_id: int
    product_name: str
    qty: int
    unit_price: int
    subtotal: int


class OrderOut(BaseModel):
    order_id: int
    order_code: str
    customer_name: str
    table_number: str
    payment_method: str
    total_amount: int
    amount_paid: Optional[int] = None
    change_amount: Optional[int] = None
    status: str
    created_at: datetime
    paid_at: Optional[datetime] = None
    items: list[OrderItemOut]


class AnalyticsKPI(BaseModel):
    total_revenue_paid: int
    total_orders_paid: int
    average_order_value: float
    total_orders_unpaid: int


class TimeSlotAggregationOut(BaseModel):
    time_slot: str
    slot_order: int
    day_type: str
    total_qty: int
    total_revenue: int
    order_count: int


class ProductSalesSummaryOut(BaseModel):
    product_id: int
    product_name: str
    category: str
    price: int
    total_qty: int
    total_revenue: int
    order_count: int


class FinalRecommendationRowOut(BaseModel):
    rec_id: int
    time_slot: str
    day_type: str
    rank_order: int
    product_id: int
    product_name: str
    category: str
    decay_score: float
    promo_tagline: str
    updated_at: datetime


class AnalyticsResponse(BaseModel):
    kpi: AnalyticsKPI
    time_slot_aggregation: list[TimeSlotAggregationOut]
    product_sales_summary: list[ProductSalesSummaryOut]
    final_recommendations: list[FinalRecommendationRowOut]


class RefreshPipelineResponse(BaseModel):
    status: str
    message: str
    etl_fact_rows: int
    dm_hourly_rows: int
    ds_feature_rows: int
    recommendations_count: int
    copy_source_summary: dict[str, int]
    updated_at: datetime
