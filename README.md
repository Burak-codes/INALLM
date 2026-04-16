# INALLM – Multi-Agent AI Orchestration System

INALLM is an experimental system that explores how multiple AI agents can collaborate to produce higher-quality outputs instead of relying on a single response.

Rather than treating AI as a one-shot tool, this project models a structured workflow where different AI roles interact, critique, and refine results iteratively.

---

## 🚀 Why This Project Exists

Most AI systems generate a single response and stop there.

However, real-world problem solving is iterative:

* ideas are generated
* reviewed
* challenged
* improved

INALLM brings this concept into AI systems by introducing **role-based collaboration between multiple LLMs**.

---

## 🧠 Core Idea

The system is built around three main roles:

* **Builder** → generates an initial solution
* **Reviewer** → analyzes and critiques the solution
* **Judge** → evaluates quality and assigns a score

This creates a feedback loop where outputs are continuously improved until they reach a certain quality threshold.

---

## 🔁 Orchestration Logic

The workflow operates as follows:

1. User submits a request
2. Builder generates a response
3. Reviewer evaluates and suggests improvements
4. Judge scores the result
5. If the score is below threshold → loop continues
6. If the score is sufficient → final output is produced

This transforms AI from a static responder into a **dynamic decision-making system**.

---

## 🔗 External Execution (Bridge System)

INALLM includes a bridge layer that allows finalized outputs to be sent into an external execution environment.

* Generates a final execution-ready prompt
* Allows user approval before execution
* Sends prompt via automation (AHK-based system)
* Supports importing results back into the system

This enables a full cycle:
**AI reasoning → human approval → real-world execution**

---

## 🧱 Architecture

* **Frontend & API**: Next.js (App Router)
* **Language**: TypeScript
* **Database**: MongoDB
* **Styling**: Tailwind CSS

### Key Modules

* `orchestrator/` → Builder / Reviewer / Judge workflow
* `llm/` → LLM abstraction layer (Gemini, Claude)
* `models/` → Case, Turn, BossDecision
* `bridge/` → External execution integration

---

## ⚙️ Key Features

* Multi-agent AI collaboration
* Iterative response refinement
* Score-based decision system
* External execution bridge (AntiGravity)
* Case-based workflow tracking
* Modular LLM provider integration

---

## ⚠️ Design Decisions

### Why TypeScript?

Type safety is critical in a system where multiple agents exchange structured data.
TypeScript prevents runtime inconsistencies and makes the orchestration logic more reliable.

### Why Multi-Agent?

Single responses are often shallow.
Iterative critique leads to more refined and consistent outputs.

---

## 🧪 Running the Project

```bash
npm install
npm run dev
```

---

## 🔐 Environment Variables

Create a `.env.local` file:

```env
MONGODB_URI=
GEMINI_API_KEY=
CLAUDE_API_KEY=
NEXT_PUBLIC_APP_URL=
```

---

## 🎯 Future Improvements

* Smarter evaluation metrics (beyond simple scoring)
* Adaptive role strategies
* Better loop detection
* UI improvements for orchestration visibility
* Expanded provider support

---

## 👤 Author

Burak Can İnal
