from datetime import datetime, timezone
from sqlalchemy import Column, String, Numeric, Integer, ForeignKey, DateTime, CheckConstraint, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import JSONB
from backend.app.db.db import Base
import secrets
import hashlib

class User(Base):
    __tablename__ = "users"
    id_user = Column("id_user", Integer, primary_key=True, nullable=False, autoincrement=True)
    name = Column("name", String, nullable=False)
    email = Column("email", String, nullable=False, unique=True)
    password = Column("password", String, nullable=False)
    cpf = Column("cpf", String, nullable=True, unique=True)
    reset_requests_count = Column("reset_requests_count", Integer, nullable=False, default=0, server_default="0")
    reset_blocked_until = Column("reset_blocked_until", DateTime(timezone=True), nullable=True)
    role = Column("role", String, nullable=False, default="customer")

    def __init__(self, name, email, password, cpf, reset_requests_count, reset_blocked_until, role="customer"):
        self.name = name.strip() 
        self.email = email.strip().lower()
        self.password = password
        self.cpf = cpf
        self.role = role
        self.reset_requests_count = reset_requests_count
        self.reset_blocked_until = reset_blocked_until

    company = relationship("UserCompany", back_populates="user", uselist=False)
    comments = relationship("Comments", back_populates="user")
    addresses = relationship("Address", back_populates="user")
    orders = relationship("Order", back_populates="user")

