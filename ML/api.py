from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from preprocessing import load_data, create_labels, get_features
app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
df = load_data()
df = create_labels(df)
features = get_features(df)

X = df[features]
y = df['pollution_level']

model = RandomForestClassifier()
model.fit(X, y)

@app.get("/stations")
def get_stations(limit: int = 50):
    """Returns a list of sampled stations with risk predictions"""
    sample = df.sample(min(limit, len(df)))

    stations = []
    for _, row in sample.iterrows():
        input_data = row[features].values.reshape(1, -1)
        pred = int(model.predict(input_data)[0])
        category = ["HEALTHY", "MODERATE", "CRITICAL"][pred]
        color = [50, 200, 100] if pred == 0 else [255, 140, 0] if pred == 1 else [220, 50, 50]

        stations.append({
            "name": f"Station {int(row.get('id', _))}",
            "lat": float(row['latitude']),
            "lon": float(row['longitude']),
            "score": float(100 - (pred * 33.3)),
            "risk": ["Low Risk", "Moderate Risk", "High Risk"][pred],
            "riskPct": float(pred * 33.3),
            "radius": int((pred + 1) * 20000),
            "elevation": int((pred + 1) * 1000),
            "category": category,
            "region": "Global Ocean",
            "color": color
        })

    return stations

@app.get("/predict")
def predict(lat: float, lon: float):
    # 🔥 STEP 1: find nearest data
    df['distance'] = ((df['latitude'] - lat)**2 + (df['longitude'] - lon)**2)**0.5
    nearest = df.nsmallest(50, 'distance')

    # 🔥 STEP 2: take average features
    input_data = nearest[features].mean().values.reshape(1, -1)

    # 🔥 STEP 3: predict
    pred = int(model.predict(input_data)[0])

    # 🔥 STEP 4: response mapping
    return {
        "lat": lat,
        "lon": lon,
        "pollution_level": pred,
        "risk_score": float(pred * 33.3),
        "status": ["Low", "Moderate", "Critical"][pred],
        "coral_risk": float(pred * 25),
        "biodiversity": ["Healthy", "Moderate", "Critical"][pred]
    }