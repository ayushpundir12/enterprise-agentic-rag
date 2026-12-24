from app.core.config import get_settings

settings=get_settings()

print(f"GROQ MODEL NAME{settings.groq_model}")