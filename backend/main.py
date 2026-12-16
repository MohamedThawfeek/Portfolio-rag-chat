from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from chat import chat

app = FastAPI(title="Portfolio Chatbot")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Replace with your frontend URL in production
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=500)


@app.get("/")
def health_check():
    return {"status": "online"}


@app.post("/chat")
def send_message(request: ChatRequest):
    return {
        "answer": chat(request.message)
    }