from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import OAuth2PasswordBearer
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timedelta, timezone
from passlib.context import CryptContext
from jose import JWTError, jwt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Config
SECRET_KEY = os.environ.get("JWT_SECRET", "iron-club-secret-key-change-in-prod-please")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 30

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ============ MODELS ============
class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    username: str
    full_name: Optional[str] = None
    membership_status: Optional[str] = None
    membership_expiration_date: Optional[str] = None

class UserCreate(BaseModel):
    username: str
    password: str
    full_name: str
    membership_type: Literal["weekly", "monthly", "yearly"] = "monthly"
    membership_expiration_date: Optional[str] = None  # ISO date string

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    password: Optional[str] = None
    membership_type: Optional[Literal["weekly", "monthly", "yearly"]] = None
    membership_expiration_date: Optional[str] = None
    is_active: Optional[bool] = None

class UserOut(BaseModel):
    id: str
    username: str
    full_name: str
    role: str
    membership_type: Optional[str] = None
    membership_expiration_date: Optional[str] = None
    membership_status: str
    is_active: bool
    created_at: str

class Exercise(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    sets: int
    reps: str  # e.g. "10-12" or "12"
    rest_seconds: int
    video_url: Optional[str] = None
    notes: Optional[str] = None

class RoutineCreate(BaseModel):
    name: str
    description: Optional[str] = None
    level: Literal["Beginner", "Intermediate", "Advanced"]
    split: Literal["Push", "Pull", "Legs", "Upper", "Lower", "Full Body", "Calisthenics Skills"]
    image_url: Optional[str] = None
    exercises: List[Exercise] = []

class RoutineOut(RoutineCreate):
    id: str
    created_at: str


# ============ HELPERS ============
def hash_pw(p: str) -> str:
    return pwd_context.hash(p)

def verify_pw(p: str, h: str) -> bool:
    try:
        return pwd_context.verify(p, h)
    except Exception:
        return False

def create_token(username: str, role: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    payload = {"sub": username, "role": role, "exp": expire}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

def compute_membership_status(exp_date_str: Optional[str], is_active: bool) -> str:
    if not is_active:
        return "inactive"
    if not exp_date_str:
        return "expired"
    try:
        exp = datetime.fromisoformat(exp_date_str.replace("Z", "+00:00"))
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < datetime.now(timezone.utc):
            return "expired"
        return "active"
    except Exception:
        return "expired"

def user_to_out(u: dict) -> dict:
    exp = u.get("membership_expiration_date")
    return {
        "id": u["id"],
        "username": u["username"],
        "full_name": u.get("full_name", ""),
        "role": u.get("role", "client"),
        "membership_type": u.get("membership_type"),
        "membership_expiration_date": exp,
        "membership_status": compute_membership_status(exp, u.get("is_active", True)) if u.get("role") == "client" else "n/a",
        "is_active": u.get("is_active", True),
        "created_at": u.get("created_at", ""),
    }

async def get_current_user(token: Optional[str] = Depends(oauth2_scheme)) -> dict:
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
        if not username:
            raise HTTPException(status_code=401, detail="Invalid token")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"username": username}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    return user

async def require_active_client(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") == "admin":
        return user  # admin can also access client routes
    exp = user.get("membership_expiration_date")
    status_ = compute_membership_status(exp, user.get("is_active", True))
    if status_ != "active":
        raise HTTPException(status_code=403, detail="Membership expired")
    return user


# ============ AUTH ============
@api_router.post("/auth/login", response_model=TokenResponse)
async def login(body: LoginRequest):
    user = await db.users.find_one({"username": body.username.lower().strip()}, {"_id": 0})
    if not user or not verify_pw(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Usuario o contraseña incorrectos")
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Cuenta desactivada. Contacta a recepción.")
    # Block expired clients at login
    if user.get("role") == "client":
        exp_check = user.get("membership_expiration_date")
        status_check = compute_membership_status(exp_check, user.get("is_active", True))
        if status_check != "active":
            raise HTTPException(
                status_code=403,
                detail={
                    "code": "MEMBERSHIP_EXPIRED",
                    "message": "Tu membresía ha vencido. Pasa por recepción para renovar tu plan y volver a entrenar.",
                    "full_name": user.get("full_name", ""),
                    "username": user.get("username", ""),
                    "expiration_date": exp_check,
                }
            )
    token = create_token(user["username"], user["role"])
    exp = user.get("membership_expiration_date")
    return TokenResponse(
        access_token=token,
        role=user["role"],
        username=user["username"],
        full_name=user.get("full_name"),
        membership_status=compute_membership_status(exp, user.get("is_active", True)) if user["role"] == "client" else "n/a",
        membership_expiration_date=exp,
    )

@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user_to_out(user)


class ChangeCredentialsRequest(BaseModel):
    current_password: str
    new_username: Optional[str] = None
    new_password: Optional[str] = None

@api_router.post("/auth/change-credentials")
async def change_credentials(body: ChangeCredentialsRequest, user: dict = Depends(get_current_user)):
    if not verify_pw(body.current_password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Contraseña actual incorrecta")
    update = {}
    new_username = (body.new_username or "").strip().lower()
    if new_username and new_username != user["username"]:
        existing = await db.users.find_one({"username": new_username})
        if existing:
            raise HTTPException(status_code=400, detail="Ese usuario ya existe")
        update["username"] = new_username
    if body.new_password:
        if len(body.new_password) < 4:
            raise HTTPException(status_code=400, detail="La contraseña debe tener al menos 4 caracteres")
        update["password_hash"] = hash_pw(body.new_password)
    if not update:
        raise HTTPException(status_code=400, detail="No hay cambios para guardar")
    await db.users.update_one({"id": user["id"]}, {"$set": update})
    final_username = update.get("username", user["username"])
    new_token = create_token(final_username, user["role"])
    return {"ok": True, "access_token": new_token, "username": final_username}


# ============ ADMIN: USERS ============
@api_router.get("/users", response_model=List[UserOut])
async def list_users(search: Optional[str] = None, _: dict = Depends(require_admin)):
    query = {"role": "client"}
    if search:
        query["$or"] = [
            {"username": {"$regex": search, "$options": "i"}},
            {"full_name": {"$regex": search, "$options": "i"}},
        ]
    docs = await db.users.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [user_to_out(d) for d in docs]

@api_router.post("/users", response_model=UserOut)
async def create_user(body: UserCreate, _: dict = Depends(require_admin)):
    username = body.username.lower().strip()
    existing = await db.users.find_one({"username": username})
    if existing:
        raise HTTPException(status_code=400, detail="Usuario ya existe")
    # If exp date not provided, compute from membership_type
    exp = body.membership_expiration_date
    if not exp:
        days = {"weekly": 7, "monthly": 30, "yearly": 365}[body.membership_type]
        exp = (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()
    doc = {
        "id": str(uuid.uuid4()),
        "username": username,
        "password_hash": hash_pw(body.password),
        "full_name": body.full_name,
        "role": "client",
        "membership_type": body.membership_type,
        "membership_expiration_date": exp,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(doc)
    return user_to_out(doc)

@api_router.put("/users/{user_id}", response_model=UserOut)
async def update_user(user_id: str, body: UserUpdate, _: dict = Depends(require_admin)):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="No encontrado")
    update = {}
    if body.full_name is not None:
        update["full_name"] = body.full_name
    if body.password:
        update["password_hash"] = hash_pw(body.password)
    if body.membership_type is not None:
        update["membership_type"] = body.membership_type
    if body.membership_expiration_date is not None:
        update["membership_expiration_date"] = body.membership_expiration_date
    if body.is_active is not None:
        update["is_active"] = body.is_active
    if update:
        await db.users.update_one({"id": user_id}, {"$set": update})
    fresh = await db.users.find_one({"id": user_id}, {"_id": 0})
    return user_to_out(fresh)

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, _: dict = Depends(require_admin)):
    res = await db.users.delete_one({"id": user_id, "role": "client"})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="No encontrado")
    return {"ok": True}


# ============ DASHBOARD ============
@api_router.get("/dashboard/stats")
async def dashboard_stats(_: dict = Depends(require_admin)):
    users = await db.users.find({"role": "client"}, {"_id": 0}).to_list(10000)
    active = sum(1 for u in users if compute_membership_status(u.get("membership_expiration_date"), u.get("is_active", True)) == "active")
    expired = sum(1 for u in users if compute_membership_status(u.get("membership_expiration_date"), u.get("is_active", True)) == "expired")
    total_routines = await db.routines.count_documents({})
    # weekly activity: members whose memberships were created in last 7 days
    week_ago = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    weekly = sum(1 for u in users if u.get("created_at", "") >= week_ago)
    return {
        "active_members": active,
        "expired_members": expired,
        "total_routines": total_routines,
        "weekly_activity": weekly,
        "total_members": len(users),
    }


# ============ ROUTINES ============
@api_router.get("/routines", response_model=List[RoutineOut])
async def list_routines(level: Optional[str] = None, split: Optional[str] = None, _: dict = Depends(require_active_client)):
    q = {}
    if level:
        q["level"] = level
    if split:
        q["split"] = split
    docs = await db.routines.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return docs

@api_router.get("/routines/{routine_id}", response_model=RoutineOut)
async def get_routine(routine_id: str, _: dict = Depends(require_active_client)):
    doc = await db.routines.find_one({"id": routine_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="No encontrada")
    return doc

@api_router.post("/routines", response_model=RoutineOut)
async def create_routine(body: RoutineCreate, _: dict = Depends(require_admin)):
    doc = body.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    await db.routines.insert_one(doc.copy())
    doc.pop("_id", None)
    return doc

@api_router.put("/routines/{routine_id}", response_model=RoutineOut)
async def update_routine(routine_id: str, body: RoutineCreate, _: dict = Depends(require_admin)):
    update = body.model_dump()
    res = await db.routines.update_one({"id": routine_id}, {"$set": update})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="No encontrada")
    fresh = await db.routines.find_one({"id": routine_id}, {"_id": 0})
    return fresh

@api_router.delete("/routines/{routine_id}")
async def delete_routine(routine_id: str, _: dict = Depends(require_admin)):
    res = await db.routines.delete_one({"id": routine_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="No encontrada")
    return {"ok": True}


# ============ SEED ============
async def seed_data():
    # Admin
    if not await db.users.find_one({"username": "admin"}):
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "username": "admin",
            "password_hash": hash_pw("admin123"),
            "full_name": "Recepcionista",
            "role": "admin",
            "is_active": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logging.info("Admin seeded")

    # Sample clients
    sample_clients = [
        ("carlos", "Carlos Mendez", "monthly", 25),
        ("maria", "Maria Lopez", "yearly", 200),
        ("juan", "Juan Perez", "weekly", 3),
        ("ana", "Ana Garcia", "monthly", -5),  # expired
        ("luis", "Luis Ramirez", "monthly", 12),
    ]
    for username, full_name, mtype, days_left in sample_clients:
        if not await db.users.find_one({"username": username}):
            exp = (datetime.now(timezone.utc) + timedelta(days=days_left)).isoformat()
            await db.users.insert_one({
                "id": str(uuid.uuid4()),
                "username": username,
                "password_hash": hash_pw("1234"),
                "full_name": full_name,
                "role": "client",
                "membership_type": mtype,
                "membership_expiration_date": exp,
                "is_active": True,
                "created_at": datetime.now(timezone.utc).isoformat(),
            })

    # Sample routines if none exist
    if await db.routines.count_documents({}) == 0:
        # Using fitness GIFs from public sources as exercise demos (Hevy-style looping clips)
        def ex(name, sets, reps, rest, video, notes=""):
            return {
                "id": str(uuid.uuid4()),
                "name": name, "sets": sets, "reps": reps, "rest_seconds": rest,
                "video_url": video, "notes": notes,
            }

        # Reliable exercise demo images from Unsplash (Hevy-style cards — static images per exercise)
        videos = {
            "bench": "https://images.unsplash.com/photo-1532029837206-abbe2b7620e3?w=400",
            "ohp": "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=400",
            "squat": "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=400",
            "deadlift": "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=400",
            "pullup": "https://images.unsplash.com/photo-1598266663439-2056e6900366?w=400",
            "row": "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=400",
            "curl": "https://images.unsplash.com/photo-1581009137042-c552e485697a?w=400",
            "pushup": "https://images.unsplash.com/photo-1530021232320-687d8e3dba54?w=400",
            "lunge": "https://images.unsplash.com/photo-1434596922112-19c563067271?w=400",
            "plank": "https://images.unsplash.com/photo-1601422407692-ec4eeec1d9b3?w=400",
            "muscleup": "https://images.unsplash.com/photo-1599058917212-d750089bc07e?w=400",
            "lpullover": "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=400",
        }

        routines = [
            {
                "name": "Push Power",
                "description": "Pecho, hombros y tríceps. Día de empuje pesado.",
                "level": "Intermediate", "split": "Push",
                "image_url": "https://images.unsplash.com/photo-1613845205719-8c87760ab728?w=600",
                "exercises": [
                    ex("Press Banca", 4, "8-10", 90, videos["bench"], "Mantén escápulas retraídas"),
                    ex("Press Militar", 4, "8-10", 90, videos["ohp"]),
                    ex("Flexiones", 3, "12-15", 60, videos["pushup"]),
                    ex("Fondos en paralelas", 3, "10", 75, videos["pushup"]),
                ],
            },
            {
                "name": "Pull Strength",
                "description": "Espalda y bíceps. Tracción horizontal y vertical.",
                "level": "Intermediate", "split": "Pull",
                "image_url": "https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=600",
                "exercises": [
                    ex("Dominadas", 4, "6-10", 90, videos["pullup"], "Agarre prono"),
                    ex("Remo con barra", 4, "8-10", 90, videos["row"]),
                    ex("Curl con barra", 3, "10-12", 60, videos["curl"]),
                    ex("Pullover", 3, "12", 60, videos["lpullover"]),
                ],
            },
            {
                "name": "Leg Day Brutal",
                "description": "Piernas completo. Cuádriceps, glúteos e isquios.",
                "level": "Advanced", "split": "Legs",
                "image_url": "https://images.unsplash.com/photo-1574679626212-7d11aa571832?w=600",
                "exercises": [
                    ex("Sentadilla", 5, "5", 120, videos["squat"], "Profundidad completa"),
                    ex("Peso muerto rumano", 4, "8", 120, videos["deadlift"]),
                    ex("Zancadas", 3, "12 cada lado", 60, videos["lunge"]),
                ],
            },
            {
                "name": "Beginner Full Body",
                "description": "Rutina de cuerpo completo para principiantes.",
                "level": "Beginner", "split": "Full Body",
                "image_url": "https://images.unsplash.com/photo-1578762560042-46ad127c95ea?w=600",
                "exercises": [
                    ex("Sentadilla con peso corporal", 3, "12", 60, videos["squat"]),
                    ex("Flexiones rodillas", 3, "10", 60, videos["pushup"]),
                    ex("Remo con mancuerna", 3, "10", 60, videos["row"]),
                    ex("Plancha", 3, "30s", 45, videos["plank"]),
                ],
            },
            {
                "name": "Upper Body Hypertrophy",
                "description": "Volumen para tren superior.",
                "level": "Intermediate", "split": "Upper",
                "image_url": "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?w=600",
                "exercises": [
                    ex("Press banca inclinado", 4, "8-10", 90, videos["bench"]),
                    ex("Remo en T", 4, "10", 75, videos["row"]),
                    ex("Press hombro mancuernas", 3, "10-12", 60, videos["ohp"]),
                    ex("Curl bíceps", 3, "12", 45, videos["curl"]),
                ],
            },
            {
                "name": "Calisthenics Skills",
                "description": "Trabajo de habilidades calisténicas avanzadas.",
                "level": "Advanced", "split": "Calisthenics Skills",
                "image_url": "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=600",
                "exercises": [
                    ex("Muscle Up", 5, "3-5", 120, videos["muscleup"], "Explosivo"),
                    ex("Dominadas con peso", 4, "6", 120, videos["pullup"]),
                    ex("Plancha L-sit", 4, "20s", 90, videos["plank"]),
                ],
            },
            {
                "name": "Lower Body Power",
                "description": "Fuerza explosiva tren inferior.",
                "level": "Advanced", "split": "Lower",
                "image_url": "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=600",
                "exercises": [
                    ex("Sentadilla pesada", 5, "5", 180, videos["squat"]),
                    ex("Peso muerto", 4, "5", 180, videos["deadlift"]),
                    ex("Zancadas búlgaras", 3, "10", 90, videos["lunge"]),
                ],
            },
        ]
        for r in routines:
            r["id"] = str(uuid.uuid4())
            r["created_at"] = datetime.now(timezone.utc).isoformat()
            await db.routines.insert_one(r.copy())
        logging.info(f"Seeded {len(routines)} routines")


# ============ APP ============
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def on_startup():
    await seed_data()
    logger.info("Oz Fitness Gym API ready")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
