from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload
from backend.app.models.models import Order, Item_Order, Cart, Item_Cart, Address, User, UserCompany, Codes, Product
from decimal import Decimal
from sqlalchemy import or_, and_
import math
from datetime import datetime, timezone
class OrderService:
    def __init__(self, session: Session):
        self.session = session

    def checkout(self, id_user: int, id_address: int, coupon_code: str | None, payment_method: str) -> Order:
        user = self.session.query(User).filter(User.id_user == id_user).first()
        if not user:
            raise HTTPException(status_code=404, detail="User Not Found")
        cart = (self.session.query(Cart).options(joinedload(Cart.items).joinedload(Item_Cart.product)).filter(Cart.id_user == id_user).first())
        if not cart or not cart.items:
            raise HTTPException(status_code=400, detail="Cart Is Empty")

        items = sum(item.quantity for item in cart.items)
        
        for item in cart.items:

            product = item.product

            if not product.is_active:
                raise HTTPException(
                    status_code=400,
                    detail=f"Produto Deletado: {product.product_name}"
                )

            if product.stock <= 0:
                raise HTTPException(
                    status_code=400,
                    detail=f"Produto Fora de Estoque: {product.product_name}"
                )

            if item.quantity <= 0:
                raise HTTPException(
                    status_code=400,
                    detail="Invalid Quantity"
                )

            if item.quantity > product.stock:
                raise HTTPException(
                    status_code=400,
                    detail=f"Estoque insuficiente: {product.product_name}"
                )

        subtotal = Decimal("0.00")

        for item in cart.items:
            product = item.product
            price = Decimal(str(product.price))
            discount = Decimal(str(product.discount or 0))

            if product.discount_type == "percentage" and discount > 0:
                price -= price * discount / Decimal("100")

            elif product.discount_type == "fixed" and discount > 0:
                price -= discount

            price = max(price, Decimal("0.00"))

            subtotal += price * item.quantity

        address = self.session.query(Address).filter(Address.id_user == id_user, Address.id_address == id_address).first()
        if not address: 
            raise HTTPException(status_code=404, detail="Address Not Found")
        
        shipping_address = {"cep": address.cep, "Rua/Avenida": address.rua, "número": address.number, "bairro/vizinhança": address.neighborhood, "cidade": address.city, "estado": address.state}

        if user.role == "company":
            doc = self.session.query(UserCompany).filter(UserCompany.id_user == id_user).first()
            if not doc or not doc.cnpj:
                raise HTTPException(status_code=404, detail="Company Document Not Found")
            document = doc.cnpj
            iscompany = True
        else:
            if not user.cpf:
                raise HTTPException(status_code=404, detail="User Document Not Found")
            document = user.cpf
            iscompany = False

        if subtotal >= Decimal("200.00"):
            shipping_cost = Decimal("0.00")
        elif subtotal >= Decimal("100.00"):
            shipping_cost = Decimal("10.00")
        else:
            shipping_cost = Decimal("20.00")

        discount_amount = Decimal("0.00")
        code = None

        if coupon_code:
            code = self.session.query(Codes).filter(Codes.code == coupon_code).first()
            if not code:
                raise HTTPException(status_code=400, detail="Code Not Found")
            if not code.is_active:
                raise HTTPException(status_code=400, detail="Coupon Is Inactive")
            if code.expires_at and code.expires_at <= datetime.now(timezone.utc):
                raise HTTPException(status_code=400, detail="Code Expired")
            if code.usage_limit is not None and code.used_count >= code.usage_limit:
                raise HTTPException(status_code=400, detail="Coupon Usage Limit Reached")
            if subtotal < code.minimum_order:
                raise HTTPException(status_code=400, detail="Minimum Order Value Not Reached")  
            if code.discount_type == "percentage":
                discount_amount = subtotal * code.discount / Decimal("100")
            elif code.discount_type == "fixed":
                discount_amount = code.discount
            else:
                raise HTTPException(status_code=400, detail="Invalid Discount Type")

        id_code = code.id_code if code else None

        discount_amount = min(discount_amount, subtotal)
            
        total_price = subtotal + shipping_cost - discount_amount

        order = Order(
            id_user=id_user,
            id_address=id_address,
            contact_name=user.name,
            contact_email=user.email,
            contact_document=document,
            is_company=iscompany,
            subtotal=subtotal,
            total_items=items,
            shipping_cost=shipping_cost,
            total_price=total_price,
            shipping_address=shipping_address,
            payment_method=payment_method,
            coupon_code=coupon_code,
            discount_amount=discount_amount,
            id_code=id_code
        )

        self.session.add(order)
        self.session.flush()

        if code:
            code.used_count += 1

        for item in cart.items:
            product = item.product

            original_price = Decimal(str(product.price))
            unit_discount = Decimal("0.00")

            discount = Decimal(str(product.discount or 0))

            if product.discount_type == "percentage" and discount > 0:
                unit_discount = original_price * discount / Decimal("100")

            elif product.discount_type == "fixed" and discount > 0:
                unit_discount = discount

            unit_discount = min(unit_discount, original_price)

            final_price = original_price - unit_discount

            order_item = Item_Order(id_order=order.id_order, id_product=product.id_product, product_name=product.product_name, quantity=item.quantity, unit_price=original_price, unit_discount=unit_discount, total_price=final_price * item.quantity)

            updated_rows = (self.session.query(Product).filter(Product.id_product == product.id_product, Product.stock >= item.quantity, Product.is_active.is_(True)).update({Product.stock: Product.stock - item.quantity}, synchronize_session=False))

            if updated_rows == 0:
                self.session.rollback()
                raise HTTPException(status_code=400, detail=f"Estoque insuficiente: {product.product_name}")

            self.session.add(order_item)

        for cart_item in list(cart.items):
            self.session.delete(cart_item)

        self.session.commit()
        self.session.refresh(order)

        return order

    def view_orders(self, id_user: int, page: int, limit: int):
        query = self.session.query(Order).filter(and_(Order.id_user == id_user, or_(Order.status == "Pendente", Order.status == "Aprovado")))
        if not query:
            raise HTTPException(status_code=404, detail="No Orders")
        total_orders = query.count()
        orders = (query.order_by(Order.id_order.desc()).offset((page - 1) * limit).limit(limit).all())
        return{
                    "products": orders,
                    "page": page,
                    "limit": limit,
                    "total": total_orders,
                    "total_pages": math.ceil(total_orders / limit)
                }