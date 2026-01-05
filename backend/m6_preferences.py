"""
M6: Preferences & Profiles Module
Handles user preferences, preference profiles, and usage analytics
"""
from fastapi import APIRouter, HTTPException
from pymongo import MongoClient
from bson import ObjectId
from typing import Optional, Dict, Any
from pydantic import BaseModel
from datetime import datetime

# This will be injected from main.py
db = None
get_default_preferences = None

def init_preferences_module(database, default_prefs_func):
    """Initialize the preferences module with database connection and default preferences function"""
    global db, get_default_preferences
    db = database
    get_default_preferences = default_prefs_func

router = APIRouter(prefix="/user/{user_id}", tags=["Preferences & Profiles"])

# Models
class UserPreferencesUpdate(BaseModel):
    preferences: Dict[str, Any]
    active_profile_id: Optional[str] = None

# Endpoints
@router.get("/preferences")
async def get_preferences(user_id: str):
    """Get user preferences"""
    if db is None:
        raise HTTPException(500, "Database not initialized")
    
    user = db.users.find_one({"_id": ObjectId(user_id)})
    
    if not user:
        raise HTTPException(404, "User not found")
    
    return {
        "preferences": user.get("preferences", get_default_preferences()),
        "active_profile_id": user.get("active_profile_id"),
        "role": user.get("role", "developer")
    }

@router.put("/preferences")
async def update_preferences(user_id: str, data: UserPreferencesUpdate):
    """Update user preferences"""
    if db is None:
        raise HTTPException(500, "Database not initialized")
    
    update_data = {"preferences": data.preferences}
    
    # Always update active_profile_id (can be None to clear it)
    if hasattr(data, 'active_profile_id'):
        update_data["active_profile_id"] = data.active_profile_id
    
    result = db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(404, "User not found")
    
    return {
        "updated": True,
        "preferences": data.preferences,
        "active_profile_id": update_data.get("active_profile_id")
    }

@router.get("/profiles")
async def get_profiles(user_id: str):
    """Get user preference profiles"""
    if db is None:
        raise HTTPException(500, "Database not initialized")
    
    user = db.users.find_one({"_id": ObjectId(user_id)})
    
    if not user:
        raise HTTPException(404, "User not found")
    
    profiles = user.get("profiles", [])
    return {"profiles": profiles}

@router.post("/profiles")
async def create_profile(user_id: str, profile_data: Dict[str, Any]):
    """Create a new preference profile"""
    if db is None:
        raise HTTPException(500, "Database not initialized")
    
    profile = profile_data.get("profile")
    if not profile:
        raise HTTPException(400, "Profile data required")
    
    result = db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$push": {"profiles": profile}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(404, "User not found")
    
    return {"created": True, "profile": profile}

@router.put("/profiles/{profile_id}")
async def update_profile(user_id: str, profile_id: str, profile_data: Dict[str, Any]):
    """Update an existing profile"""
    if db is None:
        raise HTTPException(500, "Database not initialized")
    
    profile = profile_data.get("profile")
    if not profile:
        raise HTTPException(400, "Profile data required")
    
    result = db.users.update_one(
        {"_id": ObjectId(user_id), "profiles.id": profile_id},
        {"$set": {"profiles.$": profile}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(404, "User or profile not found")
    
    return {"updated": True, "profile": profile}

@router.delete("/profiles/{profile_id}")
async def delete_profile(user_id: str, profile_id: str):
    """Delete a preference profile"""
    if db is None:
        raise HTTPException(500, "Database not initialized")
    
    result = db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$pull": {"profiles": {"id": profile_id}}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(404, "User not found")
    
    return {"deleted": True}

@router.get("/usage-analytics")
async def get_usage_analytics(user_id: str):
    """Get user usage analytics"""
    if db is None:
        raise HTTPException(500, "Database not initialized")
    
    user = db.users.find_one({"_id": ObjectId(user_id)})
    
    if not user:
        raise HTTPException(404, "User not found")
    
    analytics = user.get("usage_analytics", {
        "textResizeCount": 0,
        "aiRewriteCount": 0,
        "highContrastUsage": 0,
        "reducedMotionUsage": 0,
        "largerTextUsage": 0,
        "lastUpdated": datetime.utcnow().isoformat()
    })
    
    return analytics

@router.post("/usage-analytics")
async def update_usage_analytics(user_id: str, analytics_data: Dict[str, Any]):
    """Track user interaction patterns for recommendations"""
    if db is None:
        raise HTTPException(500, "Database not initialized")
    
    user = db.users.find_one({"_id": ObjectId(user_id)})
    
    if not user:
        raise HTTPException(404, "User not found")
    
    current_analytics = user.get("usage_analytics", {})
    
    # Update analytics (increment counters)
    updated_analytics = {
        "textResizeCount": current_analytics.get("textResizeCount", 0) + analytics_data.get("textResizeCount", 0),
        "aiRewriteCount": current_analytics.get("aiRewriteCount", 0) + analytics_data.get("aiRewriteCount", 0),
        "highContrastUsage": current_analytics.get("highContrastUsage", 0) + analytics_data.get("highContrastUsage", 0),
        "reducedMotionUsage": current_analytics.get("reducedMotionUsage", 0) + analytics_data.get("reducedMotionUsage", 0),
        "largerTextUsage": current_analytics.get("largerTextUsage", 0) + analytics_data.get("largerTextUsage", 0),
        "lastUpdated": datetime.utcnow().isoformat()
    }
    
    db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"usage_analytics": updated_analytics}}
    )
    
    return {"updated": True, "analytics": updated_analytics}

