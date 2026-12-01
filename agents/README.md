# POV3D Multi-Agent Studio Blueprint (English Only)

This folder defines a **3-agent production pipeline** inside the `pov3d` repository for creating **English-only 9:16 Ligne Claire 3D POV Fisheye** short videos in the **fascinating rarely-known real-world facts** niche.

> **Note for the Setup / Orchestrator Agent:**
> All LLM slots, TTS/VO provider slots, and API env variable names in `agents/pipeline.config.json` are intentionally left **empty (`""`)**.
> On first setup, ask the user which LLM, TTS/VO tool/API, and voices to assign to each role, fill `agents/pipeline.config.json`, then run the pipeline!

---

## Pipeline Overview

```text
[Agent 1: fact-story-researcher]
   Researches a verified rare/fascinating real-world fact (English)
   & crafts a first-person POV story arc (Hook -> Escalation -> Payoff)
            │
            ▼  episodes/<slug>/01-story-brief.json
[Agent 2: vo-dialogue-director]
   Turns the brief into expressive, non-slop spoken English dialogue/VO,
   generates audio clips via configured TTS, and runs render/extract-lipsync.py
            │
            ▼  episodes/<slug>/02-vo-package.json + voice.mp3 + lipsync.js
[Agent 3: pov3d-director-coder]
   Designs 4-Layer Detailed 3D scenes & POV camera/hands (using ONLY SKILL.md + references/),
   writes scene.js + episode.js + sfx/build_sfx.py, runs Instabox Stills QA + Self-Critique,
   renders detached full MP4 on Instabox, finalizes FFmpeg audio mix, and pulls out/<slug>.mp4
```

---

## First-Time Setup Questions (For Orchestrator Agent)

Before running the first episode, check `agents/pipeline.config.json`. For any empty (`""`) field, ask the user:
1. **Models (LLM per role):**
   - Agent 1 (`fact-story-researcher`): Which model/provider? *(needs web search + strong storytelling)*
   - Agent 2 (`vo-dialogue-director`): Which model/provider? *(needs sharp dialogue writing)*
   - Agent 3 (`pov3d-director-coder`): Which model/provider? *(heaviest role — pick strongest coding, 3D spatial reasoning & vision QA model)*
2. **Voiceover / TTS Engine (Agent 2):**
   - Which TTS provider/CLI/API will Agent 2 use? *(e.g. ElevenLabs, OpenAI TTS, Edge-TTS, Gemini TTS, or script-only mode)*
   - Which voice IDs map to `alex`, `companion`, `stranger_or_expert`, and `intercom_or_narrator`?
3. **Render Config (Agent 3):**
   - Confirm Instabox sandbox (`rea-video:/data/home/pov3d`) and `INSTABOX_API_KEY` env var.
   - Confirm default episode length (`30s` / `45s` / `60s`) and output resolution (`540x960` / `720x1280` / `1080x1920`).

---

## Files in This Folder

| File | Purpose |
| :--- | :--- |
| `agents/pipeline.config.json` | Pluggable config manifest (LLM per role, TTS engine/voices, Instabox target) |
| `agents/01-fact-story-researcher.md` | System prompt & rules for **Agent 1** (Research + POV Story Arc, English only) |
| `agents/02-vo-dialogue-director.md` | System prompt & rules for **Agent 2** (Anti-Slop Expressive English VO + Audio + Lip-Sync) |
| `agents/03-pov3d-director-coder.md` | System prompt & rules for **Agent 3** (3D World/Scene Coding, SFX, Instabox Render & FFmpeg Finalize) |
| `agents/schemas/01-story-brief.schema.json` | Strict JSON handoff schema from Agent 1 → Agent 2 & 3 |
| `agents/schemas/02-vo-package.schema.json` | Strict JSON handoff schema from Agent 2 → Agent 3 |
