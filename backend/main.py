from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from pymongo import MongoClient
from bson import ObjectId
from typing import Optional, Dict, Any, List
import os
import requests

# MongoDB
mongo_uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017/")
client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
db = client["accessease2"]

app = FastAPI(title="AccessEase2 API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Models
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    role: Optional[str] = "developer"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserPreferencesUpdate(BaseModel):
    preferences: Dict[str, Any]

class LearningProgressUpdate(BaseModel):
    completed_conditions: Optional[list] = []
    completed_sections: Optional[Dict[str, list]] = {}
    quiz_scores: Optional[Dict[str, int]] = {}
    last_viewed: Optional[str] = None

# Default preferences
def get_default_preferences():
    return {
        "accessibility_preset": "none",
        "high_contrast": False,
        "high_luminance_boost": False,
        "colorblind_deutan": False,
        "colorblind_protan": False,
        "colorblind_tritan": False,
        "readability_font": False,
        "text_spacing": False,
        "cognitive_focus": False,
        "reduced_motion": False,
        "visual_focus_mask": False,
        "reading_contrast_sepia": False,
        "text_spacing_comfort": False,
        "enhanced_readability_mode": False,
        "larger_text": False,
        "ai_mode": "enhanced_readability"
    }

# Endpoints
@app.get("/")
async def root():
    return {"message": "AccessEase2 API"}

@app.get("/health")
async def health():
    return {"status": "ok"}

@app.post("/auth/register")
async def register(data: UserRegister):
    if db.users.find_one({"email": data.email}):
        raise HTTPException(400, "User exists")
    
    role = data.role if data.role in ["developer", "accessibility_user"] else "developer"
    
    user = {
        "email": data.email,
        "password": data.password,
        "role": role,
        "ai_mode": "enhanced_readability",
        "preferences": get_default_preferences()
    }
    
    result = db.users.insert_one(user)
    user_id = str(result.inserted_id)
    
    return {
        "user": {
            "user_id": user_id,
            "email": data.email,
            "role": role,
            "ai_mode": "enhanced_readability",
            "preferences": get_default_preferences()
        }
    }

@app.post("/auth/login")
async def login(data: UserLogin):
    user = db.users.find_one({"email": data.email})
    
    if not user or user.get("password") != data.password:
        raise HTTPException(401, "Invalid credentials")
    
    return {
        "user": {
            "user_id": str(user["_id"]),
            "email": user["email"],
            "role": user.get("role", "developer"),
            "ai_mode": user.get("ai_mode", "enhanced_readability"),
            "preferences": user.get("preferences", get_default_preferences())
        }
    }

@app.get("/auth/me/{user_id}")
async def get_user(user_id: str):
    user = db.users.find_one({"_id": ObjectId(user_id)})
    
    if not user:
        raise HTTPException(404, "User not found")
    
    return {
        "user": {
            "user_id": str(user["_id"]),
            "email": user["email"],
            "role": user.get("role", "developer"),
            "ai_mode": user.get("ai_mode", "enhanced_readability"),
            "preferences": user.get("preferences", get_default_preferences())
        }
    }

@app.get("/user/{user_id}/preferences")
async def get_preferences(user_id: str):
    user = db.users.find_one({"_id": ObjectId(user_id)})
    
    if not user:
        raise HTTPException(404, "User not found")
    
    return {
        "preferences": user.get("preferences", get_default_preferences()),
        "role": user.get("role", "developer")
    }

@app.put("/user/{user_id}/preferences")
async def update_preferences(user_id: str, data: UserPreferencesUpdate):
    result = db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"preferences": data.preferences}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(404, "User not found")
    
    return {"updated": True, "preferences": data.preferences}

@app.get("/user/{user_id}/learning-progress")
async def get_learning_progress(user_id: str):
    user = db.users.find_one({"_id": ObjectId(user_id)})
    
    if not user:
        raise HTTPException(404, "User not found")
    
    # Get learning progress or return defaults
    learning_progress = user.get("learning_progress", {})
    
    return {
        "completed_conditions": learning_progress.get("completed_conditions", []),
        "completed_sections": learning_progress.get("completed_sections", {}),
        "quiz_scores": learning_progress.get("quiz_scores", {}),
        "last_viewed": learning_progress.get("last_viewed", None)
    }

@app.put("/user/{user_id}/learning-progress")
async def update_learning_progress(user_id: str, data: LearningProgressUpdate):
    # Update learning progress as embedded document
    update_data = {
        "learning_progress": {
            "completed_conditions": data.completed_conditions or [],
            "completed_sections": data.completed_sections or {},
            "quiz_scores": data.quiz_scores or {},
            "last_viewed": data.last_viewed
        }
    }
    
    result = db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(404, "User not found")
    
    return {
        "updated": True,
        "learning_progress": update_data["learning_progress"]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
