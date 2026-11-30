
import smtplib

from email.message import EmailMessage

from backend.app.core.config import (
    SMTP_EMAIL,
    SMTP_PASSWORD,
    SMTP_SERVER,
    SMTP_PORT,
    FRONTEND_URL
)


def send_password_reset_email(email: str, token: str):

    if not SMTP_EMAIL or not SMTP_PASSWORD:
        raise ValueError("Credenciais SMTP não configuradas.")

    reset_link = f"{FRONTEND_URL}/reset-password?token={token}"

    message = EmailMessage()

    message["From"] = SMTP_EMAIL
    message["To"] = email
    message["Subject"] = "Redefinição de senha - AZNEO"

    message.set_content(
        f"""
        Recebemos uma solicitação para redefinir sua senha no AZNEO.

        Acesse o link abaixo para cadastrar uma nova senha:

        {reset_link}

        Este link expira em 30 minutos.

        Se você não solicitou essa alteração, ignore este e-mail.
        """
    )

    message.add_alternative(
        f"""
        <html>
            <body>
                <h2>Redefinição de senha - AZNEO</h2>
                <p>Recebemos uma solicitação para redefinir sua senha.</p>
                <p>Clique no botão abaixo para cadastrar uma nova senha:</p>
                <a href="{reset_link}"
                   style="display:inline-block;padding:12px 20px;
                          background-color:#222;color:white;
                          text-decoration:none;border-radius:5px;">
                    Redefinir minha senha
                </a>
                <p>Este link expira em 10 minutos.</p>
                <p>Se você não solicitou essa alteração, ignore este e-mail.</p>
            </body>
        </html>
        """,
        subtype="html"
    )

    with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
        server.starttls()
        server.login(SMTP_EMAIL, SMTP_PASSWORD)
        server.send_message(message)

    return True
