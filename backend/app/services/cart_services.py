from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload
from backend.app.models.models import Cart, Item_Cart, Product

class CartServices:
    def __init__(self, session: Session):
        self.session = session

    def recalculate_total(self, id_cart: int):
        items = (
            self.session.query(Item_Cart)
            .options(joinedload(Item_Cart.product))
            .filter(Item_Cart.id_cart == id_cart)
            .all()
        )

        total = 0

        for item in items:
            if item.product:
                item.unit_price = self.calculate_discounted_price(item.product)
                total += item.quantity * item.unit_price

        cart = self.session.query(Cart).filter(
            Cart.id_cart == id_cart
        ).first()

        if cart:
            cart.total = total

        self.session.commit()

        if cart:
            self.session.refresh(cart)

    def calculate_discounted_price(self, product: Product):
        price = product.price

        if not product.discount or product.discount <= 0:
            return price

        if product.discount_type == "percentage":
            return price * (1 - product.discount / 100)

        if product.discount_type == "fixed":
            return max(0, price - product.discount)

        return price

    def get_owned_item(self, id_user: int, id_item: int) -> Item_Cart:
        item = (self.session.query(Item_Cart).join(Cart, Cart.id_cart == Item_Cart.id_cart).filter(Item_Cart.id_item == id_item, Cart.id_user == id_user).first())
        if not item:
            raise HTTPException(status_code=404, detail="Item Not Found")
        return item

    def get_or_create_cart(self, id_user: int) -> Cart:
        cart = (self.session.query(Cart).options(joinedload(Cart.items).joinedload(Item_Cart.product)).filter(Cart.id_user == id_user)).first()
        if not cart:
            cart = Cart(id_user, 0)
            self.session.add(cart)
            self.session.commit()
            self.session.refresh(cart)
        else:
            self.recalculate_total(cart.id_cart)
            self.session.commit()
            self.session.refresh(cart)
        return cart
    
    def add_item(self, id_user: int, id_product: int, quantity: int) -> Cart:
        product = self.session.query(Product).filter(Product.id_product == id_product).first()
        if not product:
            raise HTTPException(status_code=404, detail="Product Not Found")
        if product.stock < quantity:
            raise HTTPException(status_code=400, detail="Insufficient Stock")
        cart = self.get_or_create_cart(id_user)
        item = self.session.query(Item_Cart).filter(Item_Cart.id_cart == cart.id_cart, Item_Cart.id_product == id_product).first()

        if item:
            if item.quantity + quantity > product.stock:
                raise HTTPException(status_code=400, detail="Insufficient Stock")
            item.quantity += quantity
        else:
            discounted_price = self.calculate_discounted_price(product)
            if product.stock == 0:
                raise HTTPException(status_code=403, detail="Empty Stock")
            item_added = Item_Cart(cart.id_cart, id_product, quantity, discounted_price)
            self.session.add(item_added)
        self.recalculate_total(cart.id_cart)
        self.session.commit()
        return self.get_or_create_cart(id_user)

    def update_item(self, id_user: int, id_item: int, quantity: int) -> Cart:
        item = self.get_owned_item(id_user, id_item)
        product = self.session.query(Product).filter(Product.id_product == item.id_product).first()
        if product.stock == 0:  
            raise HTTPException(status_code=403, detail="Stock Empty")
        if not product:
            raise HTTPException(status_code=404, detail="Product Not Found")
        if quantity > product.stock:
            raise HTTPException(status_code=400, detail="Insufficient Stock")
        item.quantity = quantity
        self.recalculate_total(item.id_cart)
        self.session.commit()
        return self.get_or_create_cart(id_user)

    def delete_item(self, id_user: int, id_item: int) -> Cart:
        item = self.get_owned_item(id_user, id_item)
        self.session.delete(item)
        self.recalculate_total(item.id_cart)
        self.session.commit()
        return self.get_or_create_cart(id_user)