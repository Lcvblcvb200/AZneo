from fastapi import HTTPException
from sqlalchemy.orm import Session
from backend.app.models.models import User, UserCompany, PasswordResetToken
from backend.app.core.security import create_token, autenticate, passhash
import secrets
import hashlib
from datetime import datetime, timedelta, timezone

class UserService:
    def __init__(self, session: Session):
        self.session = session

    def signup(self, name: str, email: str, password: str, cpf: str) -> str:
        queryuser = self.session.query(User).filter(User.email == email).first()
        if queryuser:
            raise HTTPException(status_code=401, detail="This User Already Exists")
        else:
            cript_pass = passhash(password)
            new_user = User(name, email, cript_pass, cpf, role="customer")
            self.session.add(new_user)
            self.session.commit()
            token = create_token(new_user.id_user, new_user.role)
            return token

    def signup_company(self, name_f: str, name_s: str, cnpj: str, ie: str, email: str, password: str) -> str:
        queryuser = self.session.query(User).filter(User.email == email).first()
        if queryuser:
            raise HTTPException(status_code=401, detail="This User Already Exists")
        else:
            cript_pass = passhash(password)
            new_user = User(name_f, email, cript_pass, cpf=None, role="company")
            self.session.add(new_user)
            self.session.flush()
            new_company = UserCompany(new_user.id_user, name_f, name_s, cnpj, ie)
            self.session.add(new_company)
            self.session.commit()
            self.session.refresh(new_user)
            token = create_token(new_user.id_user, new_user.role)
            return token

    def signin(self, email: str, password: str) -> str:
        auth_user = autenticate(email, password, self.session)
        token = create_token(auth_user.id_user, auth_user.role)
        return token
    
    
    def get_profile(self, user: str):
        if user.role == "admin":
            return {
                "id_user": user.id_user,
                "name": user.name,
                "email": user.email,
                "role": user.role
            }

        if user.role == "customer":
            return {
                "id_user": user.id_user,
                "role": user.role,
                "name": user.name,
                "email": user.email,
                "cpf": user.cpf
            }

        elif user.role == "company":
            company = (
                self.session.query(UserCompany)
                .filter(UserCompany.id_user == user.id_user)
                .first()
            )

            if not company:
                raise HTTPException(
                    status_code=404,
                    detail="Company Data Not Found"
                )

            return {
                "id_user": user.id_user,
                "role": user.role,
                "name": user.name,
                "email": user.email,
                "company": {
                    "trade_name": company.name_f,
                    "corporate_name": company.name_s,
                    "cnpj": company.cnpj,
                    "ie": company.ie
                }
            }

        else:
            raise HTTPException(
                status_code=400,
                detail="Invalid User Role"
            )


    def request_password_reset(self, email: str):
        user = (self.session.query(User).filter(User.email == email.strip().lower()).first())
        if not user:
            return None
        now = datetime.now(timezone.utc)

        if user.reset_blocked_until and user.reset_blocked_until > now:
            raise HTTPException(status_code=429, detail="Muitas solicitações. Tente novamente em 15 minutos.")
        if user.reset_blocked_until and user.reset_blocked_until <= now:
            user.reset_requests_count = 0
            user.reset_blocked_until = None

        reset_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(reset_token.encode("utf-8")).hexdigest()
        expires_at = now + timedelta(minutes=10)

        previous_tokens = (self.session.query(PasswordResetToken).filter(PasswordResetToken.id_user == user.id_user, PasswordResetToken.used_at.is_(None)).all())

        for previous_token in previous_tokens:
            previous_token.used_at = now

        new_token = PasswordResetToken(id_user=user.id_user, token_hash=token_hash, expires_at=expires_at)

        self.session.add(new_token)

        user.reset_requests_count += 1

        if user.reset_requests_count >= 3:
            user.reset_blocked_until = now + timedelta(minutes=15)

        self.session.commit()

        return reset_token


    def reset_password(self, token: str, new_password: str):
        token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
        reset_record = (self.session.query(PasswordResetToken).filter(PasswordResetToken.token_hash == token_hash).first())

        if not reset_record:
            raise HTTPException(status_code=400, detail="Invalid or expired recovery link")

        now = datetime.now(timezone.utc)
        if reset_record.used_at is not None:
            raise HTTPException(status_code=400, detail="This recovery link has already been used")
        if reset_record.expires_at <= now:
            raise HTTPException(status_code=400, detail="Recovery link expired")
        user = (self.session.query(User).filter(User.id_user == reset_record.id_user).first())
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        if len(new_password.encode("utf-8")) > 72:
            raise HTTPException(
                status_code=400,
                detail="Password must not exceed 72 bytes"
            )
        user.password = passhash(new_password)
        reset_record.used_at = now
        self.session.commit()

        return {"message": "Password successfully changed"}