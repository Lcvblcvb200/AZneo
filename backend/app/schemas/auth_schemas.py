from pydantic import BaseModel, ConfigDict, EmailStr, Field

class SignUpSchema(BaseModel):
    name: str
    email: str
    password: str
    cpf: str

    model_config = ConfigDict(from_attributes=True)

class SignUpCompanySchema(BaseModel):
    email: str
    name_f: str
    name_s: str
    cnpj: str
    ie: str
    password: str

    model_config = ConfigDict(from_attributes=True)
class LoginSchema(BaseModel):
    email: str
    password: str

    model_config = ConfigDict(from_attributes=True)
class TokenOut(BaseModel):
    access_token: str
    token_type: str

    model_config = ConfigDict(from_attributes=True)
class ForgotPasswordSchema(BaseModel):
    email: EmailStr
class ResetPasswordSchema(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=72)