# INALLM - Boss Orchestrator + AntiGravity UI Bridge

INALLM is a specialized local orchestrator that bridges human direction (Boss) with the AntiGravity LLM via an AutoHotkey-powered UI bridge.

🌐 **Bilingual UI** — Turkish (default) and English. Switch anytime from Settings or the sidebar globe button.

## Prerequisites

- Node.js (v18+)
- MongoDB (Local Compass Installation)
- AutoHotkey v2 (Windows)

## Setup & First Run Checklist

- [ ] Create `.env.local` at the project root (copy from `.env.example` or add manually):
  ```
  MONGODB_URI=mongodb://127.0.0.1:27017/inallm
  ```
- [ ] Ensure MongoDB service is running
- [ ] Run `npm install` and `npm run dev`
- [ ] Open `/cases/[id]`, use **Copy Prompt**, press **F8**, wait for response, press **F9**, click **Import**

> **Note:** After creating or changing `.env.local`, you **must restart** `npm run dev` for changes to take effect.

### Environment Example

```
MONGODB_URI=mongodb://127.0.0.1:27017/inallm
```

> **Note:** Use `127.0.0.1` instead of `localhost` if DNS resolution issues occur.

## How to use the Bridge

1. Create a Case in INALLM via `http://localhost:3000/chat`.
2. Generate the builder prompt.
3. Press **F8** to send the prompt to AntiGravity (runs in VS Code).
4. Wait for generation to complete.
5. Press **F9** to grab the response from AntiGravity.
6. Paste the response into the INALLM import panel (or use F9 script's auto-paste via Ctrl+Shift+I).
7. Decide the next action using the action modals.

## Auto Evaluator + Auto Mode

INALLM includes a deterministic Auto Evaluator that analyzes imported builder outputs and recommends the next Boss action.

### How It Works

When you import a response via F9, the evaluator automatically:
- Checks output length, refusal language, TODO/placeholder markers, compile errors, security risks
- Checks for code blocks, file paths, build success indicators
- Produces a recommendation: **PROCEED**, **REVISE**, **MORE_ROUND**, or **MANUAL**
- Assigns a confidence score (0–100%)

The evaluator result is displayed in an amber panel on the case details page.

### Auto-Decision Mode

Go to **Settings** and enable **Auto Mode** to let the evaluator automatically apply decisions:

| Setting | Default | Description |
|---|---|---|
| Auto Mode Enabled | Off | Master toggle |
| Confidence Threshold | 85% | Minimum confidence to auto-apply |
| Allow Auto PROCEED | Off | Safety default: cases always need boss confirmation |
| Allow Auto REVISE | On | Auto-send revision requests |
| Allow Auto MORE_ROUND | On | Auto-trigger polish rounds |
| Allow Auto MANUAL | Off | Requires explicit boss action |

> **Important:** Auto PROCEED is disabled by default. The evaluator will never auto-finalize a case unless you explicitly enable it in settings.

## Troubleshooting Bridge Focus

If F8 or F9 fail to focus the correct inputs (e.g. they paste into the editor instead of AntiGravity):
1. Open `tools/bridge/inallm_bridge.ahk`.
2. Press **F10** to enter calibration mode. This shows your mouse coordinates and copies them to the clipboard.
3. Hover over the AntiGravity Input area, press **F10**, and paste the coordinates into `AG_INPUT_X` and `AG_INPUT_Y` at the top of the script.
4. Hover over the AntiGravity Output area, press **F10**, and replace `AG_OUTPUT_X` and `AG_OUTPUT_Y`.
5. Restart the AHK script.

> **Important:** F8 and F9 will refuse to run until coordinates are calibrated. You will see a warning dialog.
