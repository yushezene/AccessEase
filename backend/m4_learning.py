"""
M4: Learning & Simulator Module
Handles learning progress tracking for accessibility education
"""
from fastapi import APIRouter, HTTPException
from pymongo import MongoClient
from bson import ObjectId
from typing import Optional, Dict, Any
from pydantic import BaseModel

# This will be injected from main.py
db = None

def init_learning_module(database):
    """Initialize the learning module with database connection"""
    global db
    db = database

router = APIRouter(prefix="/user/{user_id}/learning-progress", tags=["Learning & Simulator"])

# Models
class LearningProgressUpdate(BaseModel):
    completed_conditions: Optional[list] = []
    completed_sections: Optional[Dict[str, list]] = {}
    quiz_scores: Optional[Dict[str, int]] = {}
    last_viewed: Optional[str] = None

# Endpoints
@router.get("")
async def get_learning_progress(user_id: str):
    """Get learning progress for a user"""
    if db is None:
        raise HTTPException(500, "Database not initialized")
    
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

@router.put("")
async def update_learning_progress(user_id: str, data: LearningProgressUpdate):
    """Update learning progress for a user"""
    if db is None:
        raise HTTPException(500, "Database not initialized")
    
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

