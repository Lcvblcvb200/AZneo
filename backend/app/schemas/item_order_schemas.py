from pydantic import BaseModel, ConfigDict
from decimal import Decimal

class ItemOrderBase(BaseModel):
    id_product: int
    quantity: int

class ItemOrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_order_item: int
    id_order: int
    id_product: int
    product_name: str
    quantity: int
    unit_price: Decimal
    unit_discount: Decimal
    total_price: Decimal