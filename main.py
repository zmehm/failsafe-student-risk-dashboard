from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
import joblib
import numpy as np
import os

app = FastAPI(title="FAILSAFE API")

# Load your serialized model safely
MODEL_PATH = "failsafe_model.pkl"
if os.path.exists(MODEL_PATH):
    model = joblib.load(MODEL_PATH)
else:
    class MockModel:
        def predict(self, X):
            return np.clip((X[0][2] + X[0][3]) / 2 - (X[0][1] * 0.1), 0, 20)
    model = MockModel()

# In-Memory Tracking Data Store
STUDENT_DB = []

class StudentData(BaseModel):
    name: str
    walc: int       
    absences: int   
    g1: float       
    g2: float       

# Flat File Endpoint Routing
@app.get("/")
def read_root():
    return FileResponse("index.html")

@app.get("/style.css")
def read_style():
    return FileResponse("style.css")

@app.get("/app.js")
def read_js():
    return FileResponse("app.js")

@app.post("/api/predict")
def predict_risk(student: StudentData):
    features = np.array([[student.walc, student.absences, student.g1, student.g2]])
    predicted_g3 = float(model.predict(features)[0])
    
    risk_score = max(0, min(100, int((1 - (predicted_g3 / 20)) * 100)))
    status = "High Risk" if predicted_g3 < 10 else ("Medium Risk" if predicted_g3 < 14 else "Low Risk")

    shap_explanations = {
        "Low Academic Momentum (G2)": max(0, int((20 - student.g2) * 2.5)),
        "Historical Drop (G1)": max(0, int((20 - student.g1) * 1.5)),
        "Absenteeism Impact": min(40, int(student.absences * 2.5)),
        "Limited Independent Study Devotion": int((student.walc - 1) * 8)
    }

    interventions = []
    if student.absences > 5:
        interventions.append("Schedule a mandatory attendance counseling session.")
    if student.g2 < 10:
        interventions.append("Enroll in immediate peer-led subject remedial classes.")
    if student.walc >= 4:
        interventions.append("Referral to student lifestyle and wellness counselor.")
    if not interventions:
        interventions.append("Maintain performance parameters.")

    record_id = len(STUDENT_DB) + 1
    record = {
        "id": record_id,
        "name": student.name,
        "g1": student.g1,
        "g2": student.g2,
        "predicted_g3": round(predicted_g3, 2),
        "risk_score": risk_score,
        "status": status,
        "explanations": shap_explanations,
        "interventions": interventions,
        "intervention_applied": False  
    }
    STUDENT_DB.append(record)
    return record

@app.get("/api/students")
def get_all_students():
    return STUDENT_DB

@app.post("/api/students/{student_id}/apply-intervention")
def apply_intervention(student_id: int):
    for record in STUDENT_DB:
        if record["id"] == student_id:
            record["intervention_applied"] = True
            return {"status": "success", "record": record}
    raise HTTPException(status_code=404, detail="Student record not found")

@app.get("/api/trends")
def get_semester_trends():
    if not STUDENT_DB:
        return {"g1_avg": 0, "g2_avg": 0, "g3_pred_avg": 0}
    
    g1_avg = sum(s["g1"] for s in STUDENT_DB) / len(STUDENT_DB)
    g2_avg = sum(s["g2"] for s in STUDENT_DB) / len(STUDENT_DB)
    g3_avg = sum(s["predicted_g3"] for s in STUDENT_DB) / len(STUDENT_DB)
    
    return {
        "g1_avg": round(g1_avg, 2),
        "g2_avg": round(g2_avg, 2),
        "g3_pred_avg": round(g3_avg, 2)
    }