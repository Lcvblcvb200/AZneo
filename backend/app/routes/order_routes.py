from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from backend.app.core.db import getsession
from backend.app.services.order_services import OrderService
from backend.app.schemas.order_schemas import OrderCreate, OrderResponse, OrdersListResponse
from backend.app.models.models import User
from backend.app.core.security import token_verify

orderroute = APIRouter(prefix="/orders", tags=["Orders"])

@orderroute.post("/checkout", response_model=OrderResponse)
def checkout(data: OrderCreate, session: Session = Depends(getsession), user: User = Depends(token_verify)):
    order_service = OrderService(session)
    order = order_service.checkout(user.id_user, data.id_address, data.coupon_code, data.payment_method)
    return order

@orderroute.get("/view", response_model=OrdersListResponse)
def view_orders( session: Session = Depends(getsession), user: User = Depends(token_verify), page: int = 1, limit: int = 5):
    order_service = OrderService(session)
    return order_service.view_orders(user.id_user, page, limit)