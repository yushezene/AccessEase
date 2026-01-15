""" M1: Authentication & Core API (FastAPI application)"""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from pymongo import MongoClient
from bson import ObjectId
from typing import Optional, Dict, Any
import os
from dotenv import load_dotenv
# Import modules
from m2_aiassistant import router as ai_router, init_aiassistant_module
from m3_scanner import router as scanner_router, init_scanner_module
from m4_learning import router as learning_router, init_learning_module
from m6_preferences import router as preferences_router, init_preferences_module

load_dotenv()

# MongoDB connection
mongo_uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017/")
client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
db = client["accessease2"]

# FastAPI app
app = FastAPI(title="AccessEase2 API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

# Models
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    role: Optional[str] = "developer"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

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
        "enhanced_readability_mode": False,
        "larger_text": False,
        "ai_mode": "enhanced_readability"
    }

def get_user_response(user):
    """Helper function to format user response"""
    return {
        "user": {
            "user_id": str(user["_id"]),
            "email": user["email"],
            "role": user.get("role", "developer"),
            "ai_mode": user.get("ai_mode", "enhanced_readability"),
            "preferences": user.get("preferences", get_default_preferences())
        }
    }

# Initialize modules with database
init_aiassistant_module(db)
init_scanner_module(db)
init_learning_module(db)
init_preferences_module(db, get_default_preferences)

# Include routers
app.include_router(scanner_router)
app.include_router(ai_router)
app.include_router(learning_router)
app.include_router(preferences_router)

# Auth Endpoints
@app.get("/")
async def root():
    return {"message": "AccessEase2 API"}

@app.get("/health")
async def health():
    return {"status": "ok"}

@app.post("/auth/register")
async def register(data: UserRegister):
    """Register a new user"""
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
    """Login user"""
    user = db.users.find_one({"email": data.email})
    
    if not user or user.get("password") != data.password:
        raise HTTPException(401, "Invalid credentials")
    
    return get_user_response(user)

@app.get("/auth/me/{user_id}")
async def get_user(user_id: str):
    """Get user by ID"""
    user = db.users.find_one({"_id": ObjectId(user_id)})
    
    if not user:
        raise HTTPException(404, "User not found")
    
    return get_user_response(user)

@app.get("/user/{user_id}/scans")
async def get_scan_history(user_id: str):
    """Get scan history for a user"""
    scans = list(db.scans.find({"user_id": ObjectId(user_id)}).sort("timestamp", -1))
    result = []
    
    for scan in scans:
        scan_data = {
            "id": str(scan["_id"]),
            "url": scan["url"],
            "timestamp": scan["timestamp"],
            "totalIssues": scan.get("total_issues", 0),
            "score": scan.get("score", 0)
        }
        
        # Include full result if available
        if "result" in scan:
            result_data = scan["result"]
            scan_data.update({
                "issuesBySeverity": result_data.get("issuesBySeverity", {}),
                "issuesByCategory": result_data.get("issuesByCategory", {}),
                "issues": result_data.get("issues", [])
            })
        
        result.append(scan_data)
    
    return {"scans": result}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
