# 🚀 LeanIX Project Sync Service

This project implements a **production-grade LeanIX webhook-driven synchronization system** that:

✅ Calculates child project progress based on Applications  
✅ Aggregates parent project progress from child projects  
✅ Propagates updates safely across project hierarchies  
✅ Prevents infinite loops and redundant updates  
✅ Performs full-state comparison (progress + description) before updating

---

## 🧠 Overview

This system synchronizes LeanIX Project status across hierarchical relationships using webhook-driven automation and internal function orchestration.

### Child Flow
- Fetch related Applications
- Calculate % completed
- Update project status
- Trigger parent recalculation

### Parent Flow
- Fetch child projects
- Aggregate progress values
- Build formatted description
- Update only if meaningful changes are detected

---

## 🔄 Architecture

```
Child Webhook
     ↓
Compute Application Progress
     ↓
Update LeanIX
     ↓
Direct Function Call → Parent Handler
     ↓
Aggregate Child Progress
     ↓
Update Parent Project
```

---

## 🔍 Change Detection Logic

The service compares the **full project status state** before deciding to update.

### ✅ Compared Fields
- Progress percentage
- Description text

### ✅ Behavior
- If BOTH progress and description are unchanged → skip update
- If either changes → perform update

### ✅ Benefit
- Prevents redundant writes
- Avoids recursive webhook chains
- Ensures descriptions stay accurate

---

## 🧾 Parent Project Status Format

Each parent project includes a detailed breakdown of child projects.

### Example

```
4 child projects with an average completion of 25%.
This value is calculated as the mean of all child project progress values, with missing progress treated as 0%.

Sub-project breakdown:
- Project A: 0% — Not started
- Project B: 50% — Backend complete
- Project C: 25% — In progress
- Project D: 25% — Initial setup
```

---

## 🔁 Webhook Safety & Debounce

### ✅ Loop Prevention
- Uses header detection for external calls
- Prevents recursive webhook loops

### ✅ Internal Call Handling
- Internal service calls bypass loop prevention using a flag
- Ensures safe parent-child propagation

### ✅ Throttling (Debounce)
- Prevents rapid repeated execution per Fact Sheet

---

## 📊 Observability & Logging

### Logs include:
- Full GraphQL responses
- Progress comparison checks
- Update decisions (updated / skipped / throttled)
- Parent propagation events

Example:

```
📊 Parent progress check → current: 25% | new: 30%
✅ Parent updated
```

---

## ⚙️ Environment Variables

```
LEANIX_BASE_URL=...
LEANIX_CLIENT_ID=...
LEANIX_CLIENT_SECRET=...
PORT=3000
```

---

## ▶️ Run Locally

```bash
npm install
npm start
```

---

## 🚀 Endpoints

This service exposes two webhook endpoints for LeanIX project synchronization.

### 📌 1. Child Project Webhook

#### Endpoint

```shell
POST /webhook/project-child
```

#### Description

This endpoint is triggered by LeanIX when a child project changes.
It calculates application completion progress and updates the project accordingly.

#### Handler

```javascript
app.post("/webhook/project-child", childHandler);Show more lines
```

#### Example Request

```shell
curl -X POST http://localhost:3000/webhook/project-child \  -H "Content-Type: application/json" \  -d '{"factSheet":{"id":"988a9cc2-e3eb-49c5-93f3-7615453374c9"}}'
```

### 📌 2. Parent Project Aggregation

#### Endpoint

```shell
POST /webhook/project-parent
```

#### Description

This endpoint aggregates progress from child projects and updates the parent project.
It is primarily used internally by the child handler, but remains externally accessible if needed.

#### Handler

```JavaScript
app.post("/webhook/project-parent", parentHandler);
```

#### Example Request

```Shell
curl -X POST http://localhost:3000/webhook/project-parent \  -H "Content-Type: application/json" \  -d '{"factSheet":{"id":"PARENT_FACT_SHEET_ID"}}'
```

### ✅ Notes

- All requests must include:

```JSON
{  "factSheet": {    "id": "<LeanIX Fact Sheet ID>"  }}
```

- Responses return 200 OK when:
  - Processing succeeds
  - Request is skipped (throttled, no changes, disabled, etc.)
- These endpoints are designed for webhook-driven automation and may safely be called repeatedly.

---

## ✅ Summary

This is a:

> 🔁 Loop-safe, state-aware, hierarchical LeanIX synchronization engine

---

## 📄 License