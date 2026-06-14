# train_local.py
from math import sqrt
import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsRegressor

# 1. Load your local copy of the dataset
# Make sure you have downloaded 'student-por.csv' to your project folder
df = pd.read_csv("student-por.csv")

# 2. Extract selected features
feat = ["Walc", "absences", "G1", "G2"]
features = df[feat]
target = df["G3"]

# 3. Train your optimized model
X_train, X_test, y_train, y_test = train_test_split(
    features, target, test_size=0.2, random_state=42
)

# Using your optimized KNN configuration from your GridSearchCV tuning
model = KNeighborsRegressor(n_neighbors=7, n_jobs=1, metric="manhattan")
model.fit(X_train, y_train)

# 4. Save it locally
joblib.dump(model, "failsafe_model.pkl")
print("Model trained and saved locally successfully!")