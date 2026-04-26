from flask import Flask, request, jsonify
from flask_cors import CORS
from datetime import datetime

# 🔥 ML IMPORTS
from ML.preprocessing import load_data, create_labels, get_features
from sklearn.ensemble import RandomForestClassifier
import numpy as np

app = Flask(__name__)
CORS(app)

# ===========================
# 🔥 LOAD ML MODEL (ONCE)
# ===========================
print("🚀 Loading ML model...")

df = load_data()
df = create_labels(df)
features = get_features(df)

X = df[features]
y = df['pollution_level']

# 🔥 Reduce overfitting slightly
model = RandomForestClassifier(n_estimators=50, max_depth=5)
model.fit(X, y)

print("✅ ML model loaded successfully")


# ===========================
# 📍 EXISTING API (UPDATED)
# ===========================
@app.route('/api/map-click', methods=['POST'])
def handle_map_click():
    data = request.json

    lat = data.get('latitude')
    lng = data.get('longitude')
    timestamp = data.get('timestamp')

    print(f"\n--- NEW DATA RECEIVED ---")
    print(f"Time: {timestamp}")
    print(f"Coordinates: {lat}, {lng}")
    print(f"-------------------------")

    try:
        # 🔥 STEP 1: Calculate distance
        df['distance'] = ((df['latitude'] - lat)**2 + (df['longitude'] - lng)**2)**0.5

        # 🔥 STEP 2: GET ONLY CLOSEST POINT (FIX)
        nearest = df.nsmallest(1, 'distance')

        # 🔥 STEP 3: Prepare input (NO MEAN)
        input_data = nearest[features].values

        print("🔍 Input to model:", input_data)

        # 🔥 STEP 4: Predict
        prediction = model.predict(input_data)[0]

        # 🔥 STEP 5: Response
        result = {
            "pollution_level": int(prediction),
            "risk_score": float(prediction * 33.3),
            "status": ["Low", "Moderate", "Critical"][prediction],
            "coral_risk": float(prediction * 25),
            "biodiversity": ["Healthy", "Moderate", "Critical"][prediction]
        }

        return jsonify({
            "status": "success",
            "message": "Prediction generated successfully",
            "received": {
                "lat": lat,
                "lng": lng
            },
            "prediction": result
        }), 200

    except Exception as e:
        print("❌ Error:", str(e))
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500


# ===========================
# 🚀 RUN SERVER
# ===========================
if __name__ == '__main__':
    print("🚀 Python Backend running on http://localhost:5000")
    print("🔥 ML-powered predictions enabled")
    print("Click on the map to see live predictions!")
    app.run(host='0.0.0.0', port=5000, debug=True)*/