class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"
    id_reset = Column("id_reset", Integer, primary_key=True, autoincrement=True)
    id_user = Column("id_user", Integer, ForeignKey("users.id_user"), nullable=False)
    token_hash = Column("token_hash",String(64), nullable=False, unique=True)
    created_at = Column("created_at",DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    expires_at = Column("expires_at",DateTime(timezone=True), nullable=False)
    used_at = Column("used_at",DateTime(timezone=True), nullable=True)

    user = relationship("User")

class UserCompany(Base):
    __tablename__ = "usercompany"
    id_usercompany = Column("id_usercompany", Integer, primary_key=True, nullable=False, autoincrement=True)
    id_user = Column("id_user", Integer, ForeignKey("users.id_user"), nullable=False, unique=True)
    name_f = Column("name_f", String, nullable=False)
    name_s = Column("name_s", String, nullable=False)
    cnpj = Column("cnpj", String, nullable=True, unique=True)
    ie = Column("ie", String, nullable=False)

    def __init__(self, id_user, name_f, name_s, cnpj, ie):
            self.id_user = id_user
            self.name_f = name_f
            self.name_s = name_s
            self.cnpj = cnpj
            self.ie = ie

    user = relationship("User", back_populates="company")
class Address(Base):
    __tablename__ = "addresses"
    id_address = Column("id_address", Integer, primary_key=True, nullable=False, autoincrement=True)
    id_user = Column("id_user", Integer, ForeignKey("users.id_user"), nullable=False)
    cep = Column("cep", String, nullable=False)
    rua = Column("rua", String, nullable=False)
    number = Column("number", String, nullable=False)
    neighborhood = Column("neighborhood", String, nullable=False)
    city = Column("city", String, nullable=False)
    state = Column("state", String, nullable=False)

    def __init__(self, id_user, cep, rua, number, neighborhood, city, state):
            self.id_user = id_user
            self.cep = cep
            self.rua = rua
            self.number = number
            self.neighborhood = neighborhood
            self.city = city
            self.state = state

    user = relationship("User", back_populates="addresses")
    orders = relationship("Order", back_populates="address")

class Product(Base):
    __tablename__ = "products"
    id_product = Column("id_product", Integer, primary_key=True, nullable=False, autoincrement=True)
    product_name = Column("product_name", String, nullable=False)
    description = Column("description", String, nullable=False)
    brand = Column("brand", String, nullable=False)
    price = Column("price", Numeric(7, 2), nullable=False)
    image_url = Column("image_url", String, nullable=True)
    stock = Column("stock", Integer, nullable=False)
    slug = Column("slug", String, nullable=False, unique=True)
    barcode = Column("barcode", String, unique=True, nullable=False)
    category = Column("category", String, nullable=False)
    discount = Column("discount", Numeric, nullable=True)
    discount_type = Column("discount_type", String, nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)

    def __init__(self, product_name, description, brand, price, image_url, stock, slug, barcode, category, discount=None, discount_type=None, is_active=True):
        self.product_name = product_name
        self.description = description
        self.brand = brand
        self.price = price
        self.image_url = image_url
        self.stock = stock
        self.slug = slug
        self.barcode = barcode
        self.category = category
        self.discount = discount
        self.discount_type = discount_type
        self.is_active = is_active

class Cart(Base):
    __tablename__ = "carts"
    id_cart = Column("id_cart", Integer, primary_key=True, nullable=False, autoincrement=True)
    id_user = Column("id_user", Integer, ForeignKey("users.id_user"), nullable=False)
    total = Column("total_price", Numeric(7, 2), nullable=False)

    items = relationship("Item_Cart", back_populates="cart", cascade="all, delete-orphan")

    def __init__(self, id_user, total):
        self.id_user = id_user
        self.total = total
    
class Item_Cart(Base):
    __tablename__ = "item_cart"
    id_item = Column("id_item", Integer, primary_key=True, autoincrement=True, nullable=False)
    id_cart = Column("id_cart", Integer, ForeignKey("carts.id_cart"))
    id_product = Column("id_product", Integer, ForeignKey("products.id_product"))
    quantity = Column("quantity", Integer, nullable=False, default=1)
    unit_price = Column("unit_price", Numeric(7,2), nullable=False)

    cart = relationship("Cart", back_populates="items")
    product = relationship("Product")

    def __init__(self, id_cart, id_product, quantity, unit_price):
        self.id_cart = id_cart
        self.id_product = id_product
        self.quantity = quantity
        self.unit_price = unit_price

class Comments(Base):
     __tablename__ = "comments"
     id_comment = Column("id_comment", Integer, primary_key=True, autoincrement=True, nullable=False)
     id_user = Column("id_user", Integer, ForeignKey("users.id_user"), nullable=False)
     id_product = Column("id_product", Integer, ForeignKey("products.id_product"), nullable=False)
     image_url = Column("image_url", String, nullable=True)
     content = Column("content", String, nullable=False)
     rating = Column("rating", Numeric(2, 1), nullable=False)

     user = relationship("User", back_populates="comments")

     def __init__(self, id_user, id_product, image_url, content, rating):
          self.id_user = id_user
          self.id_product = id_product
          self.image_url = image_url
          self.content = content
          self.rating = rating

class Order(Base):
     __tablename__ = "orders"
     id_order = Column("id_order", Integer, primary_key=True, autoincrement=True, nullable=False)
     id_user = Column("id_user", Integer, ForeignKey("users.id_user"), nullable=False)
     id_address = Column("id_address", Integer, ForeignKey("addresses.id_address"))
     id_code = Column("id_code", Integer, ForeignKey("codes.id_code"), nullable=True)
     contact_name = Column("contact_name", String, nullable=False)
     contact_email = Column("contact_email", String, nullable=False)
     contact_document = Column("contact_document", String(14), nullable=False)
     is_company = Column("is_company", Boolean, nullable=False, default=False)
     subtotal = Column("subtotal", Numeric(10, 2), nullable=False)
     total_items = Column("total_items", Integer, nullable=False)
     shipping_cost = Column("shipping_cost", Numeric(10, 2), nullable=False)
     shipping_address = Column(JSONB, nullable=False)
     payment_method = Column("payment_method", String, nullable=False)
     created_at = Column("created_at", DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
     total_price = Column("total_price", Numeric(10, 2), nullable=False)
     coupon_code = Column("coupon_code", String, nullable=True)
     discount_amount = Column("discount_amount", Numeric(10, 2), nullable=False, default=0)
     status = Column("status", String, nullable=False, default="Aprovado")

     def __init__(self, id_user, id_address, contact_name, contact_email, contact_document, is_company, subtotal, total_items, shipping_cost, total_price, shipping_address, payment_method, coupon_code=None, discount_amount=0,status="Pendente", id_code=None):
               self.id_user = id_user
               self.id_address = id_address
               self.contact_name = contact_name
               self.contact_email = contact_email
               self.contact_document = contact_document
               self.is_company = is_company
               self.subtotal = subtotal
               self.total_items = total_items
               self.shipping_cost = shipping_cost
               self.total_price = total_price
               self.shipping_address = shipping_address
               self.payment_method = payment_method
               self.coupon_code = coupon_code
               self.discount_amount = discount_amount
               self.status = status
               self.id_code = id_code

     user = relationship("User", back_populates="orders")
     address = relationship("Address", back_populates="orders")
     items = relationship("Item_Order", back_populates="order")
     coupon = relationship("Codes", back_populates="orders")

class Item_Order(Base):
     __tablename__ = "item_order"
     __table_args__ = (CheckConstraint("quantity >= 1", name = "ck_item_order_priority"), CheckConstraint("unit_discount >= 0 AND unit_discount < unit_price", name="ck_item_order_discount"))
     id_order_item = Column("id_order_item", Integer, primary_key=True, autoincrement=True, nullable=False)
     id_order = Column("id_order", ForeignKey("orders.id_order"), nullable=False)
     id_product = Column("id_product", ForeignKey("products.id_product"), nullable=False)
     product_name = Column("product_name", String, nullable=False)
     quantity = Column("quantity", Integer, nullable=False)
     unit_price = Column("unit_price", Numeric(10, 2), nullable=False)
     unit_discount = Column("unit_discount", Numeric(10, 2), nullable=False)
     total_price = Column("total_price", Numeric(10, 2), nullable=False)

     def __init__(self, id_order, id_product, product_name, quantity, unit_price, unit_discount, total_price):
          self.id_order = id_order
          self.id_product = id_product
          self.product_name = product_name
          self.quantity = quantity
          self.unit_price = unit_price
          self.unit_discount = unit_discount
          self.total_price = total_price

     order = relationship("Order", back_populates="items")
     product = relationship("Product")

class Codes(Base):
    __tablename__ = "codes"
    __table_args__ = (
    CheckConstraint("discount >= 0", name="ck_codes_discount"),
    CheckConstraint(
        "discount_type IN ('percentage', 'fixed')",
        name="ck_codes_discount_type"
    ),
    CheckConstraint(
        "discount_type != 'percentage' OR discount <= 100",
        name="ck_codes_percentage"
    ),
    CheckConstraint(
        "usage_limit IS NULL OR usage_limit > 0",
        name="ck_codes_usage_limit"
    ),
    CheckConstraint("used_count >= 0", name="ck_codes_used_count"),
    CheckConstraint("minimum_order >= 0", name="ck_codes_minimum_order")
)
    id_code = Column(Integer, primary_key=True, autoincrement=True)
    code = Column(String, unique=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    discount = Column(Numeric(10, 2), nullable=False)
    discount_type = Column(String, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    usage_limit = Column(Integer, nullable=True)
    used_count = Column(Integer, nullable=False, default=0)
    minimum_order = Column(Numeric(10, 2), nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)

    def __init__(self, code, discount, discount_type, expires_at=None, usage_limit=None, minimum_order=0, is_active=True):
              self.code = code
              self.discount = discount
              self.discount_type = discount_type
              self.expires_at = expires_at
              self.usage_limit = usage_limit
              self.used_count = 0
              self.minimum_order = minimum_order
              self.is_active = is_active

    orders = relationship("Order", back_populates="coupon", cascade="all, delete-orphan")