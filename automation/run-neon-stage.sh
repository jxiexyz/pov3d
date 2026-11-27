#!/usr/bin/env bash
set -euo pipefail

BRIEF_PATH="${1:?Usage: run-neon-stage.sh <brief_json_path>}"
REPO_DIR="/srv/agy-workspaces/default/myvideoskills"
TOON_DIR="/srv/agy-workspaces/default/ToonKit"

if [ ! -f "$BRIEF_PATH" ]; then
  echo "Brief file not found: $BRIEF_PATH" >&2
  exit 1
fi

RUN_DIR="$(dirname "$BRIEF_PATH")"
LOG_FILE="${RUN_DIR}/neon-stage.log"
PROMPT_FILE="${RUN_DIR}/neon-prompt.txt"

cat > "$PROMPT_FILE" <<EOF
You are Stage 2 (3D POV Horror Production Director, Shader/Asset Builder & Sound Designer) running on Gemini 4 Neon.

Your job is to take the story brief at:
  ${BRIEF_PATH}
and turn it into a CHILLING, VIRAL-READY 9:16 3D Cel-Shaded POV Fisheye Interactive Horror/Thriller video built in ${TOON_DIR} and rendered remotely on InstaBox — matching the visual polish, clean hands, rounded iPhone Pro (Dynamic Island), 24fps real audio lip-sync, tight spatial logic, and cinema-grade stereo horror SFX of our benchmark episode \`dont-smile-back\`.

Mandatory instructions (follow in order):
1. Read these skill & reference files first:
   - /root/.gemini/config/skills/voice-over/SKILL.md
   - /root/.gemini/config/skills/pov-horror-3d-video/SKILL.md
   - ${TOON_DIR}/src/pov/pov-horror-kit.js (REUSE createPOVHorrorRig, createIPhoneScreenTextures, createCleanMittenHand, createSculptedHand3D, makeRoundedRectShape, smoothRange!)
   - ${TOON_DIR}/render/extract-lipsync.py (REUSE for 24fps audio RMS lip-sync + multi-voice voice.mp3 mixing!)
   - ${TOON_DIR}/src/stages/dont-smile-back-stage.js (gold-standard 3D POV Fisheye horror reference)
   - ${TOON_DIR}/episodes/dont-smile-back/sfx/build_pro_sfx.py (gold-standard 44.1kHz stereo horror SFX generator reference)
2. Read the story brief (${BRIEF_PATH}) — especially \`horror_rules\`, \`dialogue_lines\`, \`iphone_screen_copy\`, \`choice_ui\`, \`world_and_set_concept\`, and \`sfx_plan\` — plus ${REPO_DIR}/automation/history.json so this episode's setting, colors, props, and horror rules are 100% distinct from recent runs!
3. STRICT NON-NEGOTIABLE CRAFT & ANTI-BUG STANDARDS:
   - **3D CEL-SHADED POV FISHEYE:** Set \`postProcess: { fisheye: 0.42, zoom: 1.0 }\` in \`episode.js\`, wide POV FOV (86 to 98 deg), bright flat 2-tone cel lighting + overhead interior PointLights + crisp dark ink outlines (\`0x111318\`).
   - **ZERO TOP POPUPS / ZERO GIANT SIGNBOARDS:** NEVER set \`beat.ageBadge\`. Keep all text diegetic (natural world signs, LED displays, rounded iPhone Pro Dynamic Island screen) plus clean bottom white-outlined subtitles and the final blurred A/B \`choiceUI\`.
   - **BUG-FREE 3D HANDS & IPHONE PRO (DYNAMIC ISLAND):**
     * ALWAYS use \`createPOVHorrorRig\` and \`createIPhoneScreenTextures\` from \`src/pov/pov-horror-kit.js\` (beveled rounded space-black iPhone Pro with Dynamic Island, camera lens glint, red '!' alert dot, and smooth non-cracking convex left hand!).
     * NEVER use \`ExtrudeGeometry\` with bevels for hand palms (causes BackSide outline crack lines).
     * Use \`createCleanMittenHand\` for all character resting/walking/warning poses; toggle \`createSculptedHand3D('open_reach')\` ONLY when the Companion reaches directly toward MC in the climax, ensuring both 5-finger open palms align cleanly facing each other!
     * For any character's right arm at +X, positive +Z rotation swings OUTWARD away from the face so waving strangers NEVER block their own chin/mouth!
     * NEVER show a phantom overhead strap in settings or beats where MC is not holding a strap (pass \`showStrap: false\` to \`applyArmMode\` when not on a train/bus, or use \`front_stand\` / \`sprint_run\` / \`reach_hand\`).
   - **AIRTIGHT SPATIAL LOGIC:**
     * Keep 3D room geography 100% consistent across every pan.
     * During MC's sprint, hide the Companion behind the camera (\`hidden_behind\`) — NEVER leave them magically teleported ahead by the escape door! Have them run smoothly into frame beside MC on the very next beat.
     * Keep the climax \`Grab my hand!\` beat cleanly separated from the advancing threat (turn sideways to the Companion against a clean wall/door so NO anomalous figures pop behind their face!).
   - **STRICT ZERO EM-DASH / EN-DASH RULE:** NEVER use em-dashes or en-dashes ANYWHERE (not in dialogue, captions, iPhone screen copy, 3D signs, choiceUI, YouTube title, or YouTube description).
4. GENERATE MULTI-VOICE ELEVENLABS DIALOGUE + 24FPS REAL LIP-SYNC FIRST:
   - Create \`${TOON_DIR}/episodes/<slug>/vo/\` and generate each line in \`brief.dialogue_lines\` via \`/usr/local/bin/vo-gen --file ... --out ... --lang en --voice <voice_id> --tone <tone>\`:
     * Companion: Sarah (\`EXAVITQu4vr4xnSDxMaL\`)
     * POV MC: Liam (\`TX3LPaxmHKxFdv7VOQHJ\`)
     * Mysterious Stranger / Guard / Voice behind glass: George (\`JBFqnCBsd6RMkjVDRZzb\`)
     * Optional PA / Intercom: Sarah (\`EXAVITQu4vr4xnSDxMaL\`, \`--tone calm\`)
   - Verify EVERY clip returned \`ok:true\`. Measure exact durations with \`ffprobe\`.
   - Write \`${TOON_DIR}/episodes/<slug>/vo/schedule.json\` with tight horror pacing (leaving clean 0.8 to 2.2s dread silences for visual proofs, door opens, behind-phone snaps, blinks, flickers, and the 5s A/B cliffhanger!). Use \`"filter": "glass"\` on muffled behind-door voices and \`"filter": "pa"\` on intercom/PA voices.
   - Run:
     \`python3 ${TOON_DIR}/render/extract-lipsync.py --schedule ${TOON_DIR}/episodes/<slug>/vo/schedule.json --out-lipsync ${TOON_DIR}/episodes/<slug>/lipsync.js --out-voice ${TOON_DIR}/episodes/<slug>/voice.mp3\`
5. BUILD THE 3D POV FISHEYE HORROR STAGE at \`${TOON_DIR}/src/stages/<slug>-stage.js\` and register \`stageId\` in \`${TOON_DIR}/src/stages/registry.js\`:
   - Import \`LIPSYNC\` from \`../../episodes/<slug>/lipsync.js\` and swap Companion (4 mouth states: closed, small, medium, wide) and Stranger (3 mouth states: closed, small, wide) face CanvasTextures EVERY frame using \`frameIndex\`!
   - Build a rich, unmistakable 3D architectural set matching \`brief.category\` (e.g. elevator car with mirror/floor LED/sliding doors, 24h laundromat with spinning washer drums/fluorescent tubes, hospital hallway with curtain bays/exit sign, night bus, hotel corridor, convenience store, etc.) — complete with the early empty foreshadowing spot, a distinct crimson-accent focal threat, and an advancing gray/red-eyed swarm!
   - Support deterministic eyelid blink (\`blinkAt\`), fluorescent blackout flicker (\`flickerAt\` / \`dim\`), and cliffhanger WebGL blur (\`blur: 0.85\`).
   - 100% DETERMINISM: ZERO Math.random(), ZERO Date.now(), ZERO mutable cross-frame state.
6. AUTHOR \`${TOON_DIR}/episodes/<slug>/episode.js\`:
   - Exact \`duration\` matching \`voice.mp3\` (typically 56 to 64s), \`postProcess: { fisheye: 0.42, zoom: 1.0 }\`, 15 to 18 tightly timed beats synced to \`schedule.json\`, ending with the 5s blurred \`choiceUI\` cliffhanger (\`What would you do?\` / Orange A / Teal B / \`Tell us in the comments ▼\`).
   - CLEAN VERBATIM CAPTIONS: Every spoken dialogue word in exact spoken order, max 5 words per cue (hard ceiling 7), optional \`*keyword*\` yellow highlights, ZERO em-dashes/en-dashes.
   - Keep \`episode.audio\` populated with valid presets so \`make.sh\` succeeds cleanly, AND build a bespoke 44.1kHz stereo cinema-grade horror SFX script at \`${TOON_DIR}/episodes/<slug>/sfx/build_pro_sfx.py\` (modeled on \`episodes/dont-smile-back/sfx/build_pro_sfx.py\`) generating \`${TOON_DIR}/out/<slug>-sfx-pro.wav\` with:
     * Location-authentic stereo ambience bed (HVAC, motors, machinery, doors, footsteps, knocks, chimes)
     * Subtle minor-second horror score drone + accelerating heartbeat (75 -> 135 BPM)
     * Bowed-metal dissonant horror stingers + sub-bass drops + stereo cavern reverb synced to every scare/blink/flicker/cliffhanger
     * Realistic phone buzz + EAS/notification alert tone
   - Pre-mix the mastered stereo audio track \`${TOON_DIR}/out/<slug>-master-audio.m4a\` using FFmpeg \`sidechaincompress\` ducking the stereo SFX bed gently whenever \`voice.mp3\` speaks (target \`mean_volume\` -15 to -18 dB, \`max_volume\` <= 0.0 dB, zero clipping!).
7. REMOTE RENDER & MANDATORY 3-PASS VISUAL + HAND-AUDIT QA ON INSTABOX (/root/.gemini/config/instabox.env):
   - Check InstaBox machine status; auto-start/resume if suspended.
   - Sync updated files from \`${TOON_DIR}\` (\`src/\`, \`render/\`, \`episodes/<slug>/\`) via tar.gz base64 into \`/data/workspace/ToonKit\`; chunk-upload \`voice.mp3\` and \`<slug>-master-audio.m4a\` in <= 110 KB base64 pieces.
   - Run stills + determinism gate:
     \`cd /data/workspace/ToonKit && PORT=5176 bash make.sh <slug> stills <frames> 24 720x1280\`
   - Capture an additional 4x2 close-up **hand & iPhone audit sheet** covering: (a) POV idle/grip hand, (b) Companion talking & gesturing, (c) iPhone Pro Dynamic Island Alert closeup, (d) Sprint arms, (e) Shadowed Stranger waving behind glass/door, (f) Climax Companion & MC reaching hands!
   - Download and visually inspect via \`read_file\`:
     1. \`stills/contact-sheet.png\`
     2. \`stills/motion-check.png\` (verify real lip-sync mouth movement, Rule #1 transformation, door/barrier animation)
     3. Close-up hand/iPhone audit sheet!
   - STRICT QA REJECTION GATE: If ANY hand clips a prop, has black crack lines, twists awkwardly, misses its target on \`Grab my hand!\`, blocks a character's face, or if ANY character teleports illogically or an early clue is unclear — FIX IT, re-sync, and re-verify stills BEFORE starting the full MP4 render!
   - Run detached full MP4 render on InstaBox (\`nohup ... > /tmp/pov_render.log 2>&1 < /dev/null &\`), then losslessly remux our mastered stereo horror audio (\`-c:v copy -c:a copy\`) onto \`out/<slug>.mp4\`, copy to \`/data/home/myvideoskills/out/<slug>.mp4\`, and ensure \`render/preview-server.mjs\` is serving port 8080 with HTTP 200.
   - Pull final \`out/<slug>.mp4\` locally to BOTH \`${TOON_DIR}/out/<slug>.mp4\` and \`${REPO_DIR}/out/<slug>.mp4\`.
   - Verify with \`ffprobe\`, \`volumedetect\`, \`blackdetect\`, and a 12-tile MP4 filmstrip visual check via \`read_file\`.
8. Update \`${REPO_DIR}/automation/history.json\` appending the new episode entry with:
   slug, title, category, narrative_format ("pov_interactive_horror_ab_dilemma"), visual_archetype ("pov_3d_cel_shaded_fisheye_horror"), stage_mode ("toonkit_pov3d"), character_mode, camera_rhythm, caption_style ("toon-minimalist"), color_palette_mood, visual_style, opening_hook_style, stage_id, environments_used, camera_moves_used, props_and_stage_used, hud_callouts_count (0), vo_language ("en"), vo_tone ("dramatic"), duration_sec, mp4_path, preview_url, outbox_job_id, created_at, render_target: "instabox".
9. Handover / Outbox Staging to \`/root/video-outbox/<job-id>/\` (for Hermes pull):
   - First check if \`/root/video-outbox/<job_id>/READY\` already exists; if it does, DO NOT modify any file inside it.
   - Extract one clean, high-impact hero frame (e.g. iPhone Dynamic Island Alert with red-eyed figures behind it, or the glowing-eyed threat reveal!) from \`${TOON_DIR}/out/<slug>.mp4\` to \`${TOON_DIR}/episodes/<slug>/thumbnail.jpg\`.
   - Finalize YouTube metadata (ZERO em-dashes or en-dashes!): compelling title, engaging description with relevant hashtags (#horror #pov #3danimation #shorts #whatwouldyoudo + topic tags), relevant tags array, privacyStatus "private", and \`--made-for-kids false\` (psychological horror/thriller is strictly NOT made for kids).
   - Run:
     python3 ${REPO_DIR}/automation/stage-outbox.py \\
       --brief "${BRIEF_PATH}" \\
       --mp4 "${TOON_DIR}/out/<slug>.mp4" \\
       --title "<final title>" \\
       --description "<final description>" \\
       --tags-json '<json array of tags>' \\
       --made-for-kids false \\
       --thumbnail "${TOON_DIR}/episodes/<slug>/thumbnail.jpg"
   - STRICT HANDOVER RULES: Never use preview videos for final.mp4, never modify files after READY, never delete outputs, never upload to YouTube yourself or ask for YouTube credentials.
10. Print a concise final report with job-id, outbox folder path, READY/NEEDS_REVIEW status, slug, title, duration, QA verification summary (contact-sheet + motion-check + hand/iPhone audit + audio volumedetect), local MP4 path, and InstaBox preview URL.
EOF

cd "$TOON_DIR"
PROMPT_CONTENT="$(cat "$PROMPT_FILE")"

unset ANTIGRAVITY_LS_ADDRESS ANTIGRAVITY_CSRF_TOKEN ANTIGRAVITY_CONVERSATION_ID ANTIGRAVITY_TRAJECTORY_ID ANTIGRAVITY_SOURCE_METADATA
export AGY_ALLOW_DANGEROUSLY_SKIP_PERMISSIONS=1
export AGY_WORKSPACE="$TOON_DIR"

/usr/local/bin/agy \
  --model gemini-4-neon-high \
  --mode accept-edits \
  --dangerously-skip-permissions \
  --print "$PROMPT_CONTENT" 2>&1 | tee "$LOG_FILE"
