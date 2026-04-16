# INALLM – Multi-LLM Orchestration System

INALLM is a multi-agent AI orchestration system designed to improve the quality of AI-generated outputs through structured collaboration between different AI roles.

## 🚀 Overview

Instead of relying on a single AI response, INALLM introduces a workflow where multiple AI agents (Builder, Reviewer, and Judge) interact with each other to refine and evaluate solutions step-by-step.

The system aims to simulate a collaborative decision-making process, similar to how real teams iterate on ideas.

---

## 🧠 How It Works

The orchestration flow is based on three main roles:

- **Builder** → Generates an initial solution  
- **Reviewer** → Critiques and improves the solution  
- **Judge** → Evaluates the quality and assigns a score  

This loop continues until a predefined confidence threshold is reached.

---

## 🔁 Orchestration Flow

1. User submits a request
2. Builder generates a solution
3. Reviewer analyzes and provides feedback
4. Judge evaluates the result
5. If score is sufficient → final output is produced  
6. If not → system iterates again

---

## 🔗 AI Bridge Integration (AntiGravity)

INALLM includes a bridge system that allows finalized prompts to be transferred into an external execution environment.

- Final execution prompts are generated automatically
- User can approve or revise decisions
- Approved prompts are sent to an external tool via automation (AHK-based bridge)

This enables a seamless transition from **AI reasoning → real execution**

---

## 🧱 Architecture

- **Frontend & API**: Next.js (App Router)
- **Language**: TypeScript
- **Database**: MongoDB
- **Styling**: Tailwind CSS

### Core Modules

- `orchestrator/` → Builder / Reviewer / Judge logic
- `llm/` → LLM provider abstraction (Gemini, Claude)
- `models/` → Case, Turn, BossDecision
- `bridge/` → External execution integration

---

## ⚙️ Features

- Multi-agent AI orchestration
- Iterative solution refinement
- Score-based decision system
- External execution bridge (AntiGravity)
- Case-based workflow tracking
- Modular LLM provider system

---

## 🧪 Development Setup

```bash
npm install
npm run dev