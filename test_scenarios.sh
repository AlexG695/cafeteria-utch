#!/usr/bin/env bash
# ==============================================================================
# SIGSU API - cURL Test Suite for the 5 Functional Scenarios
# ==============================================================================

BASE_URL="http://localhost:8080"
echo "======================================================================"
echo " Starting SIGSU Automated cURL Test Suite"
echo " Target: ${BASE_URL}"
echo "======================================================================"
echo ""

# ------------------------------------------------------------------------------
# 1. SCENARIO 1: Authentication & Token Generation
# ------------------------------------------------------------------------------
echo "[1] Testing Authentication (POST /api/auth/login)..."

# 1.1 Student Login
echo " Logging in as Student (alex.garcia@utch.edu.mx)..."
STUDENT_LOGIN_RESP=$(curl -s -X POST "${BASE_URL}/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alex.garcia@utch.edu.mx",
    "password": "Sigsu2026*"
  }')
echo "Response: ${STUDENT_LOGIN_RESP}"

STUDENT_TOKEN=$(echo "${STUDENT_LOGIN_RESP}" | grep -o '"token":"[^"]*' | grep -o '[^"]*$')
echo "Student JWT acquired: ${STUDENT_TOKEN:0:25}..."
echo ""

# 1.2 Area Manager Login
echo " Logging in as Area Manager (dania.marquez@utch.edu.mx)..."
MANAGER_LOGIN_RESP=$(curl -s -X POST "${BASE_URL}/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "dania.marquez@utch.edu.mx",
    "password": "Sigsu2026*"
  }')
echo "Response: ${MANAGER_LOGIN_RESP}"

MANAGER_TOKEN=$(echo "${MANAGER_LOGIN_RESP}" | grep -o '"token":"[^"]*' | grep -o '[^"]*$')
echo "Area Manager JWT acquired: ${MANAGER_TOKEN:0:25}..."
echo ""

# ------------------------------------------------------------------------------
# 2. SCENARIO 2: Active Service Categories Catalog
# ------------------------------------------------------------------------------
echo "[2] Testing Service Catalog (GET /api/catalog/categories)..."
CATALOG_RESP=$(curl -s -X GET "${BASE_URL}/api/catalog/categories" \
  -H "Authorization: Bearer ${STUDENT_TOKEN}")
echo "Response: ${CATALOG_RESP}"
echo ""

# ------------------------------------------------------------------------------
# 3. SCENARIO 3: Create Service Request (201 Created)
# ------------------------------------------------------------------------------
echo "[3] Testing Create Service Request (POST /api/requests) - Expecting 201 Created..."
CREATE_RESP=$(curl -s -i -X POST "${BASE_URL}/api/requests" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${STUDENT_TOKEN}" \
  -d '{
    "categoryId": 2,
    "description": "Requesting official study certificate with current term grades for scholarship application."
  }')
echo "${CREATE_RESP}"

REQUEST_ID=$(echo "${CREATE_RESP}" | grep -o '"id":[0-9]*' | head -n 1 | cut -d: -f2)
echo "Created Service Request ID: ${REQUEST_ID}"
echo ""

# ------------------------------------------------------------------------------
# 4. SCENARIO 4: Bad Request Validation Error (400 Bad Request)
# ------------------------------------------------------------------------------
echo "[4] Testing Rejection on Inactive Category (POST /api/requests) - Expecting 400 Bad Request..."
REJECT_RESP=$(curl -s -i -X POST "${BASE_URL}/api/requests" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${STUDENT_TOKEN}" \
  -d '{
    "categoryId": 3,
    "description": "Requesting archived legacy document"
  }')
echo "${REJECT_RESP}"
echo ""

# ------------------------------------------------------------------------------
# 5. SCENARIO 5: Status Change (200 OK) and History Audit (200 OK)
# ------------------------------------------------------------------------------
if [ -n "${REQUEST_ID}" ]; then
  echo "[5.1] Updating Request Status by Area Manager (PATCH /api/requests/${REQUEST_ID}/status)..."
  UPDATE_RESP=$(curl -s -i -X PATCH "${BASE_URL}/api/requests/${REQUEST_ID}/status" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer ${MANAGER_TOKEN}" \
    -d '{
      "newStatus": "IN_PROGRESS",
      "comment": "Academic record validated in school system; pending director signature."
    }')
  echo "${UPDATE_RESP}"
  echo ""

  echo "[5.2] Querying Request Traceability History (GET /api/requests/${REQUEST_ID}/history)..."
  HISTORY_RESP=$(curl -s -X GET "${BASE_URL}/api/requests/${REQUEST_ID}/history" \
    -H "Authorization: Bearer ${STUDENT_TOKEN}")
  echo "History Response: ${HISTORY_RESP}"
  echo ""

  echo "[5.3] Querying Area Requests (GET /api/requests/area/1)..."
  AREA_RESP=$(curl -s -X GET "${BASE_URL}/api/requests/area/1" \
    -H "Authorization: Bearer ${MANAGER_TOKEN}")
  echo "Area Requests: ${AREA_RESP}"
  echo ""
else
  echo "[WARNING] Could not extract REQUEST_ID from step 3. Skipping step 5."
fi

echo "======================================================================"
echo " Test Suite Finished"
echo "======================================================================"
